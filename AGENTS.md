# Tactile project instructions

Tactile is a build-free ES module UI library with a shared model and separate HTML and Three.js WebXR renderers. Keep the model independent of the DOM and Three.js. The host provides its own Three.js namespace and owns the XR session, controller input, and render loop.

## Working in this repository

- Edit library code in `src/`. The root demo and `demo/` use the snapshot in `versions/current/`. Run `node scripts/release.js` to refresh it after source changes. Add numbered snapshots when the project needs to maintain multiple versions.
- For each edit, increment the patch version in `package.json` and `package-lock.json` once for the batch of changes. Run `node scripts/release.js` to update the version displayed on the home page.
- Keep module and asset paths relative so the demo and versioned releases work under a GitHub Pages repository path.
- Run `npm ci` to install test dependencies, then `npm test` for the Node suite. Run `npm run test:browser` for interaction changes. Record the checks actually performed.
- For local headset testing on macOS, use `Start-VR.command` and open `http://localhost:8080/` in Meta Quest Browser. Use `docs/quest-3-checklist.md` for device validation.

## Before every GitHub push

1. Update `HANDOFF.md` with the date, branch, changes included in this push, verification results, and any remaining work. Do this for every push that publishes commits, including documentation-only pushes and pushes to feature branches.
2. Commit the handoff update and verify that the branch history being pushed includes it. For a push that publishes multiple branches, update and verify the handoff on each branch.
3. Push the branch. Use the handoff to describe what is included in the push. Record a deployment or headset test as complete only after it has been verified.
