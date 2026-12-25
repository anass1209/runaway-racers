// Lays out the bay city around the road: streets, houses, waterfront, sky.
import * as THREE from 'three';
import { painted, placed } from './models.js';

export const HAZE = '#cfe6ee';
const WATER = 1;
const BLOCK = { x: 60, z: 46 };
const DETAIL_REACH = 27;
const CITY_REACH = 260;
const LOW = ['house_gable_coral', 'house_flat_mint', 'house_turret_cream', 'house_gable_sky', 'house_flat_rose', 'house_shop_butter',
  'house_gable_butter', 'house_turret_sky', 'house_flat_teal', 'house_shop_brick', 'house_turret_coral'];
const HIGH = ['tall_brick', 'tall_cream'];
const FANS = ['fan_red', 'fan_blue', 'fan_yellow', 'fan_green'];
const CURBSIDE = [
  { name: 'lamp', turn: Math.PI / 2 }, { name: 'tree_green', turn: 1, scale: 0.8 }, { name: 'hydrant' }, { name: 'flowers' },
  { name: 'lamp', turn: Math.PI / 2 }, { name: 'tree_autumn', turn: 4, scale: 0.8 }, { name: 'mailbox' }, { name: 'flowers' },
];
const CARS = ['car_red', 'car_blue', 'car_yellow'];

export function buildScenery(scene, track, { pieces, batch }) {
  const pick = picker(20261225);
  addTerrain(scene, track);
  addCityBlocks(track, batch, pick);
  addStreetFronts(track, batch);
  addSupports(track, batch);
  addWaterfront(track, batch, pick);
  addSkyline(track, batch);
  addSky(scene, pieces, pick);
  const moving = [addWater(scene), addBigWheel(scene, pieces), addCableCars(scene, pieces, track), addCrowd(scene, pieces, track, pick), addGulls(scene, pieces)];
  return { update: (clock) => moving.forEach((animate) => animate(clock)) };
}

function picker(seed) {
  let state = seed;
  const next = () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
  return { next, one: (list) => list[Math.floor(next() * list.length)], between: (low, high) => low + (high - low) * next() };
}

// --- ground --------------------------------------------------------------------------------------------------------

function addTerrain(scene, track) {
  const [west, east, north, south] = [-420, 720, 260, -1180];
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
  scene.add(ground);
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
  for (let x0 = -360; x0 < 620; x0 += BLOCK.x) {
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
  return { ...road, flownOver, underFlight: isUnderFlight(track, x, z), street: track.zoneAt(road.s).kind === 'street' };
}

// Along the shortcuts the houses are lower, so nobody glides through a roof.
function isUnderFlight(track, x, z) {
  return track.course.shortcuts.some(({ from, to }) => {
    const [a, b] = [track.at(from), track.at(to)];
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(a.x + dx * t - x, a.z + dz * t - z) < 48;
  });
}

function addBuilding(track, batch, { x, z, turn, pick }) {
  const { distance, flownOver, underFlight, street } = surroundings(track, x, z);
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

// Rows of houses facing the race where it runs through a real street.
function addStreetFronts(track, batch) {
  let from = 0;
  for (const { to, kind } of track.course.zones) {
    if (kind === 'street') for (const side of [-1, 1]) addFront(track, batch, { from: from + 6, to: to - 8, side });
    from = to;
  }
}

function addFront(track, batch, { from, to, side }) {
  for (let s = from, index = 0; s < to; s += 9.6, index++) {
    const road = track.at(s);
    const facing = Math.atan2(-side * road.rightX, -side * road.rightZ);
    const spot = track.place(s, side * 19.6);
    if (track.nearest(spot.x, spot.z).distance > 18) batch.add(LOW[(index * 4 + (side > 0 ? 2 : 0)) % LOW.length], placed({ ...spot, y: road.y }, facing));
    const curb = track.place(s + 4.8, side * 10.2, 0.16);
    const { name, turn = 0, scale = 1 } = CURBSIDE[index % CURBSIDE.length];
    batch.add(name, placed(curb, facing + turn, scale));
  }
}

function addSupports(track, batch) {
  for (let s = 12; s < track.length; s += 12) {
    const { kind } = track.zoneAt(s);
    if (!track.hasRoad(s) || kind === 'street') continue;
    const { heading, bank } = track.at(s);
    const lowEdge = Math.abs(bank) * 9;
    if (kind === 'pier') batch.add('posts', placed(track.place(s, 0, -0.6 - lowEdge), -heading));
    else if (s % 24 === 0) batch.add('viaduct', placed(track.place(s, 0, -1.4 - lowEdge), -heading));
    if (s % 36 === 0) for (const side of [-1, 1]) batch.add('lamp', placed(track.place(s, side * 9, 0), -heading));
  }
  for (const s of [150, 262, 610, 760, 1040, 1400, 1740, 1896]) batch.add('bunting', placed(track.place(s, 0), -track.at(s).heading));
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
  const towers = [[-330, -250], [-372, -330], [-300, -335], [-395, -430], [-325, -440], [-365, -520], [-300, -560], [-410, -590], [560, -120], [610, -230], [545, -320], [630, -400]];
  towers.forEach(([x, z], i) => {
    const y = Math.max(track.ground(x, z), 2) - 3;
    batch.add(['tower_glass', 'tower_spire', 'tower_warm'][i % 3], placed({ x, y, z }, 0, 1 + (i % 4) * 0.16));
  });
}

// --- sky and water -------------------------------------------------------------------------------------------------

function addSky(scene, pieces, pick) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2600, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color('#2f8fd0') }, middle: { value: new THREE.Color('#8fcbe8') }, low: { value: new THREE.Color(HAZE) } },
    vertexShader: 'varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 middle; uniform vec3 low; varying vec3 way;
      void main() { float h = normalize(way).y; vec3 c = mix(low, middle, smoothstep(0.0, 0.16, h)); gl_FragColor = vec4(mix(c, top, smoothstep(0.12, 0.6, h)), 1.0);
      #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -1;
  sky.position.set(100, 0, -650);
  scene.add(sky);
  const clear = painted.clone();
  clear.fog = false;
  const far = (name, matrix, tint) => {
    const material = clear.clone();
    material.color.set(tint);
    material.emissive.set(HAZE).multiplyScalar(name === 'cloud' ? 0.35 : 0.3);
    const mesh = new THREE.Mesh(pieces.get(name), material);
    mesh.applyMatrix4(matrix);
    scene.add(mesh);
  };
  far('bridge', placed({ x: 90, y: -6, z: -1960 }, 0, 1.35), '#d9d2d6');
  for (let i = 0; i < 16; i++) {
    const turn = (i / 16) * Math.PI * 2 + pick.between(-0.15, 0.15);
    const reach = pick.between(1300, 1900);
    far('cloud', placed({ x: 100 + Math.sin(turn) * reach, y: pick.between(330, 620), z: -600 + Math.cos(turn) * reach }, pick.between(0, 6), pick.between(8, 15)), '#dfe9f2');
  }
  addHills(scene, pick);
}

function addHills(scene, pick) {
  const tones = ['#9cc7b4', '#8dbdab', '#a9cfc0'];
  for (let i = 0; i < 26; i++) {
    const turn = (i / 26) * Math.PI * 2;
    const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: tones[i % 3], fog: false, emissive: '#5c8f96', emissiveIntensity: 0.45 }));
    hill.position.set(100 + Math.sin(turn) * 2250, -30, -700 + Math.cos(turn) * 2250);
    hill.scale.set(pick.between(330, 520), pick.between(90, 250), pick.between(330, 520));
    scene.add(hill);
  }
}

function addWater(scene) {
  const material = new THREE.ShaderMaterial({
    fog: false,
    uniforms: { clock: { value: 0 }, deep: { value: new THREE.Color('#1d86a8') }, light: { value: new THREE.Color('#4fc1cf') }, haze: { value: new THREE.Color(HAZE) } },
    vertexShader: 'varying vec3 spot; void main() { vec4 w = modelMatrix * vec4(position, 1.0); spot = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float clock; uniform vec3 deep; uniform vec3 light; uniform vec3 haze; varying vec3 spot;
      float ripple(vec2 p) { return sin(p.x + sin(p.y * 0.7 + clock)) * sin(p.y * 1.3 + sin(p.x * 0.6 - clock * 0.8)); }
      void main() {
        float away = distance(cameraPosition, spot);
        vec2 p = spot.xz * 0.11;
        float wave = ripple(p) * 0.5 + ripple(p * 2.7 + 4.0) * 0.5;
        float near = 1.0 - smoothstep(150.0, 700.0, away);
        vec3 c = mix(deep, light, smoothstep(-0.5, 1.0, wave) * 0.55 + 0.12);
        c = mix(c, vec3(1.0), smoothstep(0.62, 0.7, wave) * 0.55 * near);
        gl_FragColor = vec4(mix(c, haze, smoothstep(500.0, 2300.0, away)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(5200, 5200).rotateX(-Math.PI / 2), material);
  water.position.set(100, WATER, -700);
  scene.add(water);
  return (clock) => { material.uniforms.clock.value = clock; };
}

// --- moving things -------------------------------------------------------------------------------------------------

function mesh(pieces, name) {
  const piece = new THREE.Mesh(pieces.get(name), painted);
  piece.castShadow = piece.receiveShadow = true;
  return piece;
}

function addBigWheel(scene, pieces) {
  const base = new THREE.Group();
  base.position.set(-46, 9, -1235);
  const rotor = mesh(pieces, 'wheel_rotor');
  rotor.position.y = 21;
  const cabins = Array.from({ length: 12 }, (_, i) => mesh(pieces, ['cabin_red', 'cabin_yellow', 'cabin_blue'][i % 3]));
  const deck = mesh(pieces, 'posts');
  deck.scale.set(1.3, 1, 14);
  base.add(mesh(pieces, 'wheel_frame'), rotor, deck, ...cabins);
  base.rotation.y = 0.5;
  scene.add(base);
  return (clock) => {
    rotor.rotation.z = clock * 0.16;
    cabins.forEach((cabin, i) => {
      const turn = clock * 0.16 + (i * Math.PI) / 6;
      cabin.position.set(Math.cos(turn) * 17, 21 + Math.sin(turn) * 17, 0);
    });
  };
}

function addCableCars(scene, pieces, track) {
  const { gaps: [gap] } = track.course;
  const middle = track.at((gap.from + gap.to) / 2);
  const cars = [-1, 1].map((way) => {
    const car = mesh(pieces, 'cable_car');
    car.rotation.y = way * (Math.PI / 2);
    scene.add(car);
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

function addCrowd(scene, pieces, track, pick) {
  const groups = [[20, 110], [225, 270], [1340, 1470], [1915, 2050]];
  const stands = groups.map(([from, to]) => Array.from({ length: Math.round((to - from) / 1.5) }, () => {
    const s = pick.between(from, to);
    const side = pick.one([-1, 1]);
    const reach = track.zoneAt(s).kind === 'street' ? pick.between(9.2, 12.4) : 9.05;
    return { ...track.place(s, side * reach, 0.1), turn: -track.at(s).heading - side * Math.PI / 2, beat: pick.between(0, 6), name: pick.one(FANS) };
  }));
  const jump = (fan, clock) => placed({ x: fan.x, y: fan.y + Math.abs(Math.sin(clock * 5 + fan.beat)) * 0.35, z: fan.z }, fan.turn, 1.15);
  const crowds = stands.flatMap((fans) => FANS.map((name) => {
    const members = fans.filter((fan) => fan.name === name);
    const crowd = new THREE.InstancedMesh(pieces.get(name), painted, members.length);
    crowd.castShadow = true;
    members.forEach((fan, i) => crowd.setMatrixAt(i, jump(fan, 0)));
    crowd.computeBoundingSphere();
    scene.add(crowd);
    return { crowd, members };
  }));
  return (clock) => {
    for (const { crowd, members } of crowds) {
      members.forEach((fan, i) => crowd.setMatrixAt(i, jump(fan, clock)));
      crowd.instanceMatrix.needsUpdate = true;
    }
  };
}

function addGulls(scene, pieces) {
  const gulls = Array.from({ length: 9 }, (_, i) => ({ bird: mesh(pieces, 'gull'), reach: 18 + i * 5, pace: 0.35 + (i % 3) * 0.08, phase: i * 1.9 }));
  gulls.forEach(({ bird }) => { bird.scale.setScalar(2); scene.add(bird); });
  return (clock) => {
    for (const { bird, reach, pace, phase } of gulls) {
      const turn = clock * pace + phase;
      bird.position.set(Math.cos(turn) * reach + 8, 34 + Math.sin(turn * 2 + phase) * 4, -1130 + Math.sin(turn) * reach * 2);
      bird.rotation.set(0, -turn - Math.PI, Math.sin(clock * 5 + phase) * 0.25);
    }
  };
}
