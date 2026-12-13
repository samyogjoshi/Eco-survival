import * as THREE from 'three';

const EYE_HEIGHT = 1.7;
const MOVE_SPEED = 6.0;
const PLAYER_RADIUS = 0.45;
const MOUSE_SENSITIVITY = 0.0022;
const TOUCH_SENSITIVITY = 0.0055;
const PITCH_MAX = Math.PI / 2 - 0.05;

/**
 * First-person player controller supporting WASD, pointer-lock mouse look,
 * touch look, ground boundaries, obstacle collisions, and external joystick input.
 *
 * @param {THREE.Scene} scene
 * @param {THREE.PerspectiveCamera} camera
 * @param {THREE.WebGLRenderer} renderer
 */
export function createPlayer(scene, camera, renderer) {
  const position = new THREE.Vector3(0, EYE_HEIGHT, 13);
  let yaw = 0;
  let pitch = 0;

  const keys = {
    KeyW: false,
    KeyA: false,
    KeyS: false,
    KeyD: false,
    ArrowUp: false,
    ArrowDown: false,
    ArrowLeft: false,
    ArrowRight: false,
  };
  const joyMove = { x: 0, z: 0 };

  let lookTouchId = null;
  let lastX = 0;
  let lastY = 0;
  let lastPointerType = 'mouse';

  camera.position.copy(position);
  camera.rotation.order = 'YXZ';
  camera.rotation.y = yaw;
  camera.rotation.x = pitch;

  const dom = renderer.domElement;

  function onKeyDown(e) {
    if (e.code in keys) keys[e.code] = true;
  }

  function onKeyUp(e) {
    if (e.code in keys) keys[e.code] = false;
  }

  function onPointerDown(e) {
    lastPointerType = e.pointerType || 'mouse';
  }

  function onClick() {
    if (lastPointerType === 'touch') return;
    if (document.pointerLockElement !== dom && dom.requestPointerLock) {
      try {
        Promise.resolve(dom.requestPointerLock()).catch(() => {});
      } catch {
        // Ignore pointer lock rejections on unsupported/restricted contexts
      }
    }
  }

  function onMouseMove(e) {
    if (document.pointerLockElement !== dom) return;
    yaw -= e.movementX * MOUSE_SENSITIVITY;
    pitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, pitch - e.movementY * MOUSE_SENSITIVITY));
  }

  function onTouchStart(e) {
    if (e.target !== dom || lookTouchId !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    lookTouchId = t.identifier;
    lastX = t.clientX;
    lastY = t.clientY;
  }

  function onTouchMove(e) {
    if (lookTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === lookTouchId) {
        if (e.cancelable) e.preventDefault();
        const dx = t.clientX - lastX;
        const dy = t.clientY - lastY;
        lastX = t.clientX;
        lastY = t.clientY;

        yaw -= dx * TOUCH_SENSITIVITY;
        pitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, pitch - dy * TOUCH_SENSITIVITY));
        break;
      }
    }
  }

  function onTouchEnd(e) {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === lookTouchId) {
        lookTouchId = null;
        break;
      }
    }
  }

  function resetInput() {
    for (const code in keys) keys[code] = false;
    joyMove.x = 0;
    joyMove.z = 0;
    lookTouchId = null;
  }

  function onVisibilityChange() {
    if (document.hidden) resetInput();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', resetInput);
  document.addEventListener('visibilitychange', onVisibilityChange);
  dom.addEventListener('pointerdown', onPointerDown);
  dom.addEventListener('click', onClick);
  window.addEventListener('mousemove', onMouseMove);
  dom.addEventListener('touchstart', onTouchStart, { passive: true });
  dom.addEventListener('touchmove', onTouchMove, { passive: false });
  dom.addEventListener('touchend', onTouchEnd, { passive: true });
  dom.addEventListener('touchcancel', onTouchEnd, { passive: true });

  function clampBounds() {
    const b = scene.userData.worldBounds || {
      minX: -24.2,
      maxX: 24.2,
      minZ: -24.2,
      maxZ: 24.2,
    };
    position.x = Math.max(b.minX, Math.min(b.maxX, position.x));
    position.z = Math.max(b.minZ, Math.min(b.maxZ, position.z));
  }

  function resolveCollisions(extraColliders) {
    clampBounds();

    const colliders = Array.isArray(extraColliders)
      ? extraColliders
      : scene.userData.colliders || [];

    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < colliders.length; i++) {
        const c = colliders[i];
        if (c.type === 'circle') {
          const dx = position.x - c.x;
          const dz = position.z - c.z;
          const dist = Math.hypot(dx, dz);
          const minDist = PLAYER_RADIUS + c.radius;
          if (dist < minDist) {
            if (dist > 0.0001) {
              const push = minDist - dist;
              position.x += (dx / dist) * push;
              position.z += (dz / dist) * push;
            } else {
              position.z += minDist;
            }
          }
        } else if (c.type === 'aabb') {
          const cx = Math.max(c.minX, Math.min(position.x, c.maxX));
          const cz = Math.max(c.minZ, Math.min(position.z, c.maxZ));
          const dx = position.x - cx;
          const dz = position.z - cz;
          const dSq = dx * dx + dz * dz;
          if (dSq < PLAYER_RADIUS * PLAYER_RADIUS) {
            const dist = Math.sqrt(dSq);
            if (dist > 0.0001) {
              const push = PLAYER_RADIUS - dist;
              position.x += (dx / dist) * push;
              position.z += (dz / dist) * push;
            } else {
              const pLeft = Math.abs(position.x - c.minX);
              const pRight = Math.abs(c.maxX - position.x);
              const pTop = Math.abs(position.z - c.minZ);
              const pBottom = Math.abs(c.maxZ - position.z);
              const minP = Math.min(pLeft, pRight, pTop, pBottom);
              if (minP === pLeft) position.x = c.minX - PLAYER_RADIUS;
              else if (minP === pRight) position.x = c.maxX + PLAYER_RADIUS;
              else if (minP === pTop) position.z = c.minZ - PLAYER_RADIUS;
              else position.z = c.maxZ + PLAYER_RADIUS;
            }
          }
        }
      }
      clampBounds();
    }
  }

  function update(dt, extraColliders) {
    const step = Math.max(0, Math.min(Number(dt) || 0, 0.05));

    const keyF = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    const keyR = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);

    let forward = keyF + joyMove.z;
    let right = keyR + joyMove.x;
    const len = Math.hypot(right, forward);
    if (len > 1) {
      right /= len;
      forward /= len;
    }

    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);
    const rgtX = Math.cos(yaw);
    const rgtZ = -Math.sin(yaw);

    position.x += (fwdX * forward + rgtX * right) * MOVE_SPEED * step;
    position.z += (fwdZ * forward + rgtZ * right) * MOVE_SPEED * step;
    position.y = EYE_HEIGHT;

    resolveCollisions(extraColliders);

    camera.position.copy(position);
    camera.rotation.y = yaw;
    camera.rotation.x = pitch;
  }

  function setMoveInput(x, z) {
    joyMove.x = Math.max(-1, Math.min(1, Number(x) || 0));
    joyMove.z = Math.max(-1, Math.min(1, Number(z) || 0));
  }

  function addLookInput(deltaYaw, deltaPitch) {
    const dy = Number(deltaYaw) || 0;
    const dp = Number(deltaPitch) || 0;
    yaw -= dy;
    pitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, pitch - dp));
  }

  function dispose() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', resetInput);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    dom.removeEventListener('pointerdown', onPointerDown);
    dom.removeEventListener('click', onClick);
    window.removeEventListener('mousemove', onMouseMove);
    dom.removeEventListener('touchstart', onTouchStart);
    dom.removeEventListener('touchmove', onTouchMove);
    dom.removeEventListener('touchend', onTouchEnd);
    dom.removeEventListener('touchcancel', onTouchEnd);
    if (document.pointerLockElement === dom && document.exitPointerLock) {
      document.exitPointerLock();
    }
  }

  return {
    update,
    setMoveInput,
    addLookInput,
    getPosition: () => position.clone(),
    dispose,
  };
}