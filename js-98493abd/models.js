// Loads the Blender models. Colours and soft shadows are painted on the vertices, so one material fits all.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';

// How much windows shine and how much racers and coins stand out by themselves. Both are zero in daylight.
export const light = { windows: { value: 0 }, self: { value: 0 } };

export const painted = new THREE.MeshLambertMaterial({ vertexColors: true });
painted.onBeforeCompile = (shader) => {
  shader.uniforms.selfLight = light.self;
  shader.fragmentShader = `uniform float selfLight;\n${shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * selfLight;')}`;
};

// Same paint for melted cells, whose colours are stored as square roots and whose fourth channel says what shines at night.
const melted = new THREE.MeshLambertMaterial({ vertexColors: true });
melted.onBeforeCompile = (shader) => {
  shader.uniforms.windowLight = light.windows;
  shader.fragmentShader = `uniform float windowLight;\n${shader.fragmentShader.replace('#include <color_fragment>', `diffuseColor.rgb *= vColor.rgb * vColor.rgb;
    totalEmissiveRadiance += vec3(1.0, 0.66, 0.3) * vColor.a * windowLight;`)}`;
};
export const sharedMaterials = [painted, melted];

// Downloads the models once each; the pieces of a world only when it is first visited.
export function createLibrary() {
  const loader = new GLTFLoader();
  const files = new Map();
  const load = (name, onProgress = () => {}) => {
    if (!files.has(name)) files.set(name, loader.loadAsync(`models/${name}.glb`, ({ loaded, total }) => onProgress(total ? loaded / total : 0)));
    // A failed download can be tried again later.
    files.get(name).catch(() => files.delete(name));
    return files.get(name);
  };
  return {
    async racers(onProgress) {
      const { scene } = await load('racers', onProgress);
      scene.traverse((node) => { if (node.isMesh) Object.assign(node, { material: painted, castShadow: true, receiveShadow: true }); });
      return scene;
    },
    async pieces(world, onProgress) {
      const parts = await Promise.all([load('common'), load(world, onProgress)]);
      const pieces = new Map();
      for (const { scene } of parts) scene.traverse((node) => { if (node.isMesh) pieces.set(node.name, node.geometry); });
      return pieces;
    },
  };
}

const CELL = 110;
export const SIGHT = 620;

// Collects thousands of repeated pieces, then melts all those of a map cell into one shape:
// the whole city costs a few dozen draw calls and the cells out of sight cost nothing.
export class Batch {
  constructor(pieces) {
    this.pieces = pieces;
    this.cells = new Map();
  }

  add(name, matrix, color = null) {
    const [x, z] = [matrix.elements[12], matrix.elements[14]];
    const key = `${name.startsWith('far') ? 'far' : 'near'}|${Math.floor(x / CELL)}|${Math.floor(z / CELL)}`;
    if (!this.cells.has(key)) this.cells.set(key, []);
    this.cells.get(key).push({ name, geometry: this.pieces.get(name), matrix, color });
  }

  // Returns a function that hides the cells lost in the haze.
  build(scene) {
    const meshes = [...this.cells].map(([key, items]) => {
      const mesh = new THREE.Mesh(melt(items), melted);
      mesh.castShadow = key.startsWith('near');
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      scene.add(mesh);
      return mesh;
    });
    this.cells.clear();
    return ({ position }) => {
      for (const mesh of meshes) {
        const { center, radius } = mesh.geometry.boundingSphere;
        mesh.visible = center.distanceTo(position) - radius < SIGHT;
      }
    };
  }
}

function melt(items) {
  const count = items.reduce((sum, { geometry }) => sum + geometry.attributes.position.count, 0);
  const corners = items.reduce((sum, { geometry }) => sum + geometry.index.count, 0);
  const target = { position: new Float32Array(count * 3), normal: new Int8Array(count * 3), color: new Uint8Array(count * 4), index: new Uint32Array(corners) };
  let vertex = 0;
  let corner = 0;
  for (const item of items) {
    copyVertices(item, target, vertex);
    const { index, attributes } = item.geometry;
    for (let i = 0; i < index.count; i++) target.index[corner++] = index.getX(i) + vertex;
    vertex += attributes.position.count;
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.BufferAttribute(target.position, 3));
  shape.setAttribute('normal', new THREE.BufferAttribute(target.normal, 3, true));
  shape.setAttribute('color', new THREE.BufferAttribute(target.color, 4, true));
  shape.setIndex(new THREE.BufferAttribute(target.index, 1));
  shape.computeBoundingSphere();
  return shape;
}

const spot = new THREE.Vector3();
const facing = new THREE.Vector3();
const straighten = new THREE.Matrix3();
const paint = new THREE.Color();

function copyVertices({ name, geometry, matrix, color }, target, start) {
  const { position, normal, color: tone } = geometry.attributes;
  straighten.getNormalMatrix(matrix);
  const shine = lamplighter(name, matrix);
  for (let i = 0; i < position.count; i++) {
    const at = (start + i) * 3;
    const paintAt = (start + i) * 4;
    spot.fromBufferAttribute(position, i).applyMatrix4(matrix).toArray(target.position, at);
    facing.fromBufferAttribute(normal, i).applyMatrix3(straighten).normalize();
    paint.setRGB(tone.getX(i), tone.getY(i), tone.getZ(i));
    target.color[paintAt + 3] = Math.round(shine(paint) * 255);
    if (color) paint.multiply(color);
    [facing.x, facing.y, facing.z].forEach((value, axis) => { target.normal[at + axis] = Math.round(value * 127); });
    // Square roots keep dark tones smooth in 8 bits; the material squares them back.
    [paint.r, paint.g, paint.b].forEach((value, axis) => { target.color[paintAt + axis] = Math.round(Math.sqrt(value) * 255); });
  }
}

// Window glass, whatever its shade: the same blue in the same proportions.
const GLASS = new THREE.Vector3(0.162, 0.533, 0.83);
const isGlass = ({ r, g, b }) => b < 0.3 && (r * GLASS.x + g * GLASS.y + b * GLASS.z) / Math.hypot(r, g, b) > 0.997;
const LAMP_BULB = 0.4;

// Tells how much each vertex of a piece shines at night: lamps always, two windows out of three.
function lamplighter(name, { elements }) {
  if (name === 'lamp') return ({ r }) => (r > LAMP_BULB ? 1 : 0);
  let chance = Math.abs(elements[12] * 12.9898 + elements[14] * 78.233) % 1;
  let inside = false;
  return (tone) => {
    const glass = !name.startsWith('car') && isGlass(tone);
    if (glass && !inside) chance = (chance * 7.13 + 0.37) % 1;
    inside = glass;
    return glass && chance < 0.66 ? 0.45 + chance * 0.8 : 0;
  };
}

const UP = new THREE.Vector3(0, 1, 0);

export function placed({ x, y, z }, turn = 0, scale = 1) {
  const size = typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : scale;
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, turn), size);
}
