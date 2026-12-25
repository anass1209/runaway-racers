// The race itself: how racers roll, glide, bump and finish. No graphics, so it can be simulated quickly.
import { angleBetween } from './track.js';

const CRUISE = 33;
const BOOST = 47;
const BOOST_SECONDS = 1.5;
const SIDE_SPEED = 17;
const GRAVITY = 24;
const SINK = 4;
// Landing on the very edge counts: a narrow miss feels unfair.
const EDGE_HELP = { beside: 2, below: 3 };
// Once a shortcut brings a racer above a road further down, it dives onto it instead of flying past.
const DIVE = { ahead: 100, sink: 32, speed: 24 };
const AIR_TURN = 1.25;
const LOST_SECONDS = 1.1;
const COIN_HEIGHT = 1.1;
const ROOF_HEIGHT = 9;
const BODY = { long: 3.4, wide: 2.3 };

const approach = (from, to, amount) => from + Math.sign(to - from) * Math.min(Math.abs(to - from), amount);

export function createRace(track, drivers) {
  const racers = drivers.map((driver, index) => createRacer(driver, index));
  const obstacles = track.course.obstacles.map((obstacle) => ({ ...obstacle, struck: false }));
  const race = { track, racers, obstacles, coins: placeCoins(track), clock: 0, started: false, events: [], finishers: [] };
  racers.forEach((racer) => settle(race, racer));
  return race;
}

function createRacer(driver, index) {
  const row = Math.floor(index / 4);
  return {
    driver, index, place: index + 1, mode: 'road',
    s: 46 - row * 7, x: -5.4 + (index % 4) * 3.6, speed: 0, sideSpeed: 0, climb: 0, heading: 0,
    position: { x: 0, y: 0, z: 0 }, fall: 0, airTime: 0, takeoff: 0,
    steer: 0, boost: 0, spin: 0, grinding: false, lost: 0, pace: 1, coins: 0,
  };
}

function placeCoins(track) {
  return track.course.coinLines.flatMap(({ from, to, x, lift = 0 }) => {
    const count = Math.round((to - from) / 6) + 1;
    return Array.from({ length: count }, (_, i) => {
      const t = i / (count - 1);
      return { ...track.place(from + (to - from) * t, x, COIN_HEIGHT + lift * Math.sin(Math.PI * t)), taken: false };
    });
  });
}

export function stepRace(race, dt) {
  race.events.length = 0;
  if (!race.started) return;
  race.clock += dt;
  for (const racer of race.racers) {
    racer.steer = racer.driver.steer(race, racer);
    MOVES[racer.mode](race, racer, dt);
  }
  bumpNeighbours(race);
  collectCoins(race);
  rank(race);
}

const MOVES = { road: rideRoad, air: glide, lost: recover };

function rideRoad(race, racer, dt) {
  const { track } = race;
  racer.boost = Math.max(0, racer.boost - dt);
  racer.spin = Math.max(0, racer.spin - dt);
  const top = topSpeed(race, racer);
  racer.speed = approach(racer.speed, top, (top > racer.speed ? 26 : 15) * dt);
  racer.sideSpeed += (racer.steer * SIDE_SPEED - racer.sideSpeed) * Math.min(1, 7 * dt);
  const drift = track.at(racer.s).curve * racer.speed ** 2 * 0.16;
  racer.s = Math.min(racer.s + racer.speed * dt, track.length - 2);
  racer.x += (racer.sideSpeed - drift) * dt;
  if (leavesRoad(race, racer)) return takeOff(race, racer);
  takePad(race, racer);
  strikeObstacle(race, racer);
  const before = racer.position.y;
  settle(race, racer);
  racer.climb = (racer.position.y - before) / dt;
  if (rampEnds(track, racer, dt)) takeOff(race, racer);
  else if (racer.s >= track.course.finish && !finished(race, racer)) finish(race, racer);
}

function topSpeed(race, racer) {
  if (finished(race, racer)) return Math.max(0, Math.min(16, (race.track.length - 6 - racer.place * 5 - racer.s) * 0.7));
  return (racer.boost > 0 ? BOOST : CRUISE) * racer.pace * (racer.spin > 0 ? 0.6 : 1) * (racer.grinding ? 0.8 : 1);
}

function settle({ track }, racer) {
  racer.position = track.place(racer.s, racer.x);
  racer.heading = track.at(racer.s).heading + Math.atan2(racer.sideSpeed, Math.max(racer.speed, 12)) * 0.8;
}

function leavesRoad({ track, events }, racer) {
  if (!track.hasRoad(racer.s)) return true;
  const edge = track.course.halfWidth - 1;
  const side = Math.sign(racer.x);
  racer.grinding = false;
  if (Math.abs(racer.x) <= edge) return false;
  if (track.isOpen(racer.s, side)) return Math.abs(racer.x) > track.course.halfWidth + 0.4;
  racer.grinding = true;
  const force = racer.sideSpeed * side;
  if (force > 9) events.push({ type: 'scrape', racer, side });
  racer.x = side * edge;
  if (force > 0) {
    racer.sideSpeed = -side * force * 0.35;
    racer.speed *= 1 - Math.min(force, 12) * 0.0025;
  }
  return false;
}

function rampEnds(track, racer, dt) {
  const ahead = racer.s + racer.speed * dt * 1.2;
  return track.course.ramps.some((ramp) => {
    const end = ramp.s + ramp.length;
    return racer.s < end && ahead >= end && Math.abs(racer.x - ramp.x) < ramp.width / 2;
  });
}

function takeOff({ track, events }, racer) {
  const road = track.at(racer.s);
  Object.assign(racer, {
    mode: 'air', airTime: 0, takeoff: racer.s,
    fall: Math.max(racer.climb, road.slope * racer.speed) + 2,
    heading: road.heading + Math.atan2(racer.sideSpeed, racer.speed),
  });
  events.push({ type: 'takeoff', racer });
}

function glide(race, racer, dt) {
  const { track, events } = race;
  racer.airTime += dt;
  racer.boost = Math.max(0, racer.boost - dt);
  const p = racer.position;
  const dive = overLowerRoad(track, racer, track.nearest(p.x, p.z));
  racer.speed = approach(racer.speed, dive ? DIVE.speed : racer.boost > 0 ? 44 : 37, (dive ? 60 : 8) * dt);
  racer.heading += racer.steer * AIR_TURN * dt;
  racer.fall = Math.max(racer.fall - GRAVITY * (dive ? 5 : 1) * dt, dive ? -DIVE.sink : -SINK);
  p.x += Math.sin(racer.heading) * racer.speed * dt;
  p.z -= Math.cos(racer.heading) * racer.speed * dt;
  p.y += racer.fall * dt;
  const below = track.nearest(p.x, p.z);
  if (racer.airTime > 0.15 && touchesRoad(track, racer, below)) return land(race, racer, below);
  const clearance = below.distance > 14 ? ROOF_HEIGHT : 0.5;
  if (p.y < track.ground(p.x, p.z) + clearance || racer.airTime > 12) {
    Object.assign(racer, { mode: 'lost', lost: LOST_SECONDS });
    events.push({ type: 'lost', racer });
  }
}

function overLowerRoad(track, racer, { s, x }) {
  return s - racer.takeoff > DIVE.ahead && track.hasRoad(s) && Math.abs(x) < track.course.halfWidth + EDGE_HELP.beside && racer.position.y > track.height(s, x);
}

function touchesRoad(track, racer, { s, x }) {
  if (!track.hasRoad(s) || Math.abs(x) > track.course.halfWidth + EDGE_HELP.beside) return false;
  const gap = racer.position.y - track.height(s, x);
  return gap <= 0 && gap > -EDGE_HELP.below;
}

function land(race, racer, { s, x }) {
  const turn = angleBetween(race.track.at(s).heading, racer.heading);
  const skipped = s - racer.takeoff - racer.airTime * racer.speed;
  const edge = race.track.course.halfWidth - 1;
  Object.assign(racer, { mode: 'road', s, x: Math.min(edge, Math.max(-edge, x)), sideSpeed: Math.sin(turn) * racer.speed * 0.6 });
  racer.speed *= Math.max(Math.cos(turn), 0.35);
  if (racer.airTime > 0.8) racer.boost = Math.max(racer.boost, 0.7);
  settle(race, racer);
  race.events.push({ type: 'land', racer, airTime: racer.airTime, shortcut: skipped > 80 });
}

function recover(race, racer, dt) {
  racer.lost -= dt;
  if (racer.lost > 0) return;
  const gap = race.track.course.gaps.find((g) => racer.takeoff >= g.from - 20 && racer.takeoff <= g.to);
  Object.assign(racer, { mode: 'road', s: gap ? gap.to + 4 : racer.takeoff, x: 0, speed: 14, sideSpeed: 0, boost: 0 });
  settle(race, racer);
  race.events.push({ type: 'back', racer });
}

function takePad({ track, events }, racer) {
  const onPad = track.course.pads.some((pad) => Math.abs(pad.s - racer.s) < 2.6 && Math.abs(pad.x - racer.x) < 2.4);
  if (!onPad || racer.boost > BOOST_SECONDS - 0.3) return;
  racer.boost = BOOST_SECONDS;
  events.push({ type: 'boost', racer });
}

// A boost carries a racer straight through; otherwise only cones are light enough not to slow it down.
function strikeObstacle({ obstacles, events }, racer) {
  const obstacle = obstacles.find((o) => !o.struck && Math.abs(o.s - racer.s) < 1.9 && Math.abs(o.x - racer.x) < 1.6);
  if (!obstacle) return;
  obstacle.struck = true;
  const slowed = obstacle.kind !== 'cone' && racer.boost <= 0;
  if (slowed) racer.speed *= 0.5;
  events.push({ type: 'smash', racer, obstacle, slowed });
}

function bumpNeighbours({ racers, events }) {
  for (let i = 0; i < racers.length; i++) {
    for (let j = i + 1; j < racers.length; j++) {
      const [front, rear] = racers[i].s >= racers[j].s ? [racers[i], racers[j]] : [racers[j], racers[i]];
      if (front.mode === 'road' && rear.mode === 'road') bump(front, rear, events);
      else if (front.mode === 'air' && rear.mode === 'air') keepApart(front.position, rear.position);
    }
  }
}

function bump(front, rear, events) {
  const across = front.x - rear.x;
  if (front.s - rear.s > BODY.long || Math.abs(across) > BODY.wide) return;
  const away = Math.sign(across) || 1;
  const overlap = BODY.wide - Math.abs(across);
  front.x += away * overlap * 0.5;
  rear.x -= away * overlap * 0.5;
  const push = 3.5 + Math.abs(rear.sideSpeed - front.sideSpeed) * 0.5;
  front.sideSpeed += away * push;
  rear.sideSpeed -= away * push * 0.6;
  if (rear.speed - front.speed > 6 && front.spin <= 0) {
    front.spin = 0.7;
    front.sideSpeed += away * 9;
    rear.boost = Math.max(rear.boost, 0.8);
    events.push({ type: 'knock', racer: rear, victim: front });
  } else if (push > 7) events.push({ type: 'bump', racer: rear, victim: front });
}

function keepApart(a, b) {
  const [dx, dz] = [a.x - b.x, a.z - b.z];
  const distance = Math.hypot(dx, dz);
  if (distance > BODY.long || Math.abs(a.y - b.y) > BODY.wide) return;
  const [wayX, wayZ] = distance > 0 ? [dx / distance, dz / distance] : [1, 0];
  const push = (BODY.long - distance) * 0.12;
  a.x += wayX * push;
  a.z += wayZ * push;
  b.x -= wayX * push;
  b.z -= wayZ * push;
}

function collectCoins({ racers, coins, events }) {
  for (const racer of racers.filter(({ driver }) => driver.collects)) {
    for (const coin of coins) {
      const p = racer.position;
      if (coin.taken || Math.hypot(coin.x - p.x, coin.y - p.y - COIN_HEIGHT, coin.z - p.z) > 2.7) continue;
      coin.taken = true;
      racer.coins += 1;
      events.push({ type: 'coin', racer, coin });
    }
  }
}

const finished = (race, racer) => race.finishers.includes(racer);

function finish(race, racer) {
  race.finishers.push(racer);
  race.events.push({ type: 'finish', racer, place: race.finishers.length });
}

function rank(race) {
  const running = race.racers.filter((racer) => !finished(race, racer)).sort((a, b) => b.s - a.s);
  [...race.finishers, ...running].forEach((racer, index) => { racer.place = index + 1; });
}
