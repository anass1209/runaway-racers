// The bay city around the road: streets, houses, waterfront. `flip` is -1 when the course is seen in a mirror.
import * as THREE from 'three';
import { placed } from './models.js';
import { addBunting, addCrowd, addLampLight, mesh, picker } from './roadside.js';
import { WATER, addFar, addHills, addSky, addWater } from './sky.js';

const BLOCK = { x: 60, z: 46 };
const DETAIL_REACH = 27;
const CITY_REACH = 260;
const LOW = ['house_gable_coral', 'house_flat_mint', 'house_turret_cream', 'house_gable_sky', 'house_flat_rose', 'house_shop_butter',
  'house_gable_butter', 'house_turret_sky', 'house_flat_teal', 'house_shop_brick', 'house_turret_coral'];
const HIGH = ['tall_brick', 'tall_cream'];
const CURBSIDE = [
  { name: 'lamp', turn: Math.PI / 2 }, { name: 'tree_green', turn: 1, scale: 0.8 }, { name: 'hydrant' }, { name: 'flowers' },
  { name: 'lamp', turn: Math.PI / 2 }, { name: 'tree_autumn', turn: 4, scale: 0.8 }, { name: 'mailbox' }, { name: 'flowers' },
];
const CARS = ['car_red', 'car_blue', 'car_yellow'];
const TOWERS = [[-330, -250], [-372, -330], [-300, -335], [-395, -430], [-325, -440], [-365, -520], [-300, -560], [-410, -590], [560, -120], [610, -230], [545, -320], [630, -400]];

export function buildBay(group, track, { pieces, batch, mood }) {
  const pick = picker(20261225);
  const { flip } = track.course;
  const center = [100 * flip, -650];
  addTerrain(group, track);
  addCityBlocks(track, batch, pick);
  const lamps = [...addStreetFronts(track, batch), ...addSupports(track, batch)];
  addBunting(track, batch);
  addWaterfront(track, batch, pick);
  addSkyline(track, batch);
  addSky(group, { pieces, pick, mood, center });
  addHills(group, { pick, mood, center });
  addFar(group, pieces.get('bridge'), { matrix: placed({ x: 90 * flip, y: -6, z: -1960 }, 0, 1.35), tint: mood.stars ? '#8f8fd0' : '#d9d2d6', glow: 0.3, haze: mood.haze });
  if (mood.windows) addLampLight(group, track, lamps);
  const moving = [addWater(group, mood, center), addBigWheel(group, pieces, flip), addCableCars(group, pieces, track), addCrowd(group, { pieces, track, pick }), addGulls(group, pieces)];
  return (clock) => moving.forEach((animate) => animate(clock));
}

// --- ground --------------------------------------------------------------------------------------------------------

function addTerrain(group, track) {
  const [west, east] = track.course.flip > 0 ? [-420, 720] : [-720, 420];
  const [north, south] = [260, -1180];
  const step = 12;
  const geometry = new THREE.PlaneGeometry(east - west, north - south, (east - west) / step, (north - south) / step).rotateX(-Math.PI / 2);
  geometry.translate((east + west) / 2, 0, (north + south) / 2);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, z] = [position.getX(i), position.getZ(i)];
    position.setY(i, track.ground(x, z) - 0.35);
    uv.setXY(i, x / BLOCK.x, -z / BLOCK.z);
  }
  geometry.computeVertexNormals();
  const ground = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ map: cityBlockTexture() }));
  ground.receiveShadow = true;
  group.add(ground);
}

// One city block seen from above: streets around, pavement, lawns inside.
function cityBlockTexture() {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [1024, 784];
  const pen = canvas.getContext('2d');
  const metre = 1024 / BLOCK.x;
  const inset = (margin, color) => {
    pen.fillStyle = color;
    pen.fillRect(margin * metre, margin * metre, 1024 - 2 * margin * metre, 784 - 2 * margin * metre);
  };
  inset(0, '#868b96');
  inset(4.6, '#ddd5c6');
  inset(7, '#8cc26b');
  pen.fillStyle = '#7fb660';
  for (let i = 0; i < 260; i++) pen.fillRect(130 + Math.random() * 760, 130 + Math.random() * 520, 5, 3);
  pen.fillStyle = '#f2e6c4';
  for (let x = 0; x < 1024; x += 64) {
    pen.fillRect(x + 12, 0, 34, 3);
    pen.fillRect(x + 12, 781, 34, 3);
  }
  for (let y = 0; y < 784; y += 64) {
    pen.fillRect(0, y + 12, 3, 34);
    pen.fillRect(1021, y + 12, 3, 34);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

// --- buildings -----------------------------------------------------------------------------------------------------

function addCityBlocks(track, batch, pick) {
  const [west, east] = track.course.flip > 0 ? [-360, 620] : [-660, 320];
  for (let x0 = west; x0 < east; x0 += BLOCK.x) {
    for (let z0 = 184; z0 > -1100; z0 -= BLOCK.z) {
      for (let i = 0; i < 5; i++) {
        const x = x0 + 11.6 + i * 9.2;
        addBuilding(track, batch, { x, z: z0 - 13, turn: 0, pick });
        addBuilding(track, batch, { x, z: z0 - 33, turn: Math.PI, pick });
        if (i % 2) addPlant(track, batch, { x: x + 4.6, z: z0 - 23, pick });
      }
      addParkedCars(track, batch, { x0, z0, pick });
    }
  }
}

// Room to leave around the road, and whether racers may fly over this spot.
function surroundings(track, x, z) {
  const road = track.nearest(x, z);
  const side = Math.sign(road.x);
  const flownOver = [-80, -40, 0, 40, 80].some((ahead) => track.isOpen(road.s + ahead, side)) || !track.hasRoad(road.s);
  return { ...road, flownOver, underFlight: track.isUnderFlight(x, z), street: track.zoneAt(road.s).kind === 'street' };
}

function addBuilding(track, batch, { x, z, turn, pick }) {
  const { distance, flownOver, underFlight, street } = surroundings(track, x, z);
  // Along the shortcuts the houses are lower, so nobody glides through a roof.
  const y = track.ground(x, z) - (underFlight ? 3.6 : 0);
  const chance = pick.next();
  if (y < WATER + 2.5 || distance < (street ? 30 : 17) || chance < 0.05) return;
  if (distance > CITY_REACH) return;
  const high = !flownOver && !underFlight && !street && distance < 60 && chance > 0.8;
  const name = pick.one(high ? HIGH : LOW);
  if (distance < DETAIL_REACH) batch.add(name, placed({ x, y, z }, turn));
  else batch.add(name.replace('house', 'far'), placed({ x, y, z }, turn, pick.between(0.95, 1.25)));
}

function addPlant(track, batch, { x, z, pick }) {
  const y = track.ground(x, z);
  const { distance, street } = surroundings(track, x, z);
  if (y < WATER + 1.5 || distance < (street ? 24 : 13) || distance > CITY_REACH) return;
  batch.add(distance > DETAIL_REACH ? 'far_tree' : pick.one(['tree_green', 'tree_green', 'tree_cypress', 'tree_autumn']), placed({ x, y, z }, pick.between(0, 6), pick.between(0.85, 1.25)));
}

function addParkedCars(track, batch, { x0, z0, pick }) {
  for (const [x, z, turn] of [[x0 + 18, z0 - 3.4, Math.PI / 2], [x0 + 38, z0 + 3.4, -Math.PI / 2], [x0 + 3.4, z0 - 24, 0]]) {
    const y = track.ground(x, z);
    const { distance } = surroundings(track, x, z);
    if (y < WATER + 2 || distance < 19 || distance > 80 || pick.next() < 0.3) continue;
    batch.add(pick.one(CARS), placed({ x, y: y - 0.3, z }, turn));
  }
}

// Rows of houses facing the race where it runs through a real street. Returns the lamps.
function addStreetFronts(track, batch) {
  const lamps = [];
  let from = 0;
  for (const { to, kind } of track.course.zones) {
    if (kind === 'street') for (const side of [-1, 1]) lamps.push(...addFront(track, batch, { from: from + 6, to: to - 8, side }));
    from = to;
  }
  return lamps;
}

function addFront(track, batch, { from, to, side }) {
  const lamps = [];
  for (let s = from, index = 0; s < to; s += 9.6, index++) {
    const road = track.at(s);
    const facing = Math.atan2(-side * road.rightX, -side * road.rightZ);
    const spot = track.place(s, side * 19.6);
    if (track.nearest(spot.x, spot.z).distance > 18) batch.add(LOW[(index * 4 + (side > 0 ? 2 : 0)) % LOW.length], placed({ ...spot, y: road.y }, facing));
    const curb = track.place(s + 4.8, side * 10.2, 0.16);
    const { name, turn = 0, scale = 1 } = CURBSIDE[index % CURBSIDE.length];
    batch.add(name, placed(curb, facing + turn, scale));
    if (name === 'lamp') lamps.push({ s: s + 4.8, x: side * 6.5 });
  }
  return lamps;
}

function addSupports(track, batch) {
  const lamps = [];
  for (let s = 12; s < track.length; s += 12) {
    const { kind } = track.zoneAt(s);
    if (!track.hasRoad(s) || kind === 'street') continue;
    const { heading, bank } = track.at(s);
    const lowEdge = Math.abs(bank) * 9;
    if (kind === 'pier') batch.add('posts', placed(track.place(s, 0, -0.6 - lowEdge), -heading));
    else if (s % 24 === 0) batch.add('viaduct', placed(track.place(s, 0, -1.4 - lowEdge), -heading));
    if (s % 36 === 0) {
      for (const side of [-1, 1]) {
        batch.add('lamp', placed(track.place(s, side * 9, 0), -heading));
        lamps.push({ s, x: side * 5.5 });
      }
    }
  }
  return lamps;
}

function addWaterfront(track, batch, pick) {
  for (let i = 0; i < 9; i++) {
    const s = 1766 + i * 34;
    const side = i % 2 ? 1 : -1;
    const spot = track.place(s, side * 13.5, -0.3);
    batch.add(i % 3 ? 'tent_red' : 'tent_blue', placed(spot, pick.between(0, 1)));
    batch.add('posts', placed({ ...spot, y: spot.y - 0.1 }, 0, new THREE.Vector3(0.36, 1, 6)));
    batch.add('tree_palm', placed(track.place(s + 17, side * 12, -0.4), pick.between(0, 6)));
  }
  for (let i = 0; i < 22; i++) {
    const boat = { x: pick.between(40, 420) * (i % 2 ? 1 : -1), y: WATER, z: pick.between(-1080, -1560) };
    batch.add(i % 3 ? 'boat_white' : 'boat_red', placed(boat, pick.between(0, 6), pick.between(1.1, 1.9)));
  }
}

function addSkyline(track, batch) {
  TOWERS.forEach(([x, z], i) => {
    const spot = { x: x * track.course.flip, z };
    const y = Math.max(track.ground(spot.x, z), 2) - 3;
    batch.add(['tower_glass', 'tower_spire', 'tower_warm'][i % 3], placed({ ...spot, y }, 0, 1 + (i % 4) * 0.16));
  });
}

// --- moving things -------------------------------------------------------------------------------------------------

function addBigWheel(group, pieces, flip) {
  const base = new THREE.Group();
  base.position.set(-46 * flip, 9, -1235);
  const rotor = mesh(pieces, 'wheel_rotor');
  rotor.position.y = 21;
  const cabins = Array.from({ length: 12 }, (_, i) => mesh(pieces, ['cabin_red', 'cabin_yellow', 'cabin_blue'][i % 3]));
  const deck = mesh(pieces, 'posts');
  deck.scale.set(1.3, 1, 14);
  base.add(mesh(pieces, 'wheel_frame'), rotor, deck, ...cabins);
  base.rotation.y = 0.5 * flip;
  group.add(base);
  return (clock) => {
    rotor.rotation.z = clock * 0.16;
    cabins.forEach((cabin, i) => {
      const turn = clock * 0.16 + (i * Math.PI) / 6;
      cabin.position.set(Math.cos(turn) * 17, 21 + Math.sin(turn) * 17, 0);
    });
  };
}

// Two cable cars cross under the big jump.
function addCableCars(group, pieces, track) {
  const { gaps: [gap] } = track.course;
  const middle = track.at((gap.from + gap.to) / 2);
  const cars = [-1, 1].map((way) => {
    const car = mesh(pieces, 'cable_car');
    car.rotation.y = way * (Math.PI / 2);
    group.add(car);
    return { car, way };
  });
  return (clock) => {
    for (const { car, way } of cars) {
      const x = (((clock * 7 + 60) % 240) - 120) * -way;
      const z = middle.z + way * 5;
      car.position.set(middle.x + x, track.ground(middle.x + x, z) + 0.2, z);
    }
  };
}

function addGulls(group, pieces) {
  const gulls = Array.from({ length: 9 }, (_, i) => ({ bird: mesh(pieces, 'gull'), reach: 18 + i * 5, pace: 0.35 + (i % 3) * 0.08, phase: i * 1.9 }));
  gulls.forEach(({ bird }) => { bird.scale.setScalar(2); group.add(bird); });
  return (clock) => {
    for (const { bird, reach, pace, phase } of gulls) {
      const turn = clock * pace + phase;
      bird.position.set(Math.cos(turn) * reach + 8, 34 + Math.sin(turn * 2 + phase) * 4, -1130 + Math.sin(turn) * reach * 2);
      bird.rotation.set(0, -turn - Math.PI, Math.sin(clock * 5 + phase) * 0.25);
    }
  };
}
