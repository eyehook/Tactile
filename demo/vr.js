import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { XRRenderer } from '../versions/current/index.js';
import { createLocomotion } from './locomotion.js';

export function prepareVR(model) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#10191d');
  const camera = new THREE.PerspectiveCamera(65, 1, .03, 30);
  const rig = new THREE.Group();
  rig.add(camera);
  scene.add(rig);
  const moveRig = createLocomotion(THREE, rig);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local');
  renderer.xr.setFramebufferScaleFactor(.9);
  renderer.xr.setFoveation(0);
  document.querySelector('#scene').append(renderer.domElement);
  const panel = new XRRenderer(model, THREE, { id: 'panel', unit: .00135 });
  panel.object.position.set(0, -.03, -1.12);
  const standalone = new XRRenderer(model, THREE, { id: 'spatial', unit: .00135 });
  standalone.object.position.set(.63, -.24, -1.05);
  standalone.object.rotation.y = -.25;
  scene.add(panel.object, standalone.object);
  const interfaces = [panel, standalone];
  const markerGeometry = new THREE.SphereGeometry(.007, 8, 6);
  const markerColor = new THREE.MeshBasicMaterial({ color: '#70e0bd' });
  const beamColor = new THREE.LineBasicMaterial({ color: '#e0f5f2' });
  const origin = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const controllers = [0, 1].map(id => {
    const controller = renderer.xr.getController(id);
    const positions = new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, -2], 3);
    const beam = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', positions), beamColor);
    beam.frustumCulled = false;
    controller.add(beam);
    const marker = new THREE.Mesh(markerGeometry, markerColor);
    marker.visible = false;
    rig.add(controller);
    scene.add(marker);
    const pointer = { id, controller, positions, marker, pressed: false, connected: false };
    controller.addEventListener('connected', () => { pointer.connected = true; });
    controller.addEventListener('selectstart', () => { pointer.pressed = true; });
    controller.addEventListener('selectend', () => { pointer.pressed = false; });
    controller.addEventListener('disconnected', () => {
      pointer.connected = pointer.pressed = marker.visible = false;
      for (const ui of interfaces) ui.removePointer(id);
    });
    return pointer;
  });
  let previous;
  function frame(time, xrFrame) {
    const delta = previous == null ? 0 : Math.min(.1, (time - previous) / 1000);
    previous = time;
    moveRig(delta, xrFrame, renderer.xr.getReferenceSpace());
    for (const ui of interfaces) ui.tick(delta);
    for (const { id, controller, positions, marker, pressed, connected } of controllers) {
      if (!connected) continue;
      controller.getWorldPosition(origin);
      direction.set(0, 0, -1).transformDirection(controller.matrixWorld);
      let nearest;
      for (const ui of interfaces) {
        const { intersection } = ui.updatePointer(id, origin, direction, pressed);
        if (intersection && (!nearest || intersection.distance < nearest.distance)) nearest = intersection;
      }
      marker.visible = Boolean(nearest);
      if (nearest) marker.position.copy(nearest.point);
      positions.setZ(1, -(nearest?.distance ?? 2));
      positions.needsUpdate = true;
    }
    renderer.render(scene, camera);
  }
  return async onEnd => {
    const session = await navigator.xr.requestSession('immersive-vr');
    session.addEventListener('end', () => {
      renderer.setAnimationLoop(null);
      previous = undefined;
      rig.position.set(0, 0, 0);
      rig.quaternion.identity();
      for (const pointer of controllers) {
        pointer.connected = pointer.pressed = pointer.marker.visible = false;
        for (const ui of interfaces) ui.removePointer(pointer.id);
      }
      onEnd();
    }, { once: true });
    try {
      await renderer.xr.setSession(session);
      renderer.setAnimationLoop(frame);
    } catch (error) {
      await session.end();
      throw error;
    }
  };
}
