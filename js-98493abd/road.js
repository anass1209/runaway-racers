// Builds the road surface, its edges, and everything that lies on it.
import * as THREE from 'three';
import { painted, placed } from './models.js';

const ROAD_EDGE = 8.6;
const SIDEWALK = 13.4;
const TILE = ROAD_EDGE * 2;
const BLOCK = 3;
// How each kind of ground is painted, the colours of its barriers, and what it looks like beside a street.
const GROUNDS = {
  street: { paint: paintAsphalt, barriers: ['#e5483b', '#fffaf0'], sidewalk: paintPaving },
  viaduct: { paint: paintConcrete, barriers: ['#1f8f9c', '#fffaf0'] },
  pier: { paint: paintPlanks, barriers: ['#2a63c9', '#fffaf0'] },
  lane: { paint: paintCobbles, barriers: ['#e5483b', '#fffaf0'], sidewalk: paintSnow },
  trestle: { paint: paintTimber, barriers: ['#f07f2e', '#fffaf0'] },
  ice: { paint: paintIce, barriers: ['#2a63c9', '#fffaf0'] },
};
const LYING_ACROSS = ['hay', 'logs'];

export const hasSidewalk = (kind) => Boolean(GROUNDS[kind].sidewalk);

export function buildRoad(scene, track, batch) {
  const surfaces = new Map();
  const surface = (paint) => {
    if (!surfaces.has(paint)) surfaces.set(paint, canvasMaterial(paint));
    return surfaces.get(paint);
  };
  const side = new THREE.MeshLambertMaterial({ color: '#cbbfa9' });
  for (const { from, to, kind } of stretches(track)) {
    const { paint, sidewalk } = GROUNDS[kind];
    const add = (strip, material) => {
      const mesh = new THREE.Mesh(ribbon(track, { from, to, ...strip }), material);
      mesh.receiveShadow = true;
      mesh.castShadow = strip.casts ?? false;
      scene.add(mesh);
    };
    add({ profile: [[-ROAD_EDGE, 0], [ROAD_EDGE, 0]], casts: true }, surface(paint));
    if (sidewalk) {
      for (const s of [-1, 1]) add({ profile: order(s, [[s * ROAD_EDGE, 0], [s * ROAD_EDGE, 0.16], [s * SIDEWALK, 0.16], [s * SIDEWALK, -4]]) }, surface(sidewalk));
    } else {
      add({ profile: [[ROAD_EDGE, 0], [ROAD_EDGE + 0.5, 0], [ROAD_EDGE + 0.5, -1.5], [-ROAD_EDGE - 0.5, -1.5], [-ROAD_EDGE - 0.5, 0], [-ROAD_EDGE, 0]], casts: true }, side);
    }
  }
  placeBarriers(track, batch);
  placeCourseParts(track, batch);
}

const order = (side, profile) => (side > 0 ? profile : [...profile].reverse());

// Cuts the course wherever the ground kind changes or the road is broken.
function stretches(track) {
  const { zones, gaps } = track.course;
  const cuts = [0, ...zones.map(({ to }) => Math.min(to, track.length)), ...gaps.flatMap(({ from, to }) => [from, to])].sort((a, b) => a - b);
  return cuts.slice(1)
    .map((to, i) => ({ from: cuts[i], to, kind: track.zoneAt((cuts[i] + to) / 2).kind }))
    .filter(({ from, to }) => to > from && track.hasRoad((from + to) / 2));
}

function ribbon(track, { from, to, profile }) {
  const rows = Math.max(2, Math.ceil((to - from) / 2) + 1);
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let segment = 0; segment < profile.length - 1; segment++) {
    const base = positions.length / 3;
    for (let row = 0; row < rows; row++) {
      const s = from + ((to - from) * row) / (rows - 1);
      const road = track.at(s);
      for (const [x, y] of [profile[segment], profile[segment + 1]]) {
        positions.push(road.x + road.rightX * x, road.y - x * road.bank + y, road.z + road.rightZ * x);
        uvs.push((x + y) / TILE + 0.5, s / TILE);
      }
      if (row === 0) continue;
      const i = base + row * 2;
      indices.push(i - 2, i - 1, i, i - 1, i + 1, i);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function placeBarriers(track, batch) {
  for (let s = 1.5; s < track.length; s += BLOCK) {
    if (!track.hasRoad(s - 2) || !track.hasRoad(s + 2)) continue;
    const colors = GROUNDS[track.zoneAt(s).kind].barriers;
    for (const side of [-1, 1]) {
      if (track.isOpen(s, side)) continue;
      const block = placed(track.place(s, side * (ROAD_EDGE - 0.35)), -track.at(s).heading);
      batch.add('barrier', block, new THREE.Color(colors[Math.floor(s / BLOCK / 2) % 2]));
    }
  }
}

function placeCourseParts(track, batch) {
  const { ramps, pads, openings, finish } = track.course;
  const along = (s) => -track.at(s).heading;
  for (const { s, x, width, length, height } of ramps) batch.add('ramp', placed(track.place(s, x), along(s), new THREE.Vector3(width, height, length)));
  for (const { s, x } of pads) batch.add('pad', tilted(track, s, x));
  for (const { from, side } of openings) {
    for (const s of [from - 26, from + 34]) batch.add('arrow_sign', placed(track.place(s, -side * 9.4, 1.2), along(s) + (side > 0 ? Math.PI : 0)));
  }
  batch.add('gate_start', placed(track.place(56, 0), along(56)));
  batch.add('gate_finish', placed(track.place(finish, 0), along(finish)));
}

// Lies flat on the slope of the road.
export function tilted(track, s, x) {
  const road = track.at(s);
  const turn = new THREE.Euler(Math.atan(road.slope), -road.heading, -Math.atan(road.bank), 'YXZ');
  const { x: px, y, z } = track.place(s, x, 0.02);
  return new THREE.Matrix4().compose(new THREE.Vector3(px, y, z), new THREE.Quaternion().setFromEuler(turn), new THREE.Vector3(1, 1, 1));
}

export function createCoins(scene, pieces, coins) {
  const mesh = new THREE.InstancedMesh(pieces.get('coin'), painted, coins.length);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  scene.add(mesh);
  return {
    update(clock) {
      coins.forEach((coin, index) => {
        const bob = Math.sin(clock * 3 + index * 0.6) * 0.12;
        mesh.setMatrixAt(index, placed({ x: coin.x, y: coin.y + bob, z: coin.z }, clock * 2.6 + index * 0.35, coin.taken ? 0 : 1.15));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
    remove: () => scene.remove(mesh),
  };
}

// Cones, hay, snowmen and the like stand on the road until somebody sends them flying.
export function createObstacles(scene, pieces, { obstacles, track }) {
  const standing = new Map(obstacles.map((obstacle) => {
    const mesh = new THREE.Mesh(pieces.get(obstacle.kind), painted);
    const { x, y, z } = track.place(obstacle.s, obstacle.x);
    mesh.position.set(x, y, z);
    mesh.rotation.y = -track.at(obstacle.s).heading + (LYING_ACROSS.includes(obstacle.kind) ? Math.PI / 2 : 0);
    mesh.castShadow = true;
    scene.add(mesh);
    return [obstacle, { mesh, flight: null }];
  }));
  return {
    strike(obstacle, racer) {
      const push = racer.speed * 0.35 + 6;
      const side = Math.sign(obstacle.x - racer.x || 1) * 6;
      const [forwardX, forwardZ] = [Math.sin(racer.heading), -Math.cos(racer.heading)];
      standing.get(obstacle).flight = { x: forwardX * push - forwardZ * side, y: 9, z: forwardZ * push + forwardX * side, life: 1.3 };
    },
    update(dt) {
      for (const { mesh, flight } of standing.values()) {
        if (!flight || !mesh.visible) continue;
        flight.life -= dt;
        flight.y -= 22 * dt;
        mesh.position.addScaledVector(flight, dt);
        mesh.rotation.x += 9 * dt;
        mesh.rotation.z += 7 * dt;
        mesh.visible = flight.life > 0;
      }
    },
    remove: () => standing.forEach(({ mesh }) => scene.remove(mesh)),
  };
}

// --- painted surfaces ---------------------------------------------------------------------------------------------

function canvasMaterial(paint) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  paint(canvas.getContext('2d'), 512 / TILE);
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.MeshLambertMaterial({ map });
}

function fill(pen, color) {
  pen.fillStyle = color;
  pen.fillRect(0, 0, 512, 512);
}

function speckle(pen, colors, count) {
  for (let i = 0; i < count; i++) {
    pen.fillStyle = colors[i % colors.length];
    const size = 1 + Math.random() * 2.4;
    pen.fillRect(Math.random() * 512, Math.random() * 512, size, size);
  }
}

function laneMarks(pen, metre, color) {
  pen.fillStyle = color;
  pen.fillRect(0.75 * metre, 0, 0.22 * metre, 512);
  pen.fillRect(512 - 0.97 * metre, 0, 0.22 * metre, 512);
  for (const lane of [1 / 3, 2 / 3]) pen.fillRect(512 * lane - 0.11 * metre, 3 * metre, 0.22 * metre, 5.4 * metre);
}

function paintAsphalt(pen, metre) {
  fill(pen, '#767b88');
  speckle(pen, ['#6d7280', '#7f8491', '#848996'], 1500);
  laneMarks(pen, metre, '#f7efd9');
}

function paintConcrete(pen, metre) {
  fill(pen, '#c3b7a6');
  speckle(pen, ['#b9ad9b', '#cdc2b2'], 1200);
  pen.fillStyle = '#a99c8a';
  for (const y of [0, 256]) pen.fillRect(0, y, 512, 3);
  for (let i = 0; i < 8; i++) {
    pen.fillStyle = i % 2 ? '#fffaf0' : '#1f8f9c';
    for (const x of [0.97, TILE - 1.67]) pen.fillRect(x * metre, i * 64, 0.7 * metre, 64);
  }
  laneMarks(pen, metre, '#fffaf0');
}

function paintPlanks(pen) {
  layPlanks(pen, ['#d6a465', '#cb9757', '#dfb073', '#c89050', '#d9a96b'], '#a87842');
}

function paintTimber(pen, metre) {
  layPlanks(pen, ['#b07a4c', '#a57044', '#b98556', '#a06b40', '#b38052'], '#7d5231');
  driftSnow(pen, metre, 1.5);
}

function layPlanks(pen, tones, gap) {
  const rows = 24;
  const height = 512 / rows;
  for (let row = 0; row < rows; row++) {
    pen.fillStyle = tones[(row * 7) % 5];
    pen.fillRect(0, row * height, 512, height);
    pen.fillStyle = gap;
    pen.fillRect(0, row * height, 512, 1.6);
    pen.fillRect(((row * 173) % 512), row * height, 2, height);
  }
}

function paintPaving(pen, metre) {
  fill(pen, '#d8d0c2');
  speckle(pen, ['#cfc6b7', '#e0d9cc'], 900);
  pen.fillStyle = '#bdb3a3';
  for (let line = 0; line < TILE; line += 2.15) {
    pen.fillRect(0, line * metre, 512, 2);
    pen.fillRect(line * metre, 0, 2, 512);
  }
}

function paintCobbles(pen, metre) {
  fill(pen, '#8b8794');
  const tones = ['#a5a0aa', '#9a95a1', '#afaab2', '#a29ba0'];
  const [rows, columns] = [32, 22];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      pen.fillStyle = tones[(row * 5 + column * 3 + ((row * column) % 3)) % 4];
      pen.fillRect(((column + (row % 2) / 2) * 512) / columns + 1, (row * 512) / rows + 1, 512 / columns - 2.4, 512 / rows - 2.4);
    }
  }
  driftSnow(pen, metre, 2.1);
}

// Snow blown against both edges of the road.
function driftSnow(pen, metre, width) {
  pen.fillStyle = '#eef4fb';
  for (const side of [0, 1]) {
    pen.beginPath();
    pen.moveTo(side * 512, 0);
    for (let y = 0; y <= 512; y += 4) {
      const wave = Math.sin((y / 512) * Math.PI * 4 + side * 2) * 0.35 + Math.sin((y / 512) * Math.PI * 10 + side) * 0.18;
      const reach = (width + wave) * metre;
      pen.lineTo(side ? 512 - reach : reach, y);
    }
    pen.lineTo(side * 512, 512);
    pen.fill();
  }
}

function paintIce(pen, metre) {
  fill(pen, '#b4e0f3');
  speckle(pen, ['#c4e8f7', '#a6d6ec'], 500);
  pen.strokeStyle = '#e4f6fd';
  pen.lineWidth = 1.6;
  for (let i = 0; i < 46; i++) {
    const [x, y] = [Math.random() * 512, Math.random() * 512];
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + (Math.random() - 0.5) * 40, y + 30 + Math.random() * 90);
    pen.stroke();
  }
  driftSnow(pen, metre, 1.2);
}

function paintSnow(pen) {
  fill(pen, '#e9f0f8');
  speckle(pen, ['#dfe8f3', '#f5f9fd'], 900);
  pen.fillStyle = '#d3deeb';
  for (let i = 0; i < 34; i++) pen.fillRect(Math.random() * 512, Math.random() * 512, 5, 9);
}
