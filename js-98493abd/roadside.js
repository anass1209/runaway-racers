// What stands along the road in every world: supporters, garlands, and light under the lamps at night.
import * as THREE from 'three';
import { painted, placed } from './models.js';
import { hasSidewalk, tilted } from './road.js';

const FANS = ['fan_red', 'fan_blue', 'fan_yellow', 'fan_green'];

// Repeatable random choices, so a world always looks the same.
export function picker(seed) {
  let state = seed;
  const next = () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
  return { next, one: (list) => list[Math.floor(next() * list.length)], between: (low, high) => low + (high - low) * next() };
}

// A piece that moves on its own instead of being melted into the scenery.
export function mesh(pieces, name) {
  const piece = new THREE.Mesh(pieces.get(name), painted);
  piece.castShadow = piece.receiveShadow = true;
  return piece;
}

export function addBunting(track, batch) {
  for (const s of track.course.bunting) batch.add('bunting', placed(track.place(s, 0), -track.at(s).heading));
}

export function addCrowd(group, { pieces, track, pick }) {
  const stands = track.course.crowds.map(([from, to]) => Array.from({ length: Math.round((to - from) / 1.5) }, () => {
    const s = pick.between(from, to);
    const side = pick.one([-1, 1]);
    const reach = hasSidewalk(track.zoneAt(s).kind) ? pick.between(9.2, 12.4) : 9.05;
    return { ...track.place(s, side * reach, 0.1), turn: -track.at(s).heading - side * Math.PI / 2, beat: pick.between(0, 6), name: pick.one(FANS) };
  }));
  const jump = (fan, clock) => placed({ x: fan.x, y: fan.y + Math.abs(Math.sin(clock * 5 + fan.beat)) * 0.35, z: fan.z }, fan.turn, 1.15);
  const crowds = stands.flatMap((fans) => FANS.map((name) => {
    const members = fans.filter((fan) => fan.name === name);
    const crowd = new THREE.InstancedMesh(pieces.get(name), painted, members.length);
    crowd.castShadow = true;
    members.forEach((fan, i) => crowd.setMatrixAt(i, jump(fan, 0)));
    crowd.computeBoundingSphere();
    group.add(crowd);
    return { crowd, members };
  }));
  return (clock) => {
    for (const { crowd, members } of crowds) {
      members.forEach((fan, i) => crowd.setMatrixAt(i, jump(fan, clock)));
      crowd.instanceMatrix.needsUpdate = true;
    }
  };
}

// A warm pool of light on the road for each lamp, given as { s, x }.
export function addLampLight(group, track, lamps) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const pen = canvas.getContext('2d');
  const glow = pen.createRadialGradient(64, 64, 4, 64, 64, 64);
  glow.addColorStop(0, 'rgba(255, 196, 110, 0.85)');
  glow.addColorStop(0.5, 'rgba(255, 170, 90, 0.3)');
  glow.addColorStop(1, 'rgba(255, 160, 80, 0)');
  pen.fillStyle = glow;
  pen.fillRect(0, 0, 128, 128);
  const material = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(15, 15).rotateX(-Math.PI / 2), material, lamps.length);
  lamps.forEach(({ s, x }, i) => pools.setMatrixAt(i, tilted(track, s, x)));
  pools.computeBoundingSphere();
  group.add(pools);
}
