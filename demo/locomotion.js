const walkSpeed = 5;
const turnSpeed = Math.PI / 2;
const deadZone = .15;

function stickAmount(magnitude) {
  return Math.max(0, (Math.min(1, magnitude) - deadZone) / (1 - deadZone));
}

export function createLocomotion(THREE, rig) {
  const up = new THREE.Vector3(0, 1, 0);
  const forward = new THREE.Vector3();
  const headRotation = new THREE.Quaternion();
  const headOffset = new THREE.Vector3();

  return (delta, frame, referenceSpace) => {
    if (!delta || !frame || !referenceSpace) return;
    let strafe = 0;
    let walk = 0;
    let turn = 0;
    for (const { handedness, gamepad } of frame.session.inputSources) {
      if (gamepad?.mapping !== 'xr-standard' || gamepad.axes.length < 4) continue;
      if (handedness === 'left') {
        strafe = gamepad.axes[2];
        walk = -gamepad.axes[3];
      } else if (handedness === 'right') {
        turn = gamepad.axes[2];
      }
    }
    const magnitude = Math.hypot(strafe, walk);
    const movement = stickAmount(magnitude);
    const yaw = -Math.sign(turn) * stickAmount(Math.abs(turn)) * turnSpeed * delta;
    if (!movement && !yaw) return;
    const head = frame.getViewerPose(referenceSpace)?.transform;
    if (!head) return;

    if (yaw) {
      // Keep the head in place while turning, even after a physical step.
      headOffset.set(head.position.x, 0, head.position.z).applyQuaternion(rig.quaternion);
      rig.position.add(headOffset);
      rig.rotateY(yaw);
      rig.position.sub(headOffset.applyAxisAngle(up, yaw));
    }
    if (movement) {
      forward.set(0, 0, -1).applyQuaternion(headRotation.copy(head.orientation));
      forward.y = 0;
      if (forward.lengthSq() < 1e-6) forward.set(0, 0, -1);
      forward.normalize().applyQuaternion(rig.quaternion);
      const distance = walkSpeed * delta * movement / magnitude;
      rig.position.x += (forward.x * walk - forward.z * strafe) * distance;
      rig.position.z += (forward.z * walk + forward.x * strafe) * distance;
    }
  };
}
