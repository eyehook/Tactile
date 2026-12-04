import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { UIModel, XRRenderer } from '../src/index.js';

const createCanvas = () => ({ getContext: () => ({ scale() {}, fillText() {} }) });
const ray = (renderer, hit, localX = 0) => {
  renderer.object.updateWorldMatrix(true, true);
  const contact = hit.view.group.localToWorld(new THREE.Vector3(localX, 0, hit.mesh.position.z));
  const origin = hit.view.group.localToWorld(new THREE.Vector3(localX, 0, hit.mesh.position.z + 400));
  return [origin, contact.sub(origin).normalize()];
};

test('XR transformed button hit plane stays still while the physical face depresses', () => {
  let activations = 0;
  const model = new UIModel({ id: 'button', type: 'button', label: 'Ping', onActivate: () => activations++ });
  const xr = new XRRenderer(model, THREE, { createCanvas });
  xr.object.position.set(1, 2, -3);
  xr.object.rotation.set(.2, .4, .1);
  xr.object.scale.set(1.4, .9, 2);
  const [button] = xr.views.get(model.root).buttons;
  for (const mesh of [button.base, button.face]) {
    assert.equal(mesh.geometry.parameters.options.bevelEnabled, false);
    assert.ok(mesh.geometry.parameters.shapes.curves.some(curve => curve.isQuadraticBezierCurve));
    mesh.geometry.computeBoundingBox();
  }
  assert.equal(button.base.geometry.boundingBox.max.x - button.face.geometry.boundingBox.max.x, 3);
  assert.equal(button.label.mesh.position.z, button.hit.view.style.depth + 1);
  const aim = ray(xr, button.hit);
  const before = xr.updatePointer('left', ...aim, false).intersection.point.clone();
  const highlight = button.face.material;
  assert.ok(highlight.color.equals(new THREE.Color(button.hit.view.style.hover)));
  xr.updatePointer('left', ...aim, true);
  assert.equal(button.face.material, highlight);
  xr.tick(.1);
  assert.equal(button.moving.position.z, -5);
  assert.ok(before.distanceTo(xr.updatePointer('left', ...aim, true).intersection.point) < 1e-10);
  xr.updatePointer('right', ...aim, true);
  xr.updatePointer('right', ...aim, false);
  assert.equal(activations, 0);
  xr.updatePointer('left', ...aim, false);
  assert.equal(activations, 1);
  xr.updatePointer('left', ...aim, true);
  xr.removePointer('left');
  xr.updatePointer('left', ...aim, false);
  assert.equal(activations, 1);
  xr.dispose();
});

test('XR keeps nested controls on one plane and resolves the nearest eligible hit', () => {
  const model = new UIModel({ id: 'root', type: 'stack', padding: 0, gap: -44, children: [
    { id: 'back', type: 'button', label: 'Back' },
    { id: 'front', type: 'stack', padding: 0, children: [
      { id: 'top', type: 'button', label: 'Top', theme: { depth: 10 } }
    ] }
  ] });
  const xr = new XRRenderer(model, THREE, { createCanvas });
  const hit = xr.views.get(model.get('back')).buttons[0].hit;
  const nested = xr.views.get(model.get('top'));
  assert.equal(nested.group.position.z, hit.view.group.position.z);
  const aim = ray(xr, hit);
  assert.equal(xr.updatePointer(0, ...aim, false).intersection.object.userData.tactile.node.id, 'top');
  model.update('front', { enabled: false });
  assert.equal(xr.updatePointer(0, ...aim, false).intersection.object.userData.tactile.node.id, 'back');
  xr.dispose();
});

test('XR continues captured sliders beyond the plane bounds and shares state with another renderer', () => {
  const commits = [];
  const model = new UIModel({ id: 'root', type: 'panel', children: [
    { id: 'test', type: 'slider', label: 'Level', step: .1, onCommit: value => commits.push(value) },
    { id: 'status', type: 'label', label: 'Adjust' }
  ] });
  const xr = new XRRenderer(model, THREE, { createCanvas });
  const other = new XRRenderer(model, THREE, { createCanvas });
  const node = model.get('test');
  const slider = xr.views.get(node).slider;
  const { group, style } = slider.hit.view;
  for (const { mesh } of slider.hit.view.labels) {
    assert.equal(mesh.position.z - slider.background.position.z, 1);
  }
  const idleScale = slider.handle.scale.toArray();
  const pressedScale = idleScale.map((size, index) => index < 2 ? size * 1.2 : size);
  const idleColor = new THREE.Color(style.accent);
  assert.ok(slider.handle.material.color.equals(idleColor));
  xr.updatePointer(0, ...ray(xr, slider.hit), false);
  assert.ok(slider.handle.material.color.r > idleColor.r);
  assert.deepEqual(slider.handle.scale.toArray(), idleScale);
  xr.updatePointer(0, ...ray(xr, slider.hit), true);
  assert.deepEqual(slider.handle.scale.toArray(), pressedScale);
  assert.deepEqual(group.scale.toArray(), [1, 1, 1]);
  assert.equal(node.value, .5);
  assert.equal(xr.views.get(node).slider, slider);
  assert.equal(other.views.get(node).slider.handle.position.x, 0);
  model.update('status', { label: 'Layout changes during a drag' });
  xr.tick();
  const rebuilt = xr.views.get(node).slider;
  assert.notEqual(rebuilt, slider);
  assert.deepEqual(rebuilt.handle.scale.toArray(), pressedScale);
  assert.equal(xr.updatePointer(0, ...ray(xr, rebuilt.hit, 600), true).interacting, true);
  assert.equal(node.value, 1);
  assert.equal(other.views.get(node).slider.handle.position.x, other.views.get(node).slider.track / 2);
  xr.updatePointer(0, ...ray(xr, rebuilt.hit, 600), false);
  assert.deepEqual(rebuilt.handle.scale.toArray(), idleScale);
  assert.ok(rebuilt.handle.material.color.equals(idleColor));
  assert.deepEqual(commits, [1]);
  xr.updatePointer(0, ...ray(xr, rebuilt.hit), true);
  model.update('root', { visible: false });
  assert.equal(xr.updatePointer(0, ...ray(xr, rebuilt.hit), false).interacting, false);
  assert.deepEqual(commits, [1]);
  xr.dispose();
  other.dispose();
});

test('XR disposal releases geometries, materials, textures, scene attachment and model subscription', () => {
  const model = new UIModel({ id: 'label', type: 'label', label: 'Text' });
  const xr = new XRRenderer(model, THREE, { createCanvas });
  new THREE.Group().add(xr.object);
  const resources = [xr.box, xr.plane, xr.hidden, ...[...xr.textures.values()].map(entry => entry.texture)];
  let disposed = 0;
  for (const resource of resources) resource.addEventListener('dispose', () => disposed++);
  xr.dispose();
  assert.equal(disposed, resources.length);
  assert.equal(xr.object.parent, null);
  model.update('label', { label: 'After disposal' });
  assert.equal(xr.dirty, false);
});

test('XR slider background is rounded, padded, optional and disposed when removed', () => {
  const model = new UIModel({ id: 'level', type: 'slider', label: 'Level', width: 240, height: 56 });
  const xr = new XRRenderer(model, THREE, { createCanvas });
  const { slider, labels } = xr.views.get(model.root);
  const geometry = slider.background.geometry;
  assert.ok(geometry.parameters.shapes.curves.some(curve => curve.isQuadraticBezierCurve));
  assert.equal(28 - labels[0].mesh.position.y - labels[0].height / 2, 8);
  const thumb = slider.handle.geometry;
  thumb.computeBoundingBox();
  assert.ok(thumb.parameters.shapes.curves.some(curve => curve.isQuadraticBezierCurve));
  assert.equal(thumb.boundingBox.max.x - thumb.boundingBox.min.x, 18);
  assert.equal(28 + slider.handle.position.y + thumb.boundingBox.min.y, 8);
  assert.equal(120 - labels[0].width / 2 + 2, 8);
  assert.equal(labels[1].width, labels[0].width);
  let disposed = false;
  geometry.addEventListener('dispose', () => { disposed = true; });
  model.update('level', { background: false });
  xr.tick();
  assert.equal(xr.views.get(model.root).slider.background, null);
  assert.equal(disposed, true);
  xr.dispose();
});
