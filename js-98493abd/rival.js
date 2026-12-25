// A computer driver. `skill` sets its top pace, `nerve` how often it dares a shortcut.
import { angleBetween } from './track.js';

const CATCH_UP = 0.1;
const CATCH_UP_REACH = 450;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

export function createRival({ skill, nerve, seed }) {
  const rng = seededRandom(seed);
  const decided = new Set();
  let lane = (rng() - 0.5) * 9;
  let laneUntil = 0;
  let dare = null;

  function pickLane(race, racer) {
    if (race.clock < laneUntil) return;
    laneUntil = race.clock + 0.8 + rng() * 1.6;
    const pad = race.track.course.pads.find((p) => p.s > racer.s + 8 && p.s < racer.s + 70 && rng() < skill * 0.8);
    lane = pad ? pad.x : (rng() - 0.5) * 11;
  }

  function considerShortcut(race, racer) {
    if (dare && racer.s > dare.from + 60) dare = null;
    for (const shortcut of race.track.course.shortcuts) {
      if (decided.has(shortcut) || racer.s < shortcut.from - 40 || racer.s > shortcut.from) continue;
      decided.add(shortcut);
      if (rng() < nerve) dare = shortcut;
    }
  }

  return {
    steer(race, racer) {
      const player = race.racers.find((other) => other.driver.collects);
      racer.pace = skill * (1 + clamp((player.s - racer.s) / CATCH_UP_REACH, -CATCH_UP, CATCH_UP));
      if (racer.mode === 'lost') dare = null;
      if (racer.mode === 'air') return aim(race.track, racer, dare);
      pickLane(race, racer);
      considerShortcut(race, racer);
      if (dare && racer.s > dare.from) return dare.side;
      return clamp((avoid(race, racer, lane) - racer.x) * 0.3 - racer.sideSpeed * 0.04, -1, 1);
    },
  };
}

function avoid(race, racer, lane) {
  const blocker = race.racers.find((other) => other !== racer && other.mode === 'road' && other.speed < racer.speed
    && other.s > racer.s && other.s - racer.s < 12 && Math.abs(other.x - racer.x) < 2.6)
    ?? race.obstacles.find((o) => !o.struck && o.kind !== 'cone' && o.s > racer.s && o.s - racer.s < 20 && Math.abs(o.x - racer.x) < 2);
  if (!blocker) return lane;
  return blocker.x > 0 ? blocker.x - 4 : blocker.x + 4;
}

function aim(track, racer, dare) {
  const { x, z } = racer.position;
  const landing = track.at(dare ? dare.to : track.nearest(x, z).s + 28);
  const wanted = Math.atan2(landing.x - x, z - landing.z);
  return clamp(angleBetween(racer.heading, wanted) * 2.4, -1, 1);
}

function seededRandom(seed) {
  let state = seed * 7919 + 13;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}
