/**
 * ECO SURVIVOR — Input Controls
 * Desktop: WASD + PointerLock mouse look, E interact, Esc pause, Q/click bucket
 * Mobile: Virtual joystick (left), touch-look zone (right), action buttons
 * Multi-touch safe, pointer-lock loss handling, vibration haptics
 */

export function createControls({ domElement, onInteract, onPause, onUseBucket }) {
  // =========================================================================
  // State
  // =========================================================================

  const isMobile = matchMedia('(pointer: coarse)').matches;

  // Desktop input state
  const keys = new Set();
  let lookDX = 0;
  let lookDY = 0;
  let pointerLocked = false;
  let interactPressed = false;
  let bucketPressed = false;

  // Mobile input state
  let joystickActive = false;
  let joystickId = null;
  let joystickStartX = 0;
  let joystickStartY = 0;
  let joystickX = 0;
  let joystickY = 0;
  let lookActive = false;
  let lookId = null;
  let lookStartX = 0;
  let lookStartY = 0;
  let lookDeltaX = 0;
  let lookDeltaY = 0;

  // DOM elements (mobile)
  let joystickContainer = null;
  let joystickStick = null;
  let lookZone = null;
  let interactBtn = null;
  let bucketBtn = null;
  let pauseBtn = null;

  // =========================================================================
  // Desktop: Keyboard & Mouse
  // =========================================================================

  function onKeyDown(e) {
    if (e.repeat) return;
    const code = e.code;
    keys.add(code);

    if (code === 'KeyE' && !interactPressed) {
      interactPressed = true;
      onInteract?.();
    } else if ((code === 'KeyQ' || code === 'MouseLeft') && !bucketPressed) {
      bucketPressed = true;
      onUseBucket?.();
    } else if (code === 'Escape') {
      onPause?.();
    }
  }

  function onKeyUp(e) {
    keys.delete(e.code);
    if (e.code === 'KeyE') interactPressed = false;
    if (e.code === 'KeyQ') bucketPressed = false;
  }

  function onMouseMove(e) {
    if (!pointerLocked) return;
    lookDX += e.movementX * 0.002;
    lookDY += e.movementY * 0.002;
  }

  function onMouseDown(e) {
    if (e.button === 0 && !bucketPressed) { // Left click
      bucketPressed = true;
      onUseBucket?.();
    }
  }

  function onMouseUp(e) {
    if (e.button === 0) bucketPressed = false;
  }

  function onPointerLockChange() {
    pointerLocked = document.pointerLockElement === domElement;
    if (!pointerLocked && pointerLocked !== false) {
      // Lost pointer lock — auto-pause
      onPause?.();
    }
  }

  function onPointerLockError() {
    console.warn('Pointer lock failed');
  }

  function requestPointerLock() {
    try {
      domElement.requestPointerLock();
    } catch (err) {
      console.warn('Pointer lock request failed:', err);
    }
  }

  // =========================================================================
  // Mobile: Touch Handling
  // =========================================================================

  function createMobileUI() {
    // Joystick container
    joystickContainer = document.createElement('div');
    joystickContainer.className = 'joystick-container';
    joystickContainer.innerHTML = `
      <div class="joystick-base"></div>
      <div class="joystick-stick" aria-hidden="true"></div>
    `;
    joystickStick = joystickContainer.querySelector('.joystick-stick');
    document.getElementById('ui-root').appendChild(joystickContainer);

    // Look zone (right half)
    lookZone = document.createElement('div');
    lookZone.className = 'look-zone';
    lookZone.setAttribute('aria-hidden', 'true');
    document.getElementById('ui-root').appendChild(lookZone);

    // Action buttons
    const actionButtons = document.createElement('div');
    actionButtons.className = 'action-buttons';
    actionButtons.innerHTML = `
      <button class="action-btn interact" aria-label="Interact" title="Interact (E)">🤲</button>
      <button class="action-btn bucket hidden" aria-label="Use Water Bucket" title="Water Bucket (Q)">🪣</button>
      <button class="action-btn pause" aria-label="Pause" title="Pause (Esc)">⏸️</button>
    `;
    interactBtn = actionButtons.querySelector('.interact');
    bucketBtn = actionButtons.querySelector('.bucket');
    pauseBtn = actionButtons.querySelector('.pause');

    interactBtn.addEventListener('click', (e) => {
      e.preventDefault();
      onInteract?.();
      vibrate(10);
    });
    bucketBtn.addEventListener('click', (e) => {
      e.preventDefault();
      onUseBucket?.();
      vibrate(15);
    });
    pauseBtn.addEventListener('click', (e) => {
      e.preventDefault();
      onPause?.();
      vibrate(10);
    });

    document.getElementById('ui-root').appendChild(actionButtons);

    // Touch listeners (non-passive for preventDefault)
    const passiveIfSupported = { passive: false };
    joystickContainer.addEventListener('touchstart', onJoystickStart, passiveIfSupported);
    joystickContainer.addEventListener('touchmove', onJoystickMove, passiveIfSupported);
    joystickContainer.addEventListener('touchend', onJoystickEnd, passiveIfSupported);
    joystickContainer.addEventListener('touchcancel', onJoystickEnd, passiveIfSupported);

    lookZone.addEventListener('touchstart', onLookStart, passiveIfSupported);
    lookZone.addEventListener('touchmove', onLookMove, passiveIfSupported);
    lookZone.addEventListener('touchend', onLookEnd, passiveIfSupported);
    lookZone.addEventListener('touchcancel', onLookEnd, passiveIfSupported);
  }

  function destroyMobileUI() {
    if (joystickContainer) {
      joystickContainer.remove();
      joystickContainer = null;
      joystickStick = null;
    }
    if (lookZone) {
      lookZone.remove();
      lookZone = null;
    }
    const actionButtons = document.querySelector('.action-buttons');
    if (actionButtons) {
      actionButtons.remove();
      interactBtn = bucketBtn = pauseBtn = null;
    }
  }

  function onJoystickStart(e) {
    e.preventDefault();
    const touch = e.changedTouches[0];
    if (joystickActive) return; // Only one finger on joystick
    joystickActive = true;
    joystickId = touch.identifier;
    joystickStartX = touch.clientX;
    joystickStartY = touch.clientY;
    joystickContainer.classList.remove('hidden');
    updateJoystickVisual(0, 0);
  }

  function onJoystickMove(e) {
    e.preventDefault();
    for (const touch of e.changedTouches) {
      if (touch.identifier !== joystickId) continue;
      const dx = touch.clientX - joystickStartX;
      const dy = touch.clientY - joystickStartY;
      const dist = Math.hypot(dx, dy);
      const maxDist = 56; // Half of 140px base minus stick radius
      const clampedDist = Math.min(dist, maxDist);
      const angle = Math.atan2(dy, dx);
      joystickX = Math.cos(angle) * clampedDist;
      joystickY = Math.sin(angle) * clampedDist;
      updateJoystickVisual(joystickX, joystickY);
    }
  }

  function onJoystickEnd(e) {
    for (const touch of e.changedTouches) {
      if (touch.identifier === joystickId) {
        joystickActive = false;
        joystickId = null;
        joystickX = 0;
        joystickY = 0;
        updateJoystickVisual(0, 0);
        joystickContainer.classList.add('hidden');
        break;
      }
    }
  }

  function updateJoystickVisual(x, y) {
    if (!joystickStick) return;
    joystickStick.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`;
  }

  function onLookStart(e) {
    e.preventDefault();
    const touch = e.changedTouches[0];
    if (lookActive) return;
    lookActive = true;
    lookId = touch.identifier;
    lookStartX = touch.clientX;
    lookStartY = touch.clientY;
  }

  function onLookMove(e) {
    e.preventDefault();
    for (const touch of e.changedTouches) {
      if (touch.identifier !== lookId) continue;
      lookDeltaX = (touch.clientX - lookStartX) * 0.003;
      lookDeltaY = (touch.clientY - lookStartY) * 0.003;
      lookStartX = touch.clientX;
      lookStartY = touch.clientY;
    }
  }

  function onLookEnd(e) {
    for (const touch of e.changedTouches) {
      if (touch.identifier === lookId) {
        lookActive = false;
        lookId = null;
        lookDeltaX = 0;
        lookDeltaY = 0;
        break;
      }
    }
  }

  // =========================================================================
  // Vibration Haptics
  // =========================================================================

  function vibrate(ms) {
    if (navigator.vibrate) {
      try { navigator.vibrate(ms); } catch { /* ignore */ }
    }
  }

  // =========================================================================
  // Public API
  // =========================================================================

  function getInput() {
    // Movement
    let moveX = 0, moveY = 0;

    if (isMobile) {
      // Normalize joystick to -1..1 with dead zone
      const deadZone = 0.1;
      const maxDist = 56;
      const normX = joystickX / maxDist;
      const normY = joystickY / maxDist;
      moveX = Math.abs(normX) > deadZone ? normX : 0;
      moveY = Math.abs(normY) > deadZone ? normY : 0;
    } else {
      if (keys.has('KeyW') || keys.has('ArrowUp')) moveY -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) moveY += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1;
      // Normalize diagonal
      const len = Math.hypot(moveX, moveY);
      if (len > 1) { moveX /= len; moveY /= len; }
    }

    // Look deltas (consumed on read)
    let dx = 0, dy = 0;
    if (isMobile) {
      dx = lookDeltaX;
      dy = lookDeltaY;
      lookDeltaX = 0;
      lookDeltaY = 0;
    } else {
      dx = lookDX;
      dy = lookDY;
      lookDX = 0;
      lookDY = 0;
    }

    return {
      moveX,
      moveY,
      lookDX: dx,
      lookDY: dy,
      interact: false, // One-shot, handled in keydown/touchstart
      bucket: false,   // One-shot, handled in keydown/touchstart
    };
  }

  function enable() {
    if (!isMobile) {
      document.addEventListener('keydown', onKeyDown);
      document.addEventListener('keyup', onKeyUp);
      document.addEventListener('mousemove', onMouseMove);
      document.addEventListener('mousedown', onMouseDown);
      document.addEventListener('mouseup', onMouseUp);
      document.addEventListener('pointerlockchange', onPointerLockChange);
      document.addEventListener('pointerlockerror', onPointerLockError);
      requestPointerLock();
    } else {
      createMobileUI();
    }
  }

  function disable() {
    if (!isMobile) {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('mouseup', onMouseUp);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      document.removeEventListener('pointerlockerror', onPointerLockError);
      if (document.pointerLockElement === domElement) {
        document.exitPointerLock();
      }
      pointerLocked = false;
    } else {
      destroyMobileUI();
      // Reset all touch state
      joystickActive = false; joystickId = null; joystickX = 0; joystickY = 0;
      lookActive = false; lookId = null; lookDeltaX = 0; lookDeltaY = 0;
    }
    keys.clear();
    interactPressed = false;
    bucketPressed = false;
  }

  function setBucketVisible(visible) {
    if (bucketBtn) {
      bucketBtn.classList.toggle('hidden', !visible);
    }
  }

  function dispose() {
    disable();
    // Ensure no dangling references
    domElement = null;
    onInteract = onPause = onUseBucket = null;
  }

  return {
    getInput,
    enable,
    disable,
    isMobile,
    setBucketVisible,
    dispose,
  };
}