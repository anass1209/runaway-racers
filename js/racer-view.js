// Shows one racer: the vehicle rolls, leans and spins, the driver moves, the parasol opens in the air.
import * as THREE from 'three';

const SIZE = 1.18;
const SPIN_SECONDS = 0.7;
const ease = (from, to, speed, dt) => from + (to - from) * (1 - Math.exp(-speed * dt));

const LENS = { gone: 4.6, whole: 6.4 };

export function createRacerView({ scene, camera }, racers, name) {
  const model = racers.getObjectByName(name).clone(true);
  const part = (suffix) => model.getObjectByName(`${name}_${suffix}`);
  const parts = {
    body: part('body'), head: part('head'), armL: part('armL'), armR: part('armR'), parasol: part('parasol'),
    front: [part('wheelFL'), part('wheelFR')], back: [part('wheelBL'), part('wheelBR')],
  };
  const radius = parts.front[0].position.y;
  parts.front.forEach((wheel) => { wheel.rotation.order = 'YXZ'; });
  [parts.armL, parts.armR].forEach((arm) => { arm.rotation.order = 'ZYX'; });
  const shell = new THREE.Group();
  shell.rotation.order = 'YXZ';
  shell.scale.setScalar(SIZE);
  model.position.set(0, 0, 0);
  shell.add(model);
  scene.add(shell);

  const pose = { pitch: 0, roll: 0, steer: 0, open: 0, squash: 0, squashSpeed: 0, cheer: 0, rolled: 0 };

  function follow(racer, track, dt) {
    const airborne = racer.mode === 'air';
    const climb = airborne ? racer.fall * 0.5 : racer.climb;
    pose.pitch = ease(pose.pitch, Math.atan2(climb, Math.max(racer.speed, 10)), airborne ? 5 : 14, dt);
    pose.steer = ease(pose.steer, racer.steer, 9, dt);
    const bank = airborne ? pose.steer * 0.5 : Math.atan(track.at(racer.s).bank) + pose.steer * 0.07;
    pose.roll = ease(pose.roll, bank, 8, dt);
    shell.position.set(racer.position.x, racer.position.y, racer.position.z);
    const twirl = racer.spin > 0 ? (1 - racer.spin / SPIN_SECONDS) * Math.PI * 2 : 0;
    shell.rotation.set(pose.pitch, -racer.heading + twirl, -pose.roll);
  }

  function animateDriver(racer, clock, dt) {
    const airborne = racer.mode === 'air' && racer.airTime > 0.2;
    pose.open = ease(pose.open, airborne ? 1 : 0, airborne ? 9 : 14, dt);
    parts.parasol.visible = pose.open > 0.04;
    parts.parasol.scale.set(0.12 + pose.open * 0.88, 0.5 + pose.open * 0.5, 0.12 + pose.open * 0.88);
    parts.body.rotation.z = -pose.steer * 0.26;
    parts.body.rotation.x = racer.boost > 0 ? 0.2 : Math.sin(clock * 9 + racer.index) * 0.02;
    parts.head.rotation.set(0, -pose.steer * 0.5, -pose.steer * 0.12);
    const wave = pose.cheer ? 1.5 + Math.sin(clock * 11) * 0.3 : pose.open * 1.4;
    const spread = pose.cheer * 0.55;
    parts.armL.rotation.set(wave + pose.steer * 0.3, 0, spread);
    parts.armR.rotation.set(wave - pose.steer * 0.3, 0, -spread);
  }

  function animateVehicle(racer, clock, dt) {
    pose.rolled -= (racer.speed * dt) / (radius * SIZE);
    for (const wheel of parts.front) wheel.rotation.set(pose.rolled, -pose.steer * 0.42, 0);
    for (const wheel of parts.back) wheel.rotation.x = pose.rolled;
    pose.squashSpeed += (-pose.squash * 260 - pose.squashSpeed * 13) * dt;
    pose.squash += pose.squashSpeed * dt;
    const rattle = racer.mode === 'road' && racer.speed > 8 ? Math.sin(clock * 41 + racer.index * 2) * 0.012 : 0;
    model.scale.set(1 + pose.squash * 0.4, 1 - pose.squash, 1 + pose.squash * 0.4);
    model.position.y = rattle;
  }

  return {
    shell,
    update(racer, track, { clock, dt }) {
      follow(racer, track, dt);
      // Racers right in front of the lens would hide the race, so they shrink away.
      const room = (shell.position.distanceTo(camera.position) - LENS.gone) / (LENS.whole - LENS.gone);
      shell.visible = racer.mode !== 'lost' && room > 0;
      shell.scale.setScalar(SIZE * Math.min(1, Math.max(room, 0.01)));
      animateDriver(racer, clock, dt);
      animateVehicle(racer, clock, dt);
    },
    squash(force) { pose.squashSpeed = Math.min(force, 1) * 7; },
    cheer() { pose.cheer = 1; },
    remove: () => scene.remove(shell),
  };
}
