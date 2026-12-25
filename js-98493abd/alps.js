// The snowy valley around the road: chalets, pines, a cable car, balloons and the frozen lake at the bottom.
import * as THREE from 'three';
import { placed } from './models.js';
import { addBunting, addCrowd, mesh, picker } from './roadside.js';
import { addFar, addSky } from './sky.js';

const CENTER = [-90, -650];
const GROUND = { west: -720, east: 540, south: 320, north: -1860, step: 15 };
const SLOPES_START = 96;
const CHALETS = ['chalet_honey', 'chalet_walnut', 'chalet_chestnut'];
const LANE_FRONTS = ['chalet_honey', 'chalet_hotel', 'chalet_chestnut', 'chalet_bakery', 'chalet_walnut'];
const CURBSIDE = ['lamp', 'ski_rack', 'pine_small', 'signpost', 'lamp', 'snow_pile', 'pine_small', 'hut_green'];
const DETAIL_REACH = 46;
const LAKE = 9.72;
// Racers swing wide when they leave the road, and the big pines are taller than they fly.
const FLIGHT_ROOM = 75;
const LIFT = { from: [205, -1010], to: [150, -150], stops: 9, height: 14.75 };
const CLEARINGS = 0.36;
const CABINS = 14;
const CHURCH = 1040;
const FLAKES = 900;

export function buildAlps(group, track, { pieces, batch, mood }) {
  const pick = picker(20261226);
  const land = valley(track);
  addTerrain(group, land);
  addLake(group);
  addVillage(track, batch, { pick, land });
  addLanes(track, batch);
  addTrestles(track, batch);
  addMarket(track, batch);
  addBunting(track, batch);
  addSky(group, { pieces, pick, mood, center: CENTER });
  addPeaks(group, { pieces, pick, mood });
  const moving = [addLift(group, batch, { pieces, land }), addBalloons(group, pieces), addCrowd(group, { pieces, track, pick }), addSnowfall(group)];
  return (clock) => moving.forEach((animate) => animate(clock));
}

// --- ground --------------------------------------------------------------------------------------------------------

// The valley floor follows the road; away from it the mountainsides rise.
function valley(track) {
  return (x, z) => {
    const { distance, s } = track.nearest(x, z);
    const away = Math.max(0, distance - SLOPES_START);
    const bumps = Math.sin(x * 0.031 + z * 0.017) * 5 + Math.sin(z * 0.043 - x * 0.012) * 4;
    return { y: track.ground(x, z) + Math.min(away * 0.5, 170) + Math.min(away / 60, 1) * bumps, distance, s };
  };
}

function addTerrain(group, land) {
  const { west, east, south, north, step } = GROUND;
  const geometry = new THREE.PlaneGeometry(east - west, south - north, (east - west) / step, (south - north) / step).rotateX(-Math.PI / 2);
  geometry.translate((east + west) / 2, 0, (north + south) / 2);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, z] = [position.getX(i), position.getZ(i)];
    position.setY(i, land(x, z).y - 0.35);
    uv.setXY(i, x / 40, z / 40);
  }
  geometry.computeVertexNormals();
  const ground = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ map: snowTexture() }));
  ground.receiveShadow = true;
  group.add(ground);
}

function snowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#eaf1f9';
  pen.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26; i++) {
    const [x, y, r] = [60 + Math.random() * 390, 60 + Math.random() * 390, 20 + Math.random() * 38];
    const hollow = pen.createRadialGradient(x, y, 0, x, y, r);
    hollow.addColorStop(0, 'rgba(200, 215, 236, 0.5)');
    hollow.addColorStop(1, 'rgba(200, 215, 236, 0)');
    pen.fillStyle = hollow;
    pen.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

function addLake(group) {
  const ice = new THREE.Mesh(new THREE.PlaneGeometry(700, 760).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#a5daf2' }));
  ice.position.set(0, LAKE, -1390);
  ice.receiveShadow = true;
  group.add(ice);
}

// --- village and forest --------------------------------------------------------------------------------------------

function addVillage(track, batch, { pick, land }) {
  for (let x0 = -520; x0 < 420; x0 += 17) {
    for (let z0 = 250; z0 > -1560; z0 -= 17) {
      const [x, z] = [x0 + pick.between(-5, 5), z0 + pick.between(-5, 5)];
      const spot = { x, z, ...land(x, z), chance: pick.next(), turn: pick.between(-0.5, 0.5) };
      if (spot.y < LAKE + 0.6) continue;
      if (!addChalet(track, batch, spot, pick)) addPine(track, batch, spot, pick);
    }
  }
}

// Chalets gather on the gentle ground near the road. They stay out of the way of the flights.
function addChalet(track, batch, { x, y, z, distance, s, chance, turn }, pick) {
  const beside = track.zoneAt(s).kind === 'lane' ? 34 : 21;
  if (chance > 0.2 || distance < beside || distance > SLOPES_START + 40 || !track.hasRoad(s) || track.isUnderFlight(x, z, FLIGHT_ROOM)) return false;
  const facing = placed({ x, y, z }, turn + Math.PI * pick.one([0, 0.5, 1, 1.5]));
  batch.add(distance < DETAIL_REACH ? pick.one(CHALETS) : pick.one(['far_chalet_honey', 'far_chalet_walnut']), facing);
  return true;
}

function addPine(track, batch, { x, y, z, distance, s, chance }, pick) {
  const beside = track.zoneAt(s).kind === 'lane' ? 27 : 14;
  if (chance < CLEARINGS || distance < beside || distance > 330 || !track.hasRoad(s)) return;
  const flown = track.isUnderFlight(x, z, FLIGHT_ROOM);
  const far = distance > DETAIL_REACH && !flown;
  // Beside the high bridges the pines are tall enough to pass by at eye level, except where racers fly.
  const besideBridge = !far && !flown && track.zoneAt(s).kind === 'trestle';
  const names = far ? ['far_pine'] : besideBridge ? ['pine_tall'] : flown ? ['pine_small', 'pine_small', 'boulder'] : ['pine_tall', 'pine_tall', 'pine_small', 'boulder'];
  batch.add(pick.one(names), placed({ x, y, z }, chance * 9, (besideBridge ? 2 : 1) * pick.between(0.8, 1.25)));
}

// Chalets, lamps and small things on both sides wherever the road is a village lane.
function addLanes(track, batch) {
  const { zones, gaps: [gap] } = track.course;
  zones.forEach(({ to, kind }, i) => {
    if (kind !== 'lane') return;
    const start = zones[i - 1]?.to ?? 0;
    // The last lane begins where the big jump lands.
    const from = track.hasRoad(start) ? start : gap.to;
    for (const side of [-1, 1]) addFronts(track, batch, { from: from + 8, to: to - 8, side });
  });
  batch.add('church', placed(track.place(CHURCH, 38, -1), -track.at(CHURCH).heading - Math.PI / 2));
}

function addFronts(track, batch, { from, to, side }) {
  for (let s = from, index = side > 0 ? 2 : 0; s < to; s += 6.6, index++) {
    const road = track.at(s);
    const facing = Math.atan2(-side * road.rightX, -side * road.rightZ);
    const spot = track.place(s, side * 20.6);
    if (index % 2 === 0 && track.nearest(spot.x, spot.z).distance > 19.5) batch.add(LANE_FRONTS[(index / 2) % LANE_FRONTS.length], placed({ ...spot, y: road.y }, facing));
    const name = CURBSIDE[index % CURBSIDE.length];
    batch.add(name, placed(track.place(s + 3.3, side * (name === 'hut_green' ? 12.4 : 10.6), 0.1), facing + (name === 'lamp' ? Math.PI / 2 : 0)));
  }
}

function addTrestles(track, batch) {
  for (let s = 16; s < track.length; s += 16) {
    if (!track.hasRoad(s) || track.zoneAt(s).kind !== 'trestle') continue;
    const { heading, bank } = track.at(s);
    batch.add('trestle', placed(track.place(s, 0, -1.4 - Math.abs(bank) * 9), -heading));
    if (s % 48 === 0) for (const side of [-1, 1]) batch.add('lamp', placed(track.place(s, side * 9), -heading));
  }
}

// Stalls and small pines on the ice beside the finish.
function addMarket(track, batch) {
  const { finish } = track.course;
  for (let i = 0; i < 12; i++) {
    const side = i % 2 ? 1 : -1;
    const s = finish - 118 + i * 17;
    const road = track.at(s);
    const facing = Math.atan2(-side * road.rightX, -side * road.rightZ);
    batch.add(i % 4 < 2 ? 'hut_red' : 'hut_green', placed(track.place(s, side * 13.5, -0.25), facing, 1.25));
    batch.add('pine_small', placed(track.place(s + 8, side * 13.5, -0.25), i, 0.9));
    if (i % 3 === 0) batch.add('lamp', placed(track.place(s + 4, side * 9.4, -0.25), -road.heading));
  }
}

function addPeaks(group, { pieces, pick, mood }) {
  const [x, z] = CENTER;
  for (let i = 0; i < 22; i++) {
    const near = i % 2;
    const turn = (i / 22) * Math.PI * 2 + pick.between(-0.08, 0.08);
    const reach = near ? pick.between(1250, 1450) : pick.between(1900, 2150);
    const wide = near ? pick.between(420, 560) : pick.between(620, 820);
    const size = new THREE.Vector3(wide, pick.between(0.75, 1.15) * (near ? 430 : 900), wide);
    const matrix = placed({ x: x + Math.sin(turn) * reach, y: -20, z: z + Math.cos(turn) * reach }, pick.between(0, 6), size);
    addFar(group, pieces.get(pick.one(['peak_sharp', 'peak_broad'])), { matrix, tint: mood.peaks, glow: near ? 0.16 : 0.34, haze: mood.haze });
  }
}

// --- moving things -------------------------------------------------------------------------------------------------

// Cabins travel up one cable and down the other.
function addLift(group, batch, { pieces, land }) {
  const { from, to, stops } = LIFT;
  const way = new THREE.Vector2(to[0] - from[0], to[1] - from[1]).normalize();
  const heading = Math.atan2(way.x, way.y);
  const masts = Array.from({ length: stops }, (_, i) => {
    const [x, z] = [0, 1].map((axis) => from[axis] + ((to[axis] - from[axis]) * i) / (stops - 1));
    return new THREE.Vector3(x, land(x, z).y, z);
  });
  masts.forEach((mast) => batch.add('pylon', placed(mast, heading)));
  const cables = [-1, 1].map((side) => liftCable(masts, new THREE.Vector3(way.y * side, 0, -way.x * side)));
  const steel = new THREE.MeshLambertMaterial({ color: '#4a5468' });
  cables.forEach((cable) => group.add(new THREE.Mesh(new THREE.TubeGeometry(cable, 90, 0.07, 4), steel)));
  const cabins = Array.from({ length: CABINS }, (_, i) => mesh(pieces, i % 2 ? 'gondola_red' : 'gondola_yellow'));
  cabins.forEach((cabin) => { cabin.rotation.y = heading; group.add(cabin); });
  return (clock) => cabins.forEach((cabin, i) => {
    const share = (clock * 0.009 + i / CABINS) % 1;
    cables[i % 2].getPointAt(i % 2 ? 1 - share : share, cabin.position);
  });
}

// Runs over the masts on one side and sags between them.
function liftCable(masts, side) {
  const hooks = masts.map((mast) => mast.clone().addScaledVector(side, 3.2).setY(mast.y + LIFT.height));
  return new THREE.CatmullRomCurve3(hooks.flatMap((hook, i) => {
    const next = hooks[i + 1];
    return next ? [hook, hook.clone().lerp(next, 0.5).add(new THREE.Vector3(0, -2.4, 0))] : [hook];
  }));
}

function addBalloons(group, pieces) {
  const spots = [[-150, 178, -330, 'red'], [70, 160, -330, 'blue'], [-290, 128, -640, 'blue'], [-70, 100, -690, 'red'], [110, 74, -1120, 'red'], [-150, 82, -1230, 'blue']];
  const balloons = spots.map(([x, y, z, tone]) => {
    const balloon = mesh(pieces, `balloon_${tone}`);
    balloon.position.set(x, y, z);
    group.add(balloon);
    return { balloon, x, y };
  });
  return (clock) => balloons.forEach(({ balloon, x, y }, i) => {
    balloon.position.x = x + Math.sin(clock * 0.09 + i) * 9;
    balloon.position.y = y + Math.sin(clock * 0.4 + i * 2) * 1.6;
  });
}

// Flakes fill a box that travels with the camera, so a few hundred of them snow over the whole valley.
const FLAKE_MOVES = `uniform float clock; uniform float scale;
  const vec3 box = vec3(70.0, 40.0, 70.0);
  void main() {
    vec3 drift = vec3(sin(clock * 0.7 + position.x * 40.0) * 1.2 - clock * 1.5, -clock * 4.5, clock);
    vec3 spot = mod(position * box + drift - cameraPosition, box) - box * 0.5 + cameraPosition;
    vec4 view = viewMatrix * vec4(spot, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = scale * (0.7 + position.y * 0.8) / max(-view.z, 3.0);
  }`;
const FLAKE_LOOKS = `void main() {
    float edge = length(gl_PointCoord - 0.5);
    if (edge > 0.5) discard;
    gl_FragColor = vec4(1.0, 1.0, 1.0, 0.85 * smoothstep(0.5, 0.2, edge));
  }`;

function addSnowfall(group) {
  const uniforms = { clock: { value: 0 }, scale: { value: 1 } };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: FLAKE_MOVES, fragmentShader: FLAKE_LOOKS, transparent: true, depthWrite: false, fog: false });
  const seeds = new Float32Array(FLAKES * 3).map(() => Math.random());
  const flakes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(seeds, 3)), material);
  flakes.frustumCulled = false;
  group.add(flakes);
  return (clock) => {
    uniforms.clock.value = clock;
    uniforms.scale.value = window.innerHeight * 0.13 * Math.min(window.devicePixelRatio, 2);
  };
}
