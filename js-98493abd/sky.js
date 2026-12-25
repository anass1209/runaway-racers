// Sky, clouds, hills on the horizon and water: what every world has far away.
import * as THREE from 'three';
import { painted, placed } from './models.js';

export const WATER = 1;

export function addSky(group, { pieces, pick, mood, center: [x, z] }) {
  const [top, middle, low] = mood.sky.map((color) => new THREE.Color(color));
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2600, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: top }, middle: { value: middle }, low: { value: low } },
    vertexShader: 'varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 middle; uniform vec3 low; varying vec3 way;
      void main() { float h = normalize(way).y; vec3 c = mix(low, middle, smoothstep(0.0, 0.16, h)); gl_FragColor = vec4(mix(c, top, smoothstep(0.12, 0.6, h)), 1.0);
      #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -1;
  sky.position.set(x, 0, z);
  group.add(sky);
  for (let i = 0; i < 16; i++) {
    const turn = (i / 16) * Math.PI * 2 + pick.between(-0.15, 0.15);
    const reach = pick.between(1300, 1900);
    const spot = { x: x + Math.sin(turn) * reach, y: pick.between(330, 620), z: z + Math.cos(turn) * reach };
    addFar(group, pieces.get('cloud'), { matrix: placed(spot, pick.between(0, 6), pick.between(8, 15)), tint: mood.clouds, glow: mood.cloudGlow, haze: mood.haze });
  }
  if (mood.stars) addStars(group, { x, z, pick });
}

// Something too far away for the fog.
export function addFar(group, geometry, { matrix, tint, glow, haze }) {
  const material = painted.clone();
  Object.assign(material, { fog: false });
  material.color.set(tint);
  material.emissive.set(haze).multiplyScalar(glow);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.applyMatrix4(matrix);
  group.add(mesh);
}

function addStars(group, { x, z, pick }) {
  const spots = Array.from({ length: 420 }, () => {
    const [turn, height] = [pick.between(0, Math.PI * 2), Math.asin(pick.between(0.1, 1))];
    return new THREE.Vector3(Math.sin(turn) * Math.cos(height), Math.sin(height), Math.cos(turn) * Math.cos(height)).multiplyScalar(2500);
  });
  const stars = new THREE.Points(new THREE.BufferGeometry().setFromPoints(spots), new THREE.PointsMaterial({ color: '#e9edff', size: 2.6, sizeAttenuation: false, fog: false }));
  const moon = new THREE.Mesh(new THREE.CircleGeometry(120, 40), new THREE.MeshBasicMaterial({ color: '#fff6dc', fog: false }));
  moon.position.set(230, 640, -2300);
  moon.lookAt(0, 0, 0);
  const sky = new THREE.Group().add(stars, moon);
  sky.position.set(x, 0, z);
  group.add(sky);
}

export function addHills(group, { pick, mood, center: [x, z] }) {
  for (let i = 0; i < 26; i++) {
    const turn = (i / 26) * Math.PI * 2;
    const material = new THREE.MeshLambertMaterial({ color: mood.hills[i % 3], fog: false, emissive: mood.hillGlow, emissiveIntensity: 0.45 });
    const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), material);
    hill.position.set(x + Math.sin(turn) * 2250, -30, z + Math.cos(turn) * 2250);
    hill.scale.set(pick.between(330, 520), pick.between(90, 250), pick.between(330, 520));
    group.add(hill);
  }
}

export function addWater(group, mood, [x, z]) {
  const [deep, light] = mood.water.map((color) => new THREE.Color(color));
  const material = new THREE.ShaderMaterial({
    fog: false,
    uniforms: { clock: { value: 0 }, deep: { value: deep }, light: { value: light }, haze: { value: new THREE.Color(mood.haze) } },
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
  water.position.set(x, WATER, z);
  group.add(water);
  return (clock) => { material.uniforms.clock.value = clock; };
}
