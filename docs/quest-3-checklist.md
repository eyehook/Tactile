# Quest 3 acceptance checklist

Device validation is pending. Record the headset/browser version, refresh rate, battery and thermal conditions, controller hand, and deployment URL with the results.

| Check | Expected result |
| --- | --- |
| Open the Pages URL in Quest Browser and enter VR | The demo enters immersive VR, the panel is near eye level, and both controllers display a beam and contact marker. |
| Aim from seated and standing positions, including oblique angles | Text, numbers, labels, and selected or disabled states are distinguishable. Near/far limits and target sizes feel comfortable. |
| Walk around the panel with the left thumbstick and turn with the right | Movement follows the horizontal viewing direction, turning stays centered on the headset, and controller beams still hit controls after moving. |
| Click **Ping** and the standalone button with each controller | The face depresses without the contact plane shifting. Each valid release produces one activation. |
| Press **Ping**, leave, reenter while held, then release | Depression ends on leaving. The reentry and release produce zero activations. |
| Start the press away from a control, then aim onto it and release | No activation. |
| Toggle **Show guides** using the label, and select each radio option | The whole row responds. Reselecting the same option produces zero change events. |
| Drag each slider both ways past its visible edges and release outside | The handle follows on the interaction plane, clamps, and commits once. Check 0.05 m steps and all discrete values. |
| Aim two controllers at one slider and press both | The first pointer owns the drag. The second must release before it can begin another drag. |
| Disconnect a controller during a drag | The drag cancels without a commit. The other controller can start a new drag. |
| Apply the preset, hide and restore the locked control, then reset | Silent updates refresh both renderers. The locked control never activates. Reset restores the settings. |
| Rotate and nonuniformly scale a mounted panel in a host test | Ray contact continues to match the panel, including captured sliders. |
| End the session and check the browser event log and form | Browser values reflect the immersive session and event counts agree. |
| Profile while idle, while dragging sliders, and after 10 minutes | Check frame timing and dropped frames using Quest metrics. At 90 Hz the total frame interval is about 11.1 ms. Verify no sustained stutter, texture growth, or recurring idle layout. |
| Exit and reenter VR several times | Input reconnects cleanly and sessions do not leave stale presses. |

Also check desktop keyboard and mouse and a physical touch screen. Exercise Tab, Space, Enter, slider keys, radio arrows, pointer cancellation, and an off-track drag.
