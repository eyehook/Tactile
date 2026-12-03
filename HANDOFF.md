# Tactile handoff

Last updated December 3, 2026. Branch `main`. This push updates the demo to 0.1.4.

## Changes in this push

- HTML and WebXR checkboxes use a left-aligned label and a right-aligned square accent outline. A matching checkmark appears when selected.
- The WebXR slider thumb brightens on hover and grows by 20% while held. It returns to its normal size on release.
- The demo loads the single `versions/current/` snapshot. The home page displays the package version, and the project instructions call for a patch bump with each edit.
- The local demo server sends `Cache-Control: no-store` so the Quest Browser can reload updated modules.

## Current state

- The shared model, stack layouts, HTML renderer, and Three.js WebXR renderer are in `src/`. The demo uses the snapshot in `versions/current/`, which is refreshed from source by `node scripts/release.js`.
- `current` is the only snapshot for now. Add numbered snapshots when apps need to stay on different versions.
- The demo at the repository root uses one model for the browser and immersive interfaces. It exercises the control types, programmatic changes, reset, and event logging. The VR scene includes a standalone spatial button.
- `Start-VR.command` serves the demo at `http://localhost:8080/` and uses ADB reverse for USB access from Meta Quest Browser. QuestLab uses the same port.
- `AGENTS.md` requires a committed refresh of this file before each push that publishes commits to GitHub.

## Verification to date

- Verified that the local demo server sends `Cache-Control: no-store` for the home page, demo script, and current HTML renderer. The Quest launcher passed Bash syntax validation.
- On December 3, 2026, all 12 Node tests and the Chrome smoke test passed for 0.1.4. Checks covered the VR slider thumb’s hover and press states, checkbox synchronization, and the visible home page version. The refreshed snapshot matched `src/`.
- All 12 Node tests passed against Three.js r170 on December 2, 2026. The release snapshot matches the source, and the launcher passed Bash syntax and executable checks. Headless Chrome passed mouse cancellation, slider capture and commit, keyboard radio navigation, emulated touch, and synchronization between the HTML and XR renderers.
- The launcher served the demo and the pinned entry point on port 8080, detected a port conflict, and shut down the server. A simulated ADB device verified the forwarding command.
- GitHub Pages deployment and physical Quest 3 verification are pending. Record controller behavior, readability, and frame timing using `docs/quest-3-checklist.md`.

## Next handoff update

Follow the GitHub Pages steps in `README.md` when deploying. Record the deployed URL and headset results after verification.
