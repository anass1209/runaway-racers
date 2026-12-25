// One course with its road, scenery and light. `remove` frees everything the graphics card holds for it.
import * as THREE from 'three';
import { buildAlps } from './alps.js';
import { buildBay } from './bay.js';
import { Batch, light, sharedMaterials } from './models.js';
import { MOODS } from './moods.js';
import { buildRoad } from './road.js';
import { buildTrack } from './track.js';

const SCENERY = { bay: buildBay, alps: buildAlps };

export function buildWorld(stage, course, pieces) {
  const track = buildTrack(course);
  const mood = MOODS[course.mood];
  const group = new THREE.Group();
  const batch = new Batch(pieces);
  buildRoad(group, track, batch);
  const animate = SCENERY[course.world](group, track, { pieces, batch, mood });
  const hideHaze = batch.build(group);
  light.windows.value = mood.windows;
  light.self.value = mood.selfLight;
  stage.setMood(mood);
  stage.scene.add(group);
  return {
    course, track, pieces,
    update(clock) {
      animate(clock);
      hideHaze(stage.camera);
    },
    remove() {
      stage.scene.remove(group);
      group.traverse(free);
    },
  };
}

// The Blender pieces come back to the graphics card by themselves if another world needs them.
function free(node) {
  node.geometry?.dispose();
  if (node.isInstancedMesh) node.dispose();
  if (!node.material || sharedMaterials.includes(node.material)) return;
  node.material.map?.dispose();
  node.material.dispose();
}
