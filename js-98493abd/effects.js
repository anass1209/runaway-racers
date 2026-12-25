// Dust, sparks, coin glints, confetti and speed lines. Everything comes from one reused pool.
import * as THREE from 'three';

const POOL = 260;
const CONFETTI = ['#e5483b', '#ffd23f', '#2a63c9', '#3fa66a', '#ffffff', '#f07aa2'];
const DUST = { street: '#e9e1d4', viaduct: '#e9e1d4', pier: '#e8c48d', lane: '#ffffff', trestle: '#ffffff', ice: '#ffffff' };
const DEBRIS = { hay: { color: '#e6bb55', flat: 0.25 }, logs: { color: '#a8703f', flat: 0.4 }, snowman: { color: '#ffffff', flat: 0.9 } };
const random = (low, high) => low + (high - low) * Math.random();

export function createEffects(scene, camera) {
  const material = new THREE.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0.12 });
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), material, POOL);
  mesh.frustumCulled = false;
  const bits = Array.from({ length: POOL }, () => ({ life: 0, span: 1, position: new THREE.Vector3(), speed: new THREE.Vector3(), size: 1, weight: 0, flat: 1, turn: 0 }));
  const empty = new THREE.Matrix4().makeScale(0, 0, 0);
  bits.forEach((_, i) => { mesh.setMatrixAt(i, empty); mesh.setColorAt(i, new THREE.Color('#ffffff')); });
  scene.add(mesh);
  const lines = createSpeedLines(camera);
  let cursor = 0;

  function emit(origin, { color, speed, size, span, weight = 0, flat = 1 }) {
    const bit = bits[cursor];
    Object.assign(bit, { life: span, span, size, weight, flat, turn: random(0, 6) });
    bit.position.copy(origin);
    bit.speed.set(...speed);
    mesh.setColorAt(cursor, new THREE.Color(color));
    mesh.instanceColor.needsUpdate = true;
    cursor = (cursor + 1) % POOL;
  }

  const burst = (origin, count, make) => { for (let i = 0; i < count; i++) emit(origin, make()); };
  const upwards = (spread, rise) => [random(-spread, spread), random(rise * 0.3, rise), random(-spread, spread)];

  return {
    dust: (origin, kind, count = 1) => burst(origin, count, () => ({ color: DUST[kind], speed: upwards(1.4, 1.5), size: random(0.07, 0.17), span: random(0.25, 0.45), flat: 0.7 })),
    puff: (origin) => burst(origin, 16, () => ({ color: '#ffffff', speed: upwards(5, 5), size: random(0.4, 0.8), span: random(0.5, 0.8) })),
    debris: (origin, kind) => {
      const pieces = DEBRIS[kind];
      if (pieces) burst(origin, 16, () => ({ ...pieces, speed: upwards(8, 9), size: random(0.1, 0.26), span: random(0.5, 0.9), weight: 16 }));
    },
    sparks: (origin) => burst(origin, 7, () => ({ color: '#ffd23f', speed: upwards(7, 7), size: random(0.07, 0.13), span: random(0.25, 0.45), weight: 18 })),
    coin: (origin) => burst(origin, 6, () => ({ color: '#ffe27a', speed: upwards(4, 6), size: random(0.05, 0.1), span: 0.35, weight: 9 })),
    bubble: (origin) => emit(origin, { color: '#ffffff', speed: upwards(1, 1.6), size: random(0.08, 0.2), span: random(0.6, 1.1) }),
    confetti: (origin) => burst(origin, 9, () => ({
      color: CONFETTI[Math.floor(Math.random() * CONFETTI.length)], speed: [random(-7, 7), random(7, 15), random(-7, 7)], size: random(0.06, 0.12), span: random(1.6, 2.6), weight: 9, flat: 0.2,
    })),
    update(dt, rush) {
      const matrix = new THREE.Matrix4();
      const turn = new THREE.Quaternion();
      bits.forEach((bit, i) => {
        if (bit.life <= 0) return;
        bit.life -= dt;
        bit.speed.y -= bit.weight * dt;
        bit.speed.multiplyScalar(Math.exp(-1.6 * dt));
        bit.position.addScaledVector(bit.speed, dt);
        const left = Math.max(bit.life / bit.span, 0);
        const size = bit.size * (bit.weight ? Math.min(1, left * 3) : Math.sin(Math.PI * Math.sqrt(left)));
        turn.setFromEuler(new THREE.Euler(bit.turn + bit.life * 7, bit.turn, bit.life * 5));
        mesh.setMatrixAt(i, left ? matrix.compose(bit.position, turn, new THREE.Vector3(size, size * bit.flat, size)) : empty);
      });
      mesh.instanceMatrix.needsUpdate = true;
      lines.update(dt, rush);
    },
  };
}

// White streaks around the edge of the screen while boosting.
function createSpeedLines(camera) {
  const COUNT = 46;
  const material = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, fog: false });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.035, 5), material, COUNT);
  mesh.frustumCulled = false;
  camera.add(mesh);
  const streaks = Array.from({ length: COUNT }, () => ({ turn: random(0, Math.PI * 2), reach: random(3.4, 6), depth: random(-34, -4), pace: random(60, 95) }));
  const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  return {
    update(dt, rush) {
      material.opacity += ((rush ? 0.5 : 0) - material.opacity) * Math.min(1, dt * 6);
      mesh.visible = material.opacity > 0.01;
      if (!mesh.visible) return;
      streaks.forEach((streak, i) => {
        streak.depth += streak.pace * dt;
        if (streak.depth > -3) Object.assign(streak, { depth: -34, turn: random(0, Math.PI * 2) });
        const roll = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), streak.turn);
        const spot = new THREE.Vector3(0, streak.reach, streak.depth).applyQuaternion(roll);
        mesh.setMatrixAt(i, new THREE.Matrix4().compose(spot, roll.multiply(flat), new THREE.Vector3(1, 1, 1)));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
