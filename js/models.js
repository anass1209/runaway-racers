// Loads the Blender models. Colours and soft shadows are painted on the vertices, so one material fits all.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';

export const painted = new THREE.MeshLambertMaterial({ vertexColors: true });

// Same paint for melted city cells, whose colours are stored as square roots.
const melted = new THREE.MeshLambertMaterial({ vertexColors: true });
melted.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb *= vColor.rgb * vColor.rgb;');
};

export async function loadModels(onProgress) {
  const loader = new GLTFLoader();
  const loaded = { city: 0, racers: 0 };
  const load = (name) => loader.loadAsync(`models/${name}.glb`, ({ loaded: bytes, total }) => {
    loaded[name] = total ? bytes / total : 0;
    onProgress((loaded.city + loaded.racers) / 2);
  });
  const [city, racers] = await Promise.all([load('city'), load('racers')]);
  const pieces = new Map();
  city.scene.traverse((node) => { if (node.isMesh) pieces.set(node.name, node.geometry); });
  racers.scene.traverse((node) => { if (node.isMesh) Object.assign(node, { material: painted, castShadow: true, receiveShadow: true }); });
  return { pieces, racers: racers.scene };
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
    this.cells.get(key).push({ geometry: this.pieces.get(name), matrix, color });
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
  const target = { position: new Float32Array(count * 3), normal: new Int8Array(count * 3), color: new Uint8Array(count * 3), index: new Uint32Array(corners) };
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
  shape.setAttribute('color', new THREE.BufferAttribute(target.color, 3, true));
  shape.setIndex(new THREE.BufferAttribute(target.index, 1));
  shape.computeBoundingSphere();
  return shape;
}

const spot = new THREE.Vector3();
const facing = new THREE.Vector3();
const straighten = new THREE.Matrix3();
const paint = new THREE.Color();

function copyVertices({ geometry, matrix, color }, target, start) {
  const { position, normal, color: tone } = geometry.attributes;
  straighten.getNormalMatrix(matrix);
  for (let i = 0; i < position.count; i++) {
    const at = (start + i) * 3;
    spot.fromBufferAttribute(position, i).applyMatrix4(matrix).toArray(target.position, at);
    facing.fromBufferAttribute(normal, i).applyMatrix3(straighten).normalize();
    paint.setRGB(tone.getX(i), tone.getY(i), tone.getZ(i));
    if (color) paint.multiply(color);
    [facing.x, facing.y, facing.z].forEach((value, axis) => { target.normal[at + axis] = Math.round(value * 127); });
    // Square roots keep dark tones smooth in 8 bits; the material squares them back.
    [paint.r, paint.g, paint.b].forEach((value, axis) => { target.color[at + axis] = Math.round(Math.sqrt(value) * 255); });
  }
}

const UP = new THREE.Vector3(0, 1, 0);

export function placed({ x, y, z }, turn = 0, scale = 1) {
  const size = typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : scale;
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, turn), size);
}
