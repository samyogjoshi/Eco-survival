/**
 * Creates a floating virtual thumbstick for touch devices and feeds normalized
 * movement vectors into `player.setMoveInput(x, z)`.
 *
 * @param {{ setMoveInput: (x: number, z: number) => void }} player
 * @param {HTMLElement} [container=document.getElementById('app') || document.body]
 */
export function createMobileControls(
  player,
  container = document.getElementById('app') || document.body
) {
  const targetContainer = container || document.body;
  const maxRadius = 40;
  const deadzone = 0.08;

  const base = document.createElement('div');
  base.setAttribute('aria-label', 'Movement joystick');
  Object.assign(base.style, {
    position: 'fixed',
    left: '24px',
    bottom: '24px',
    width: '120px',
    height: '120px',
    borderRadius: '50%',
    background: 'rgba(255, 255, 255, 0.14)',
    border: '2px solid rgba(255, 255, 255, 0.35)',
    boxShadow: '0 4px 16px rgba(0, 0, 0, 0.25)',
    backdropFilter: 'blur(4px)',
    touchAction: 'none',
    userSelect: 'none',
    WebkitUserSelect: 'none',
    display: 'none',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: '20',
  });

  const knob = document.createElement('div');
  Object.assign(knob.style, {
    width: '50px',
    height: '50px',
    borderRadius: '50%',
    background: 'rgba(255, 255, 255, 0.65)',
    border: '2px solid rgba(255, 255, 255, 0.9)',
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.3)',
    pointerEvents: 'none',
    transform: 'translate(0px, 0px)',
  });

  base.appendChild(knob);
  targetContainer.appendChild(base);

  let activeTouchId = null;

  function show() {
    base.style.display = 'flex';
  }

  function hide() {
    resetStick();
    base.style.display = 'none';
  }

  function resetStick() {
    activeTouchId = null;
    knob.style.transform = 'translate(0px, 0px)';
    player.setMoveInput(0, 0);
  }

  function updateFromTouch(touch) {
    const rect = base.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    let dx = touch.clientX - centerX;
    let dy = touch.clientY - centerY;
    const dist = Math.hypot(dx, dy);

    if (dist > maxRadius) {
      const scale = maxRadius / dist;
      dx *= scale;
      dy *= scale;
    }

    knob.style.transform = `translate(${dx}px, ${dy}px)`;

    const normDist = Math.min(1, dist / maxRadius);
    if (normDist < deadzone) {
      player.setMoveInput(0, 0);
      return;
    }

    // Screen +Y is down, while player forward +Z is up on the joystick
    player.setMoveInput(dx / maxRadius, -dy / maxRadius);
  }

  function onTouchStart(e) {
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
    if (activeTouchId !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    activeTouchId = t.identifier;
    updateFromTouch(t);
  }

  function onTouchMove(e) {
    if (activeTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === activeTouchId) {
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();
        updateFromTouch(t);
        break;
      }
    }
  }

  function onTouchEnd(e) {
    if (activeTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === activeTouchId) {
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();
        resetStick();
        break;
      }
    }
  }

  function onVisibilityChange() {
    if (document.hidden) resetStick();
  }

  function onFirstTouch() {
    show();
  }

  const isCoarsePointer = Boolean(
    window.matchMedia?.('(pointer: coarse)').matches &&
    !window.matchMedia?.('(pointer: fine)').matches
  );
  if (isCoarsePointer) {
    show();
  } else {
    window.addEventListener('touchstart', onFirstTouch, { passive: true, once: true });
  }

  base.addEventListener('touchstart', onTouchStart, { passive: false });
  base.addEventListener('touchmove', onTouchMove, { passive: false });
  base.addEventListener('touchend', onTouchEnd, { passive: false });
  base.addEventListener('touchcancel', onTouchEnd, { passive: false });
  window.addEventListener('blur', resetStick);
  document.addEventListener('visibilitychange', onVisibilityChange);

  function dispose() {
    resetStick();
    window.removeEventListener('touchstart', onFirstTouch);
    base.removeEventListener('touchstart', onTouchStart);
    base.removeEventListener('touchmove', onTouchMove);
    base.removeEventListener('touchend', onTouchEnd);
    base.removeEventListener('touchcancel', onTouchEnd);
    window.removeEventListener('blur', resetStick);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    if (base.parentNode) {
      base.parentNode.removeChild(base);
    }
  }

  return {
    element: base,
    show,
    hide,
    dispose,
  };
}
