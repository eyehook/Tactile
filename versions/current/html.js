import { Pointer, atFraction, formatValue, fraction, theme } from './core.js';
import { styleFor } from './layout.js';

const css = `
:host { display:block; color-scheme:dark; font-family:system-ui,sans-serif }
* { box-sizing:border-box }
.layout { display:flex; max-width:100%; min-width:0 }
.panel { border:1px solid var(--border); border-radius:var(--radius) }
.title { font-weight:650; font-size:1.16em; margin-bottom:.35em }
.content { display:flex; max-width:100%; min-width:0 }
.row { flex-direction:row }
.col { flex-direction:column }
.control { max-width:100%; min-width:0; color:var(--text) }
button { font:inherit; color:inherit; background:var(--surface); border:1px solid var(--border);
  border-radius:var(--radius); cursor:pointer; touch-action:manipulation; padding:.35em .65em }
button:hover { background:var(--hover) }
button[data-pressed] { background:var(--pressed); box-shadow:inset 0 2px 3px #0005 }
button:disabled { background:var(--disabled); opacity:.68; cursor:default }
:focus-visible { outline:2px solid var(--accent); outline-offset:2px }
.checkbox { display:flex; align-items:center; justify-content:space-between; gap:.5em; text-align:left }
.checkbox-label, .radio-label { min-width:0; overflow-wrap:anywhere }
.checkbox-box { display:grid; place-items:center; flex:none; width:1.2em; height:1.2em;
  border:1px solid currentColor; color:var(--accent); line-height:1 }
.radio { display:flex; gap:.35em }
.radio button { display:flex; align-items:center; gap:.5em; flex:1; text-align:left; overflow-wrap:anywhere }
.radio-mark { display:grid; place-items:center; flex:none; width:1.25em; height:1.25em;
  border:2px solid currentColor; border-radius:50% }
[aria-checked=true] .radio-mark { color:var(--accent) }
[aria-checked=true] .radio-mark::after { content:''; width:60%; height:60%; border-radius:50%; background:currentColor }
.slider { display:grid; align-content:center; gap:.35em }
.slider-head { display:flex; justify-content:space-between; gap:.5em }
input[type=range] { width:100%; margin:0; accent-color:var(--accent); touch-action:none; cursor:pointer }
.label { white-space:pre-wrap; overflow-wrap:anywhere }
`;
const align = { start: 'flex-start', center: 'center', end: 'flex-end', stretch: 'stretch' };
const rem = value => (value / 16) + 'rem';

export class HTMLRenderer {
  constructor(model, target, { theme: overrides = {}, id = model.root.id } = {}) {
    this.model = model;
    this.root = model.get(id);
    this.theme = { ...theme, ...overrides };
    this.host = target.ownerDocument.createElement('div');
    this.shadow = this.host.attachShadow({ mode: 'open' });
    this.document = target.ownerDocument;
    this.events = new AbortController();
    this.views = new Map();
    this.pointer = new Pointer(model, () => {
      if (this.pressed) this.pressed.toggleAttribute('data-pressed', Boolean(this.pointer.active));
    });
    target.append(this.host);
    this.listen(this.document, 'pointerup', event => this.endPress(event));
    this.listen(this.document, 'pointercancel', event => this.endPress(event, true));
    this.listen(this.document.defaultView, 'blur', () => {
      this.pointer.cancel();
      this.pointer.down = false;
      this.pointerId = null;
      for (const view of this.views.values()) view.cancel?.();
    });
    this.render();
    this.unsubscribe = model.subscribe((node, keys) => {
      if (keys.every(key => ['value', 'label', 'format', 'color', 'enabled', 'visible', 'onCommit', 'onChange', 'onActivate'].includes(key)) &&
          !(node.type === 'panel' && keys.includes('label'))) this.refresh();
      else this.render();
    });
  }
  listen(element, event, callback, scope = this.events) {
    element.addEventListener(event, callback, { signal: scope.signal });
  }
  local(element, event, callback) { this.listen(element, event, callback, this.localEvents); }
  element(tag, className, parent) {
    const element = this.document.createElement(tag);
    element.className = className;
    parent.append(element);
    return element;
  }
  endPress(event, cancel = false) {
    if (this.pointerId !== event.pointerId) return;
    const bounds = this.pressed.getBoundingClientRect();
    const inside = event.clientX >= bounds.left && event.clientX <= bounds.right &&
      event.clientY >= bounds.top && event.clientY <= bounds.bottom;
    if (cancel) this.pointer.cancel();
    this.pointer.update(!cancel && inside ? this.pressedHit : null, false);
    this.pointerId = null;
    this.pressed = null;
  }
  button(node, parent, option, label, minimum) {
    const button = this.element('button', 'control', parent);
    button.type = 'button';
    button.style.minHeight = rem(minimum);
    const hit = { node, option };
    this.local(button, 'pointerdown', event => {
      if (event.button !== 0 || this.pointerId != null) return;
      this.pointerId = event.pointerId;
      this.pressed = button;
      this.pressedHit = hit;
      this.pointer.update(hit, true);
      if (button.hasPointerCapture?.(event.pointerId)) button.releasePointerCapture(event.pointerId);
    });
    this.local(button, 'pointermove', event => {
      if (this.pointerId !== event.pointerId || this.pressed !== button) return;
      const box = button.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right ||
          event.clientY < box.top || event.clientY > box.bottom) this.pointer.cancel();
    });
    this.local(button, 'pointerleave', event => {
      if (this.pointerId === event.pointerId && this.pressed === button) this.pointer.cancel();
    });
    this.local(button, 'click', event => {
      if (event.detail === 0) this.model.activate(node, option);
    });
    const checkbox = node.type === 'checkbox';
    const radio = node.type === 'radio';
    let caption, box;
    if (checkbox) {
      button.classList.add('checkbox');
      button.setAttribute('role', 'checkbox');
      caption = this.element('span', 'checkbox-label', button);
      box = this.element('span', 'checkbox-box', button);
      box.setAttribute('aria-hidden', 'true');
    } else if (radio) {
      button.setAttribute('role', 'radio');
      this.element('span', 'radio-mark', button).setAttribute('aria-hidden', 'true');
      caption = this.element('span', 'radio-label', button);
    }
    return () => {
      button.disabled = !this.model.available(node);
      if (checkbox) {
        button.setAttribute('aria-checked', node.value);
        caption.textContent = label();
        box.textContent = node.value ? '✓' : '';
      } else if (radio) {
        button.setAttribute('aria-checked', node.value === option);
        caption.textContent = label();
      } else button.textContent = label();
      return button;
    };
  }
  slider(node, wrapper, style) {
    wrapper.classList.add('slider');
    wrapper.style.minHeight = rem(style.controlHeight * 1.25);
    const head = this.element('div', 'slider-head', wrapper);
    const label = this.element('span', '', head);
    const output = this.element('output', '', head);
    const input = this.element('input', '', wrapper);
    input.type = 'range';
    input.min = '0';
    const high = () => node.values ? Math.max(1, node.values.length - 1) : 1000000;
    const hit = { node };
    let pointerId;
    const pointer = new Pointer(this.model, () => {
      if (!pointer.active && pointerId != null) {
        const id = pointerId;
        pointerId = null;
        if (wrapper.hasPointerCapture(id)) wrapper.releasePointerCapture(id);
      }
    });
    const position = event => {
      const bounds = input.getBoundingClientRect();
      return (event.clientX - bounds.left) / bounds.width;
    };
    this.local(input, 'pointerdown', event => {
      if (event.button !== 0 || pointerId != null) return;
      event.preventDefault();
      input.focus();
      pointer.update(hit, true, () => position(event));
      if (pointer.active) {
        pointerId = event.pointerId;
        wrapper.setPointerCapture(pointerId);
      } else pointer.down = false;
    });
    this.local(this.document, 'pointermove', event => {
      if (pointerId === event.pointerId) pointer.update(hit, true, () => position(event));
    });
    this.local(this.document, 'pointerup', event => {
      if (pointerId === event.pointerId) pointer.update(hit, false, () => position(event));
    });
    const cancel = () => { pointer.cancel(); pointer.down = false; };
    const cancelPointer = event => { if (pointerId === event.pointerId) cancel(); };
    this.local(this.document, 'pointercancel', cancelPointer);
    this.local(wrapper, 'lostpointercapture', cancelPointer);
    this.local(input, 'input', () => this.model.setValue(node.id, atFraction(node, Number(input.value) / high())));
    this.local(input, 'change', () => node.onCommit?.(node.value, node));
    this.local(input, 'keydown', event => {
      const direction = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -1, PageUp: 1 }[event.key];
      if (!direction && !['Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const step = node.values ? 1 / high() : node.step ? node.step / ((node.max ?? 1) - (node.min ?? 0)) : .01;
      let next = fraction(node) + direction * step * (event.key.startsWith('Page') ? 10 : 1);
      if (direction < 0 && node.step && fraction(node) === 1) {
        const range = (node.max ?? 1) - (node.min ?? 0);
        const last = range / node.step;
        if (Math.abs(last - Math.round(last)) > 1e-10) next = Math.floor(last) * step;
      }
      const value = event.key === 'Home' ? 0 : event.key === 'End' ? 1 : next;
      if (this.model.setValue(node.id, atFraction(node, value))) node.onCommit?.(node.value, node);
    });
    return {
      cancel,
      refresh: () => {
        label.textContent = node.label;
        output.textContent = formatValue(node);
        input.setAttribute('aria-label', node.label || node.id);
        input.setAttribute('aria-valuetext', output.textContent);
        input.max = String(high());
        input.value = String(fraction(node) * high());
        input.disabled = !this.model.available(node);
      }
    };
  }
  build(node, parent, stretchWidth = false) {
    const style = styleFor(node, this.theme, 'html');
    const container = node.type === 'panel' || node.type === 'stack';
    const element = this.element('div', 'control', parent);
    const horizontal = node.direction === 'horizontal';
    const direction = horizontal ? 'row' : 'col';
    const set = (key, value) => element.style.setProperty('--' + key, value);
    for (const key of ['text', 'border', 'surface', 'hover', 'pressed', 'disabled', 'accent']) set(key, style[key]);
    set('radius', rem(style.radius));
    element.style.fontSize = rem(node.fontSize ?? style.fontSize);
    if (node.width != null) element.style.width = rem(node.width);
    if (node.height != null) element.style.height = rem(node.height);
    if (node.expand || node.flexible) element.style.flexGrow = '1';
    let refresh = () => {};
    let cancel;
    if (container) {
      element.classList.add('layout', 'col');
      element.style.padding = rem(node.padding ?? style.padding);
      if (node.type === 'panel') {
        if (node.border !== false) element.classList.add('panel');
        if (node.background !== false) element.style.background = style.panel;
        if (node.label) this.element('div', 'title', element).textContent = node.label;
      }
      const content = this.element('div', 'content ' + direction, element);
      content.style.flexGrow = '1';
      content.style.gap = rem(node.gap ?? style.gap);
      content.style.justifyContent = align[horizontal ? node.alignX : node.alignY] ?? 'flex-start';
      content.style.alignItems = align[horizontal ? node.alignY : node.alignX] ?? 'flex-start';
      for (const child of node.children) this.build(child, content, !horizontal && node.alignX === 'stretch');
    } else {
      if (!stretchWidth && node.width == null && ['button', 'checkbox', 'radio', 'slider'].includes(node.type)) {
        element.style.width = rem(style.controlWidth);
      }
      if (node.type === 'button' || node.type === 'checkbox') {
        const sync = this.button(node, element, undefined, () => node.label, node.height ?? style.controlHeight);
        refresh = () => { sync().style.width = '100%'; };
      }
      if (node.type === 'slider') ({ refresh, cancel } = this.slider(node, element, style));
      if (node.type === 'radio') {
        const label = this.element('div', '', element);
        const options = this.element('div', 'radio ' + direction, element);
        options.setAttribute('role', 'radiogroup');
        const sync = node.options.map(option => this.button(node, options, option.value,
          () => String(option.label ?? option.value), style.controlHeight));
        refresh = () => {
          label.textContent = node.label;
          label.hidden = !node.label;
          options.setAttribute('aria-label', node.label || node.id);
          const buttons = sync.map(update => update());
          buttons.forEach((button, index) => { button.tabIndex = node.options[index].value === node.value ? 0 : -1; });
        };
        this.local(options, 'keydown', event => {
          const delta = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
          if (!delta || !this.model.available(node)) return;
          event.preventDefault();
          const count = node.options.length;
          const current = node.options.findIndex(option => option.value === node.value);
          const next = (current + delta + count) % count;
          this.model.activate(node, node.options[next].value);
          options.children[next]?.focus();
        });
      }
      if (node.type === 'label') {
        element.classList.add('label');
        element.style.textAlign = ({ start: 'left', end: 'right' })[node.align] ?? node.align ?? 'left';
        refresh = () => {
          element.style.color = node.color ?? style.text;
          element.textContent = node.label;
        };
      }
      if (node.type === 'separator' || node.type === 'spacer') {
        const vertical = node.direction === 'vertical';
        const divider = node.type === 'separator';
        element.style.width = rem(node.width ?? (divider ? vertical ? 2 : style.controlWidth : node.size ?? 0));
        element.style.height = rem(node.height ?? (divider ? vertical ? style.controlHeight : 2 : node.size ?? 0));
        if (divider) {
          element.style.background = style.border;
          element.setAttribute('role', 'separator');
          element.setAttribute('aria-orientation', vertical ? 'vertical' : 'horizontal');
        }
      }
    }
    this.views.set(node, { element, refresh, cancel });
  }
  refresh() {
    for (const [node, view] of this.views) {
      view.element.hidden = !node.visible;
      view.element.style.display = node.visible ? '' : 'none';
      view.refresh();
    }
  }
  render() {
    const focused = this.shadow.activeElement;
    const focusNode = [...this.views].find(([, view]) => focused && view.element.contains(focused))?.[0];
    this.pointer.cancel();
    for (const view of this.views.values()) view.cancel?.();
    this.localEvents?.abort();
    this.localEvents = new AbortController();
    this.views.clear();
    this.shadow.replaceChildren();
    this.element('style', '', this.shadow).textContent = css;
    this.build(this.root, this.shadow);
    this.refresh();
    this.views.get(focusNode)?.element.querySelector('input,button[tabindex="0"],button')?.focus();
  }
  dispose() {
    this.pointer.cancel();
    for (const view of this.views.values()) view.cancel?.();
    this.unsubscribe();
    this.events.abort();
    this.localEvents.abort();
    this.host.remove();
    this.views.clear();
  }
}
