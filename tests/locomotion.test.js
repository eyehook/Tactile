import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createLocomotion } from '../demo/locomotion.js';

test('VR locomotion moves at 5 m/s and turns at 90 degrees/s around the headset', () => {
  const rig = new THREE.Group();
  const move = createLocomotion(THREE, rig);
  const leftAxes = [0, 0, .1, -.1];
  const rightAxes = [0, 0, 0, 0];
  const referenceSpace = {};
  const head = {
    position: new THREE.Vector3(.3, 1.6, .2),
    orientation: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2)
  };
  const frame = {
    session: { inputSources: [
      { handedness: 'right', gamepad: { mapping: 'xr-standard', axes: rightAxes } },
      { handedness: 'left', gamepad: { mapping: 'xr-standard', axes: leftAxes } }
    ] },
    getViewerPose(space) {
      assert.equal(space, referenceSpace);
      return { transform: head };
    }
  };
  move(.1, frame, referenceSpace);
  assert.equal(rig.position.length(), 0);

  leftAxes[2] = 0;
  leftAxes[3] = -1;
  for (let i = 0; i < 10; i++) move(.1, frame, referenceSpace);
  assert.ok(rig.position.distanceTo(new THREE.Vector3(-5, 0, 0)) < 1e-9);

  leftAxes[3] = 0;
  rightAxes[2] = 1;
  const pivot = rig.localToWorld(head.position.clone());
  for (let i = 0; i < 10; i++) move(.1, frame, referenceSpace);
  assert.ok(Math.abs(rig.rotation.y + Math.PI / 2) < 1e-9);
  assert.ok(pivot.distanceTo(rig.localToWorld(head.position.clone())) < 1e-9);
});
