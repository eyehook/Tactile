import test from 'node:test';
import assert from 'node:assert/strict';
import { UIModel, Pointer, atFraction } from '../src/core.js';
import { arrange, measure } from '../src/layout.js';
import { theme } from '../src/core.js';

const modelFor = spec => new UIModel({ type: 'stack', id: 'root', children: [{ id: 'test', ...spec }] });

test('numeric ranges validate and clamp both continuous and stepped values', () => {
  for (const properties of [{ min: 1, max: 1 }, { min: 2, max: 1 }, { min: NaN }, { step: 0 }, { step: Infinity }]) {
    assert.throws(() => modelFor({ type: 'slider', ...properties }), RangeError);
  }
  const continuous = modelFor({ type: 'slider', min: -1, max: 1 });
  continuous.setValue('test', .314159);
  assert.equal(continuous.get('test').value, .314159);
  continuous.setValue('test', -10);
  assert.equal(continuous.get('test').value, -1);
  continuous.setValue('test', 10);
  assert.equal(continuous.get('test').value, 1);
  assert.throws(() => continuous.setValue('test', Infinity), RangeError);
  assert.throws(() => continuous.update('test', { max: -2 }), RangeError);
  assert.equal(continuous.get('test').max, 1);
  const stepped = modelFor({ type: 'slider', min: .6, max: 1.22, step: .05 });
  for (const [input, expected] of [[.69999999999999, .7], [.625, .65], [.873, .85], [1.215, 1.22], [10, 1.22]]) {
    stepped.setValue('test', input);
    assert.equal(stepped.get('test').value, expected);
  }
});

test('discrete numeric and string values snap by their order', () => {
  for (const values of [[120, 72, 90], ['Low', 'Medium', 'High']]) {
    const model = modelFor({ type: 'slider', values });
    assert.equal(atFraction(model.get('test'), .35), values[1]);
    assert.equal(atFraction(model.get('test'), 2), values[2]);
    assert.throws(() => model.setValue('test', 'Unknown'), RangeError);
  }
  assert.throws(() => modelFor({ type: 'slider', values: [0, 0] }), RangeError);
});

test('silent changes reach observers, while unchanged effective values send no events', () => {
  const callbacks = [];
  const model = modelFor({ type: 'slider', min: 0, max: 10, step: 1, onChange: v => callbacks.push(v) });
  const first = [];
  const second = [];
  const off = model.subscribe(node => first.push(node.value));
  model.subscribe(node => second.push(node.value));
  model.setValue('test', 1.1, { silent: true });
  model.setValue('test', 1.3);
  model.setValue('test', 2);
  off();
  model.setValue('test', 3);
  assert.deepEqual(first, [1, 2]);
  assert.deepEqual(second, [1, 2, 3]);
  assert.deepEqual(callbacks, [2, 3]);
});

test('momentary actions require an uninterrupted press starting on the control', () => {
  let activations = 0;
  const model = modelFor({ type: 'button', onActivate: () => activations++ });
  const hit = { node: model.get('test') };
  const pointer = new Pointer(model);
  const sequence = [
    [hit, true], [hit, false], [hit, false],
    [hit, true], [null, true], [hit, true], [hit, false],
    [null, true], [hit, true], [hit, false]
  ];
  for (const [target, down] of sequence) pointer.update(target, down);
  assert.equal(activations, 1);
});

test('radio and checkbox releases change only the effective selection', () => {
  const changes = [];
  const radio = modelFor({ type: 'radio', options: [{ value: 1 }, { value: 'Two' }], onChange: v => changes.push(v) });
  const checkbox = modelFor({ type: 'checkbox', onChange: v => changes.push(v) });
  for (const [model, option] of [[radio, 'Two'], [radio, 'Two'], [checkbox]]) {
    const hit = { node: model.get('test'), option };
    const pointer = new Pointer(model);
    pointer.update(hit, true);
    pointer.update(hit, false);
  }
  assert.deepEqual(changes, ['Two', true]);
});

test('a slider captures a single owner and releases outside with one commit', () => {
  const changes = [];
  const commits = [];
  const model = modelFor({ type: 'slider', onChange: v => changes.push(v), onCommit: v => commits.push(v) });
  const hit = { node: model.get('test') };
  const pointer = new Pointer(model);
  const other = new Pointer(model);
  pointer.update(hit, true, () => .4);
  other.update(hit, true, () => .6);
  assert.equal(other.active, undefined);
  pointer.update(null, true, () => 2);
  assert.equal(pointer.active, hit);
  pointer.update(null, false, () => 2);
  assert.equal(pointer.active, null);
  assert.deepEqual(changes, [.4, 1]);
  assert.deepEqual(commits, [1]);
});

test('hiding or disabling an ancestor cancels ownership until another press', () => {
  let commits = 0;
  const model = modelFor({ type: 'slider', onCommit: () => commits++ });
  const hit = { node: model.get('test') };
  const pointer = new Pointer(model);
  for (const property of ['enabled', 'visible']) {
    pointer.update(hit, true, () => .3);
    model.update('root', { [property]: false });
    assert.equal(pointer.active, null);
    model.update('root', { [property]: true });
    pointer.update(hit, true, () => .9);
    pointer.update(hit, false, () => .9);
    assert.equal(hit.node.value, .3);
  }
  assert.equal(commits, 0);
});

test('nested layout measures visible children and distributes free space', () => {
  const model = new UIModel({ type: 'panel', id: 'panel', width: 100, height: 90, padding: 5, alignX: 'stretch', children: [
    { type: 'stack', id: 'row', direction: 'horizontal', gap: 4, padding: 0, children: [
      { type: 'button', id: 'left', width: 30, height: 20 },
      { type: 'spacer', id: 'space', flexible: true },
      { type: 'button', id: 'right', width: 20, height: 20 }
    ] }
  ] });
  const positions = new Map();
  arrange(measure(model.root, () => theme), (node, rect) => positions.set(node.id, rect));
  assert.equal(positions.get('row').width, 90);
  assert.equal(positions.get('space').width, 32);
  assert.equal(positions.get('right').x, 75);
  model.update('right', { visible: false });
  const result = measure(model.root, () => theme);
  assert.equal(result.children[0].children.length, 2);
});
