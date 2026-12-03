import { HTMLRenderer, UIModel } from '../versions/current/index.js';

const log = document.querySelector('#log');
let events = 0;
function record(message) {
  const row = document.createElement('li');
  row.textContent = message;
  log.prepend(row);
  if (log.children.length > 12) log.lastElementChild.remove();
  model.update('status', { label: (++events) + '  ' + message, color: '#a3e8d4' });
}
const button = (id, label, onActivate, properties) => ({ type: 'button', id, label, onActivate, ...properties });
const slider = (id, label, properties) => ({
  type: 'slider', id, label, ...properties,
  onChange: value => record(label + ' · ' + (properties.format?.(value) ?? value)),
  onCommit: value => record(label + ' committed · ' + (properties.format?.(value) ?? value))
});
const initial = { volume: 60, height: .9, rate: 90, quality: 'High', guides: true, mode: 'Near' };
const model = new UIModel({ type: 'stack', id: 'demo', children: [
  { type: 'panel', id: 'panel', label: 'Control surface', width: 640, alignX: 'stretch', children: [
    { type: 'label', id: 'status', label: 'Ready', width: 540, height: 28, fontSize: 16 },
    { type: 'stack', id: 'sliders', direction: 'horizontal', alignY: 'start', padding: 0, gap: 12, children: [
      { type: 'stack', id: 'ranges', padding: 0, expand: true, alignX: 'stretch', children: [
        slider('volume', 'Volume', { min: 0, max: 100, value: initial.volume, format: value => value.toFixed(0) + '%' }),
        slider('height', 'Table height', { min: .6, max: 1.2, step: .05, value: initial.height, format: value => value.toFixed(2) + ' m' })
      ] },
      { type: 'stack', id: 'choices', padding: 0, expand: true, alignX: 'stretch', children: [
        slider('rate', 'Frame rate', { values: [72, 90, 120], value: initial.rate, format: value => value + ' Hz' }),
        slider('quality', 'Graphics quality', { values: ['Low', 'Medium', 'High', 'Ultra'], value: initial.quality })
      ] }
    ] },
    { type: 'separator', id: 'divider' },
    { type: 'checkbox', id: 'guides', label: 'Show guides', value: initial.guides, onChange: value => record('Guides ' + (value ? 'on' : 'off')) },
    { type: 'radio', id: 'mode', label: 'Viewing mode', direction: 'horizontal', value: initial.mode,
      options: [{ value: 'Near' }, { value: 'Mid' }, { value: 'Far' }], onChange: value => record('Viewing mode · ' + value) },
    { type: 'spacer', id: 'space', size: 4 },
    { type: 'stack', id: 'actions', direction: 'horizontal', padding: 0, children: [
      button('ping', 'Ping', () => record('Ping activated'), { width: 130, expand: true }),
      button('preset', 'Apply preset', () => {
        model.setValue('volume', 25, { silent: true });
        model.setValue('quality', 'Ultra', { silent: true });
        record('Preset applied');
      }, { width: 145, expand: true }),
      button('visibility', 'Toggle locked control', () => {
        const visible = !model.get('locked').visible;
        model.update('locked', { visible });
        record(visible ? 'Locked control restored' : 'Locked control hidden');
      }, { width: 180, expand: true })
    ] },
    button('locked', 'Locked control', () => record('Unexpected activation'), { enabled: false, width: 200 }),
    button('reset', 'Reset demo', () => {
      for (const [id, value] of Object.entries(initial)) model.setValue(id, value, { silent: true });
      model.update('locked', { visible: true });
      log.replaceChildren();
      events = 0;
      record('Demo reset');
    }, { width: 170 })
  ] },
  button('spatial', 'Standalone ping', () => record('Standalone ping activated'), { width: 205, height: 56 })
] });

new HTMLRenderer(model, document.querySelector('#controls'), { id: 'panel' });

const enter = document.querySelector('#enter');
const status = document.querySelector('#xr-status');
try {
  if (await navigator.xr?.isSessionSupported('immersive-vr')) {
    const { prepareVR } = await import('./vr.js');
    const start = prepareVR(model);
    enter.disabled = false;
    status.textContent = 'Ready for immersive VR';
    enter.addEventListener('click', async () => {
      enter.disabled = true;
      try {
        await start(() => { enter.disabled = false; status.textContent = 'Ready for immersive VR'; });
        status.textContent = 'Immersive session active';
      } catch (error) {
        enter.disabled = false;
        status.textContent = error.message;
      }
    });
  } else status.textContent = 'Immersive VR is unavailable in this browser';
} catch (error) {
  status.textContent = error.message;
}
