// Renderer, light and camera.
import * as THREE from 'three';
import { SIGHT } from './models.js';

const PORTRAIT_LIGHT = new THREE.Vector3(-0.55, 0.8, -0.75).normalize();
const SHADOW_REACH = 46;
const NARROW = 0.46;
const SLOW_FRAME = 1 / 45;
const FRAMES_WATCHED = 90;
const ease = (from, to, speed, dt) => from + (to - from) * (1 - Math.exp(-speed * dt));

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#ffffff', 150, SIGHT * 1.12);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.5, 4200);
  const { sun, ambient, headlight } = createLights(scene);
  const sunWay = new THREE.Vector3(0, 1, 0);
  const pace = { ratio: Math.min(window.devicePixelRatio, 2), frames: 0, seconds: 0 };
  const view = { position: new THREE.Vector3(), target: new THREE.Vector3(), heading: 0, zoom: 0, shake: 0, wide: false };

  function resize() {
    const { innerWidth: width, innerHeight: height } = window;
    renderer.setPixelRatio(pace.ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    view.wide = camera.aspect > 1;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  function look(from, at, light = sunWay) {
    camera.position.copy(from);
    camera.lookAt(at);
    sun.position.copy(at).addScaledVector(light, 90);
    sun.target.position.copy(at);
  }

  return {
    renderer, scene, camera,
    setMood(mood) {
      scene.fog.color.set(mood.haze);
      const [above, below, strength] = mood.ambient;
      ambient.color.set(above);
      ambient.groundColor.set(below);
      ambient.intensity = strength;
      sun.color.set(mood.sun[0]);
      sun.intensity = mood.sun[1];
      sunWay.set(...mood.sunWay).normalize();
      headlight.visible = mood.headlight ?? false;
    },
    // Slow phones get a slightly softer picture instead of a jerky race.
    watchPace(dt) {
      pace.frames += 1;
      pace.seconds += dt;
      if (pace.frames < FRAMES_WATCHED) return;
      const slow = pace.seconds / pace.frames > SLOW_FRAME;
      Object.assign(pace, { frames: 0, seconds: 0 });
      if (!slow || pace.ratio <= 1) return;
      pace.ratio = Math.max(1, pace.ratio - 0.25);
      resize();
    },
    shake(force) { view.shake = Math.max(view.shake, force); },
    // Behind and above the player; pulls back and widens with speed.
    chase(racer, dt, snap = false) {
      const speed = snap ? 1000 : 1;
      const turn = Math.atan2(Math.sin(racer.heading - view.heading), Math.cos(racer.heading - view.heading));
      view.heading += turn * (1 - Math.exp(-4.2 * speed * dt));
      view.zoom = ease(view.zoom, racer.boost > 0 ? 1 : 0, 4 * speed, dt);
      view.shake = Math.max(0, view.shake - dt * 2.4);
      const [back, up] = view.wide ? [9.4, 5.2] : [10.4, 6.4];
      const { x, y, z } = racer.position;
      const [forwardX, forwardZ] = [Math.sin(view.heading), -Math.cos(view.heading)];
      const lift = racer.mode === 'air' ? 1.6 : 0;
      const wanted = new THREE.Vector3(x - forwardX * back, y + up + lift, z - forwardZ * back);
      view.position.x = wanted.x;
      view.position.z = wanted.z;
      view.position.y = ease(view.position.y, wanted.y, 9 * speed, dt);
      view.target.set(x + forwardX * 9, ease(view.target.y, y + 1.1, 10 * speed, dt), z + forwardZ * 9);
      headlight.position.set(x, y + 2.4, z);
      headlight.target.position.set(x + forwardX * 17, y - 1, z + forwardZ * 17);
      const jolt = view.shake * 0.35;
      const from = view.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * jolt, (Math.random() - 0.5) * jolt, 0));
      camera.fov = (view.wide ? 56 : 66) + view.zoom * 11;
      camera.updateProjectionMatrix();
      look(from, view.target);
    },
    // Circles a point, for the start screen and the finish.
    orbit(center, { turn, reach, height, portrait = false }) {
      camera.fov = view.wide ? 38 : 50;
      camera.updateProjectionMatrix();
      // Step back on very narrow screens so the whole vehicle stays in the picture.
      const distance = reach * Math.max(1, NARROW / camera.aspect);
      const at = new THREE.Vector3(center.x, center.y + 1.3, center.z);
      const from = new THREE.Vector3(center.x + Math.sin(turn) * distance, center.y + height, center.z + Math.cos(turn) * distance);
      view.position.copy(from);
      view.target.copy(at);
      look(from, at, portrait ? PORTRAIT_LIGHT : sunWay);
    },
    render: () => renderer.render(scene, camera),
  };
}

function createLights(scene) {
  const ambient = new THREE.HemisphereLight();
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -SHADOW_REACH, right: SHADOW_REACH, top: SHADOW_REACH, bottom: -SHADOW_REACH, near: 1, far: 190 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.05;
  const headlight = new THREE.SpotLight('#ffe2a8', 300, 70, 0.42, 0.7, 1.5);
  scene.add(ambient, sun, sun.target, headlight, headlight.target);
  return { sun, ambient, headlight };
}
