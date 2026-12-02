# Tactile handoff

Last updated December 2, 2026. Branch `main`. This initial push includes Milestone 1, the 0.1.0 snapshot, the demo, the Quest USB launcher, and the project instructions.

## Current state

- Milestone 1 targets version `0.1.0`. The shared model, stack layouts, HTML renderer, and Three.js WebXR renderer are in `src/`. The versioned snapshot in `versions/0.1.0/` matches that source.
- The demo at the repository root uses one model for the browser and immersive interfaces. It exercises the control types, programmatic changes, reset, and event logging. The VR scene includes a standalone spatial button.
- `Start-VR.command` serves the demo at `http://localhost:8080/` and uses ADB reverse for USB access from Meta Quest Browser. QuestLab uses the same port.
- `AGENTS.md` requires a committed refresh of this file before each push that publishes commits to GitHub.

## Verification to date

- All 12 Node tests passed against Three.js r170 on December 2, 2026. The release snapshot matches the source, and the launcher passed Bash syntax and executable checks. Headless Chrome passed mouse cancellation, slider capture and commit, keyboard radio navigation, emulated touch, and synchronization between the HTML and XR renderers.
- The launcher served the demo and the pinned entry point on port 8080, detected a port conflict, and shut down the server. A simulated ADB device verified the forwarding command.
- GitHub Pages deployment and physical Quest 3 verification are pending. Record controller behavior, readability, and frame timing using `docs/quest-3-checklist.md`.

## Next handoff update

Follow the GitHub Pages steps in `README.md` when deploying. Record the deployed URL and headset results after verification.
