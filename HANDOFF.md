# Tactile handoff

Last updated December 4, 2026. Branch `main`. This push updates the demo to 0.1.30.

## Changes in this push

- Radio options show selection with a solid dot. The ring and option keep their normal colors when selected.
- Checkbox outlines and checkmarks follow the label color automatically in HTML and WebXR.

## Current state

- The shared model, stack layouts, HTML renderer, and Three.js WebXR renderer are in `src/`. The demo uses the snapshot in `versions/current/`, which is refreshed from source by `node scripts/release.js`.
- `current` is the only snapshot for now. Add numbered snapshots when apps need to stay on different versions.
- The demo at the repository root uses one model for the browser and immersive interfaces. It exercises the control types, programmatic changes, reset, and event logging. The VR scene includes a standalone spatial button.
- `Start-VR.command` serves the demo at `http://localhost:8080/` and uses ADB reverse for USB access from Meta Quest Browser. QuestLab uses the same port.
- `AGENTS.md` requires a committed refresh of this file before each push that publishes commits to GitHub.

## Verification to date

- For 0.1.30, all 14 Node tests and the Chrome smoke test passed. The smoke test checked radio selection colors and checkbox indicator colors in both renderers. The release snapshot matched `src/`.
- For 0.1.28, all 14 Node tests and the Chrome smoke test passed. Tests covered locomotion speeds, the headset pivot, and label depth. The release snapshot matched `src/`. The user approved the slider label depth visually. Full on-device locomotion verification remains pending.
- For 0.1.23, all 13 Node tests and the Chrome smoke test passed. The release snapshot matched `src/`. The user reported that the wider, rounded slider thumb looked good in VR.
- All 12 Node tests and the Chrome smoke test passed for 0.1.11. Checks covered coplanar nesting, bold text rasterization, and the home page version. The release snapshot matched `src/`.
- The user confirmed on Quest that moving labels forward stopped the left-eye flicker while dragging Volume. They reported improved lettering with the higher-resolution texture and again with bold text.
- Verified that the local demo server sends `Cache-Control: no-store` for the home page, demo script, and current HTML renderer. The Quest launcher passed Bash syntax validation.
- On December 3, 2026, all 12 Node tests and the Chrome smoke test passed for 0.1.4. Checks covered the VR slider thumb’s hover and press states, checkbox synchronization, and the visible home page version. The refreshed snapshot matched `src/`.
- All 12 Node tests passed against Three.js r170 on December 2, 2026. The release snapshot matches the source, and the launcher passed Bash syntax and executable checks. Headless Chrome passed mouse cancellation, slider capture and commit, keyboard radio navigation, emulated touch, and synchronization between the HTML and XR renderers.
- The launcher served the demo and the pinned entry point on port 8080, detected a port conflict, and shut down the server. A simulated ADB device verified the forwarding command.
- GitHub Pages deployment and the full Quest 3 checklist are pending. Foveation and frame timing have yet to be verified on device. See `docs/quest-3-checklist.md`.

## Future performance investigation

- Profile allocation and frame timing on Quest during steady hover, a sustained Volume drag, and a layout change. Three.js allocates intersection records on ray hits even though Tactile reuses the hit array. Slider value updates create temporary model objects and arrays. In the demo, every changed step adds a DOM log entry and changes the VR status label. Text cache misses create canvases and textures. Layout changes rebuild meshes and geometry.
- If profiling shows garbage collection stalls, try logging demo slider values on release while keeping the slider readout live. A reusable canvas and texture per slider could reduce allocation on readout changes. A shared glyph atlas could also avoid frequent texture uploads. For ray hits, consider testing the target rectangles directly with reusable hit records.

## Next handoff update

Follow the GitHub Pages steps in `README.md` when deploying. Record the deployed URL and headset results after verification.
