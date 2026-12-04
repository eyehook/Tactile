# Tactile

Tactile is a build-free ES module library for presenting one control model as an accessible browser interface and a physical, ray-operated Three.js interface. It includes buttons, checkboxes, three slider modes, radio groups, labels, separators, spacers, stacks, and panels.

## Try the demo

From the repository root, run `python3 scripts/serve-demo.py 8000` and open `http://localhost:8000/`. The browser demo works without Three.js. On a WebXR browser, **Enter VR** loads the demo's pinned Three.js dependency and starts an immersive session. Use HTTPS for headset access over the network, or use the USB launcher below for local testing.

On macOS, connect and unlock your Quest over USB and accept the USB debugging prompt. Double-click `Start-VR.command` in Finder or run `./Start-VR.command` in Terminal. The launcher uses ADB from Meta Quest Developer Hub or your PATH to forward port 8080. Open `http://localhost:8080/` in Meta Quest Browser and choose **Enter VR**. Keep the launcher window open while testing and press Control-C to stop the server. QuestLab and Tactile use the same port, so stop the other launcher first.

For GitHub Pages, select **Settings → Pages → Deploy from a branch** and choose the branch containing the milestone and **/ (root)**. Open the Pages URL that GitHub displays. The root serves the demo and `versions/current/` serves the published modules. All internal module and asset URLs are relative to the repository path.

In VR, use the left thumbstick to walk and strafe relative to where you look. Use the right thumbstick to turn smoothly. Full deflection moves at 5 m/s or turns at 90°/s.

## Import a release

Use the actual GitHub Pages owner and case-sensitive repository name in the URL.

```js
import { UIModel, HTMLRenderer, XRRenderer }
  from 'https://OWNER.github.io/REPOSITORY/versions/current/index.js';
```

The entry point has no Three.js import. Supply the same Three.js namespace the host application uses. The demo and automated tests use r170, which is the supported baseline for this release.

## Define and mount an interface

```js
const ui = new UIModel({
  id: 'settings', type: 'panel', label: 'Settings', width: 360,
  alignX: 'stretch',
  children: [
    { id: 'heading', type: 'label', label: 'Audio', fontSize: 20 },
    {
      id: 'row', type: 'stack', direction: 'horizontal', padding: 0,
      children: [
        { id: 'mute', type: 'checkbox', label: 'Muted', width: 100,
          onChange: muted => audio.muted = muted },
        { id: 'level', type: 'slider', label: 'Volume', width: 180, expand: true,
          min: 0, max: 100, step: 5, value: 75,
          format: value => value + '%',
          onChange: value => audio.volume = value / 100,
          onCommit: value => applyExpensiveVolumeAdjustment(value) }
      ]
    },
    { id: 'reset', type: 'button', label: 'Reset',
      onActivate: () => ui.setValue('level', 75) }
  ]
});

const html = new HTMLRenderer(ui, document.querySelector('#settings-host'));
```

A slider with `min` and `max` is continuous. Add `step` for numeric snapping. For an ordered discrete slider, use `values: [72, 90, 120]` or `values: ['Low', 'Medium', 'High']`. Numeric values clamp to the range, and the endpoints remain selectable for stepped ranges. Radio groups take `options: [{ value: 'low', label: 'Low' }, { value: 'high', label: 'High' }]`. Omit an option label to display the value. Set `direction: 'horizontal'` for a row. Labels accept `align`, `fontSize`, and `color`. Separators use `direction: 'vertical'` for a vertical line.

Panels and stacks accept `width`, `height`, `padding`, `gap`, `direction`, `alignX`, and `alignY`. Direction defaults to vertical. Alignment accepts `start`, `center`, and `end`, along with `stretch` across the stack. A child with `expand: true` takes a share of the available main-axis space. Spacers use `size`, optional explicit dimensions, or `flexible: true`. Panels use `label` for their title and support `background: false` and `border: false`.

In WebXR, nesting controls in stacks or panels keeps them on the same plane. Panel backgrounds sit behind the controls.

WebXR sliders have a rounded background by default. Set `background: false` on a slider to hide it. Its corner radius uses the slider's `theme.radius`.

### Change state and handle events

```js
ui.setValue('level', 40, { silent: true });
ui.update('heading', { label: 'Audio settings' });
ui.update('mute', { enabled: false, visible: true });
const unsubscribe = ui.subscribe((node, changedKeys) => {
  console.log(node.id, changedKeys);
});
```

Use `update` to modify properties and `get(id)` to read them. Treat records returned by `get` as read-only. IDs, control types, and tree membership are fixed at construction. You can replace a radio group's options or a slider's permitted values in the same update as its selected value. Keep a valid value when replacing the range or choices.

The model notifies every mounted renderer of effective changes, including silent updates. `onChange(value, node)` runs only when the effective value changes. `onActivate(node)` runs once on valid activation. `onCommit(value, node)` runs after a completed slider interaction, including a pointer release at an unchanged value. Keyboard slider adjustments commit per effective adjustment. Cancellation preserves live updates already applied and skips the completion callback.

### Integrate with an existing WebXR loop

```js
// THREE, scene, controller and the animation loop belong to the application.
const panel = new XRRenderer(ui, THREE);
panel.object.position.set(0, 1.4, -1.1);
scene.add(panel.object);

const rayOrigin = new THREE.Vector3();
const rayDirection = new THREE.Vector3();
function frame(deltaSeconds, controller, triggerDown) {
  panel.tick(deltaSeconds); // Once per frame, including frames with no connected pointers.
  controller.getWorldPosition(rayOrigin);
  rayDirection.set(0, 0, -1).transformDirection(controller.matrixWorld);
  const pointer = panel.updatePointer('right', rayOrigin, rayDirection, triggerDown);
  if (pointer.interacting) suppressGameplayInputForThisFrame();
  // pointer.intersection is the Three.js ray intersection, or null.
}

controller.addEventListener('disconnected', () => panel.removePointer('right'));
```

Use a stable ID per controller and report held states on every frame, including frames where the ray misses. For a single pointer, you can pass frame delta as the fifth argument to `updatePointer` instead of calling `tick`. Register idle connected pointers before their first trigger press. The hit result is reused, so copy values you need to retain beyond the next update. During a slider drag, `interacting` stays true off the visual target. Each renderer resolves the nearest eligible surface within its mounted tree.

To mount an individual panel or control, pass `{ id: 'reset' }` to the renderer constructor and place its `object` directly in the scene. Its origin is the center of the mounted subtree, with the controls facing local +Z. Give independently mounted interfaces separate positions, or route pointer updates in the host when interfaces overlap. Tactile leaves the beam and intersection marker to the host.

### Theme and size

Pass `{ theme: custom }` to either renderer. Merge against the exported default theme if you need to inspect values. Use `html` or `xr` nested overrides on a theme and `theme` on a control for per-control overrides. Defaults include panel, border, text, surface, accent and state colors, plus `fontSize`, `controlWidth`, `controlHeight`, `padding`, `gap`, `radius`, `depth`, `depression`, and `duration` in milliseconds. The HTML renderer converts a design unit to 1/16 rem. The XR renderer defaults to 1 millimeter per design unit when the scene uses meters. Override `unit` or scale its group to suit a scene. Radius applies to the HTML renderer, XR button bodies, and XR slider backgrounds and thumbs. XR buttons have rounded corners, shaded sides, and flat hit planes.

XR text uses light-independent canvas textures. Common labels and previously rendered values can reuse a bounded cache. This keeps the library build-free and supports system fonts, units, and arbitrary strings. SDF text would help with extreme viewing distances and larger dynamic interfaces, at the cost of a font atlas and shader integration. Compact panels at typical ray-pointer distance are the target for this milestone.

### Dispose

Call `html.dispose()` and `panel.dispose()` when unmounting. These remove model subscriptions, input listeners or pointer ownership, and owned render resources. Call the function returned by `ui.subscribe` for subscriptions you created.

## Develop and release

- `src/` holds the library. `demo/` holds the demonstration.
- `npm ci && npm test` runs the Node tests, including raycasting tests against the real pinned Three.js package. npm is needed only to obtain the test dependency.
- `npm run test:browser` runs the interactive demo smoke checks in headless Chrome. Set `CHROME_PATH` if Chrome is installed at a different path.
- `node scripts/release.js` refreshes `versions/current/` from `src/`. Commit the refreshed snapshot with library changes.
- Follow the [Quest 3 validation checklist](docs/quest-3-checklist.md) before making hardware performance claims.
