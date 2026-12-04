import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const chrome = process.env.CHROME_PATH ?? (process.platform === 'darwin'
  ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  : 'google-chrome');
const profile = await mkdtemp(join(tmpdir(), 'tactile-chrome-'));
const page = new URL('../index.html', import.meta.url);
const proc = spawn(chrome, ['--headless', '--window-size=1000,950', '--disable-background-networking', '--no-first-run', '--allow-file-access-from-files', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], { stdio:'ignore' });
let socket;
let spawnError;
proc.on('error', error => { spawnError = error; });
try {
  let port;
  for (let attempt = 0; !port && attempt < 100; attempt++) {
    if (spawnError) throw spawnError;
    try { port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; }
    catch { await new Promise(resolve => setTimeout(resolve, 100)); }
  }
  if (!port) throw new Error('Chrome did not expose a DevTools port');
  const [tab] = await (await fetch('http://127.0.0.1:' + port + '/json')).json();
  socket = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  let sequence = 0;
  const waiting = new Map();
  socket.addEventListener('message', message => {
    const {id, result, error} = JSON.parse(message.data);
    if (waiting.has(id)) {
      const { resolve, reject } = waiting.get(id);
      waiting.delete(id);
      if (error) reject(new Error(error.message));
      else resolve(result);
    }
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++sequence;
    waiting.set(id, {resolve, reject});
    socket.send(JSON.stringify({id, method, params}));
  });
  const run = async expression => {
    const result = await send('Runtime.evaluate', { expression, returnByValue:true, awaitPromise:true });
    if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
    return result.result.value;
  };
  await send('Emulation.setDeviceMetricsOverride', { width:960, height:900, deviceScaleFactor:1, mobile:false });
  await send('Page.navigate', {url:page.href});
  for (let i = 0; i < 80 && !await run("!!document.querySelector('#controls > div')"); i++) await new Promise(r => setTimeout(r, 100));
  const { version } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(await run("document.querySelector('#tactile-version').innerText"), `Version ${version}`);
  await run(`
    window.root = document.querySelector('#controls > div').shadowRoot;
    window.button = name => [...root.querySelectorAll('button')].find(el => el.textContent === name);
    window.box = el => { const r = el.getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]; };
    window.logs = () => [...document.querySelectorAll('#log li')].map(el => el.textContent);
    window.fullWidth = selector => {
      const control = root.querySelector(selector);
      const width = element => element.getBoundingClientRect().width;
      return Math.abs(width(control) - width(control.parentElement.parentElement)) < 1;
    };
  `);
  assert.equal(await run(`(() => {
    const checkbox = root.querySelector('[role=checkbox]');
    const label = checkbox.querySelector('.checkbox-label');
    const box = checkbox.querySelector('.checkbox-box');
    return label.textContent === 'Show guides' &&
      box.getBoundingClientRect().left > label.getBoundingClientRect().right;
  })()`), true);
  assert.equal(await run("fullWidth('[role=checkbox]') && fullWidth('[role=radiogroup]')"), true);
  const mouse = (type, [x,y]) => send('Input.dispatchMouseEvent', {type, x, y, button:type === 'mouseMoved' ? 'none' : 'left', buttons:type === 'mouseReleased' ? 0 : 1, clickCount:1});
  const ping = await run("box(button('Ping'))");
  const away = [680, ping[1]];
  for (const [type, at] of [['mouseMoved',ping],['mousePressed',ping], ['mouseReleased',ping],
    ['mousePressed',ping],['mouseMoved',away],['mouseMoved',ping],['mouseReleased',ping],
    ['mousePressed',away],['mouseMoved',ping],['mouseReleased',ping]]) await mouse(type, at);
  assert.deepEqual(await run('logs()'), ['Ping activated']);
  const slider = await run("box(root.querySelector('input'))");
  await mouse('mouseMoved', slider);
  await mouse('mousePressed', slider);
  await mouse('mouseMoved', [680,slider[1]]);
  await mouse('mouseReleased', [680,slider[1]]);
  assert.equal(await run("logs().filter(s => s.includes('committed')).join()"), 'Volume committed · 100%');
  await run("button('Apply preset').click()");
  assert.equal(await run("root.querySelector('output').textContent"), '25%');
  await run("button('Toggle locked control').click()");
  assert.equal(await run("button('Locked control').getClientRects().length"), 0);
  await run("button('Toggle locked control').click()");
  assert.equal(await run("button('Locked control').disabled"), true);
  await run("root.querySelector('[role=radio][tabindex=\"0\"]').focus()");
  await send('Input.dispatchKeyEvent', {type:'rawKeyDown', key:'ArrowRight', code:'ArrowRight', windowsVirtualKeyCode:39});
  await send('Input.dispatchKeyEvent', {type:'keyUp', key:'ArrowRight', code:'ArrowRight', windowsVirtualKeyCode:39});
  assert.equal(await run(`(() => {
    const checked = root.querySelector('[role=radio][aria-checked=true]');
    const selected = checked.querySelector('.radio-mark');
    const unselected = root.querySelector('[role=radio][aria-checked=false] .radio-mark');
    return checked.textContent.trim() === 'Mid' &&
      getComputedStyle(selected).borderRadius === '50%' &&
      getComputedStyle(selected).color === getComputedStyle(unselected).color &&
      getComputedStyle(selected, '::after').content !== 'none' &&
      getComputedStyle(unselected, '::after').content === 'none';
  })()`), true);
  await send('Emulation.setDeviceMetricsOverride', {width:360, height:800, deviceScaleFactor:1, mobile:true});
  assert.equal(await run('document.documentElement.scrollWidth'), 360);
  assert.equal(await run("fullWidth('[role=checkbox]') && fullWidth('[role=radiogroup]')"), true);
  await send('Emulation.setTouchEmulationEnabled', {enabled:true});
  const touchPing = await run("box(button('Ping'))");
  await send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[{x:touchPing[0],y:touchPing[1]}]});
  await send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]});
  assert.equal(await run("logs().filter(s => s === 'Ping activated').length"), 2);
  await run("button('Reset demo').click()");
  assert.deepEqual(await run('logs()'),['Demo reset']);
  assert.equal(await run("root.querySelector('output').textContent"),'60%');
  assert.deepEqual(await run(`(async () => {
    const THREE = await import('./node_modules/three/build/three.module.js');
    const { UIModel, HTMLRenderer, XRRenderer } = await import('./versions/current/index.js');
    const model = new UIModel({ id: 'toggle', type: 'checkbox', label: 'Shared' });
    const target = document.body.appendChild(document.createElement('section'));
    const html = new HTMLRenderer(model, target);
    const xr = new XRRenderer(model, THREE);
    const [button] = xr.views.get(model.root).buttons;
    const control = html.shadow.querySelector('button');
    const caption = control.querySelector('.checkbox-label');
    const box = control.querySelector('.checkbox-box');
    const layout = getComputedStyle(control).textAlign === 'left' &&
      caption.getBoundingClientRect().right < box.getBoundingClientRect().left &&
      getComputedStyle(box).borderRadius === '0px' &&
      button.label.align === 'left' &&
      button.label.mesh.position.z === button.outline.position.z &&
      button.checkmark.mesh.position.z === button.outline.position.z &&
      Math.abs(button.label.mesh.position.x - button.label.width / 2 + button.hit.mesh.scale.x / 2 - 12) < 1e-8 &&
      Math.abs(button.hit.mesh.scale.x / 2 - button.outline.position.x - button.outline.scale.x / 2 - 12) < 1e-8;
    const textColor = text => text.material.map.image.getContext('2d').fillStyle;
    const matchingOutline = () => getComputedStyle(box).borderTopColor === getComputedStyle(caption).color &&
      getComputedStyle(box).color === getComputedStyle(caption).color &&
      button.outline.material.color.equals(new THREE.Color(textColor(button.label))) &&
      button.outline.geometry.getAttribute('color')?.array.every(channel => channel === 1);
    const initiallyEmpty = box.textContent === '' && !button.checkmark.mesh.visible && matchingOutline();
    control.click();
    const selected = control.getAttribute('aria-checked') === 'true' &&
      box.textContent === '✓' && button.checkmark.mesh.visible && matchingOutline() &&
      textColor(button.checkmark) === textColor(button.label);
    const origin = new THREE.Vector3(0, 0, 1);
    const forward = new THREE.Vector3(0, 0, -1);
    xr.updatePointer('controller', origin, forward, true);
    xr.updatePointer('controller', origin, forward, false);
    const unchecked = control.getAttribute('aria-checked') === 'false' &&
      box.textContent === '' && !button.checkmark.mesh.visible;
    const quality = new UIModel({ id: 'quality', type: 'slider', label: 'Graphics quality', values: ['Low', 'High'] });
    const qualityXR = new XRRenderer(quality, THREE);
    const qualityLabel = qualityXR.views.get(quality.root).labels[0];
    const canvas = qualityLabel.material.map.image;
    const ctx = canvas.getContext('2d');
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const firstInk = pixels.findIndex((channel, index) => index % 4 === 3 && channel > 0);
    const lastInk = pixels.findLastIndex((channel, index) => index % 4 === 3 && channel > 0);
    const rowBytes = canvas.width * 4;
    const labelRaster = qualityLabel.material.alphaTest === 0 &&
      /^(700|bold) /.test(ctx.font) &&
      canvas.width === Math.ceil(qualityLabel.width * 4) &&
      firstInk >= rowBytes && lastInk < pixels.length - rowBytes;
    qualityXR.dispose();
    const radio = new UIModel({ id: 'mode', type: 'radio', options: [{ value: 'Near' }, { value: 'Far' }] });
    const radioXR = new XRRenderer(radio, THREE);
    const [near, far] = radioXR.views.get(radio.root).buttons;
    const labelLeft = near.label.mesh.position.x - near.label.width / 2 + 2;
    const ringRight = near.ring.position.x + near.ring.scale.x / 2;
    const idleSurface = new THREE.Color(near.hit.view.style.surface);
    const nearSelected = near.ring.visible && near.dot.visible && far.ring.visible && !far.dot.visible &&
      near.face.material.color.equals(idleSurface) && far.face.material.color.equals(idleSurface) &&
      Math.abs(labelLeft - ringRight - 6) < 1e-8 &&
      Math.abs(near.hit.mesh.scale.x / 2 + near.ring.position.x - near.ring.scale.x / 2 - 12) < 1e-8 &&
      Math.abs(near.hit.mesh.scale.x / 2 - near.label.mesh.position.x - near.label.width / 2 - 12) < 1e-8 &&
      [near, far].every(({ ring, dot, label }) =>
        ring.position.z === label.mesh.position.z && dot.position.z === label.mesh.position.z) &&
      near.label.mesh.position.z === button.outline.position.z;
    radio.setValue('mode', 'Far');
    const farSelected = near.ring.visible && !near.dot.visible && far.ring.visible && far.dot.visible &&
      near.face.material.color.equals(idleSurface) && far.face.material.color.equals(idleSurface);
    radioXR.dispose();
    html.dispose();
    xr.dispose();
    return [layout, initiallyEmpty, selected, unchecked, labelRaster, nearSelected, farSelected, target.childElementCount];
  })()`), [true, true, true, true, true, true, true, 0]);
  console.log('Chrome smoke passed: mouse activation and cancellation, slider capture and commit, programmatic values, visibility, radio keyboard, 360px layout, touch, reset, cross-renderer synchronization and disposal.');
} finally {
  socket?.close();
  proc.kill();
  if (proc.pid && proc.exitCode === null && proc.signalCode === null) await new Promise(resolve => proc.once('exit', resolve));
  await rm(profile, {recursive:true, force:true});
}
