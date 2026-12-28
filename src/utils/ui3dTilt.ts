import { isVisual3DFxEnabled, syncVisual3DFxAttribute } from './visualFx';

interface TiltSpec {
  selector: string;
  maxTiltDeg: number;
  depthPx: number;
  magneticPx: number;
  shadowPx: number;
  invert?: boolean;
}

const TILT_SPECS: TiltSpec[] = [
  {
    selector: '.ui-3d-btn, .pro-gold-btn, .pro-emerald-btn, .pro-gunmetal-btn, .pro-indigo-tab',
    maxTiltDeg: 13.5,
    depthPx: 6,
    magneticPx: 3.5,
    shadowPx: 9,
  },
  {
    selector: '.ui-3d-nav-item, .ui-3d-dock-btn, header nav button, [role="tab"]',
    maxTiltDeg: 10.5,
    depthPx: 4.5,
    magneticPx: 2.5,
    shadowPx: 6,
  },
  {
    selector: '.ui-3d-card',
    maxTiltDeg: 8.5,
    depthPx: 9.5,
    magneticPx: 2,
    shadowPx: 14,
  },
  {
    selector: '.ui-3d-menu-panel',
    maxTiltDeg: 3.8,
    depthPx: 7,
    magneticPx: 0,
    shadowPx: 10,
  },
];

const COMBINED_SELECTOR = TILT_SPECS.map((s) => s.selector).join(', ');
const SURFACE_SELECTOR = '.ui-3d-card, .ui-3d-menu-panel';

function getTiltSpec(el: HTMLElement): TiltSpec | null {
  for (const spec of TILT_SPECS) {
    if (el.matches(spec.selector)) return spec;
  }
  return null;
}

function isDisabledOrOptedOut(el: HTMLElement): boolean {
  if (el.dataset.ui3d === 'off') return true;
  if (el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true') return true;
  return false;
}

function applyTiltVars(
  el: HTMLElement,
  clientX: number,
  clientY: number,
  spec: TiltSpec
): void {
  const rect = el.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return;

  const px = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  const py = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
  const nx = (px - 0.5) * 2; // -1 .. 1
  const ny = (py - 0.5) * 2; // -1 .. 1
  const sign = spec.invert ? -1 : 1;

  // Natural physical tilt toward pointer + subtle magnetic pull + opposite shadow cast
  const ry = nx * spec.maxTiltDeg * sign;
  const rx = -ny * spec.maxTiltDeg * sign;
  const depthX = nx * spec.depthPx;
  const depthY = ny * spec.depthPx;
  const magX = nx * spec.magneticPx;
  const magY = ny * spec.magneticPx;
  const shX = -nx * spec.shadowPx;
  const shY = -ny * spec.shadowPx;

  // Slight tilt intensity scalar for rim intensity & glow falloff
  const edgeDist = Math.min(1, Math.hypot(nx, ny));

  el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
  el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
  el.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
  el.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
  el.style.setProperty('--depth-x', `${depthX.toFixed(2)}px`);
  el.style.setProperty('--depth-y', `${depthY.toFixed(2)}px`);
  el.style.setProperty('--mag-x', `${magX.toFixed(2)}px`);
  el.style.setProperty('--mag-y', `${magY.toFixed(2)}px`);
  el.style.setProperty('--sh-x', `${shX.toFixed(1)}px`);
  el.style.setProperty('--sh-y', `${shY.toFixed(1)}px`);
  el.style.setProperty('--tilt-mag', edgeDist.toFixed(2));
  el.dataset.tiltActive = 'true';
}

function resetTiltVars(el: HTMLElement): void {
  el.style.setProperty('--rx', '0deg');
  el.style.setProperty('--ry', '0deg');
  el.style.setProperty('--depth-x', '0px');
  el.style.setProperty('--depth-y', '0px');
  el.style.setProperty('--mag-x', '0px');
  el.style.setProperty('--mag-y', '0px');
  el.style.setProperty('--sh-x', '0px');
  el.style.setProperty('--sh-y', '0px');
  el.style.setProperty('--tilt-mag', '0');
  delete el.dataset.tiltActive;
}

/**
 * Initializes a single passive, rAF-throttled, zero-re-render 3D interactive
 * magnetic hover tilt, extruded depth shadow, and specular sheen controller
 * across buttons, main menus, dock items, cards, and panels.
 * Completely silent (never plays any audio).
 */
export function initGlobalUi3DTilt(): () => void {
  syncVisual3DFxAttribute();

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  const canHoverFine = window.matchMedia?.('(hover: hover) and (pointer: fine)').matches ?? false;
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  if (!canHoverFine || reducedMotion) {
    return () => {};
  }

  let activeTarget: HTMLElement | null = null;
  let activeSurface: HTMLElement | null = null;
  let rafId = 0;
  let lastX = 0;
  let lastY = 0;
  let pendingTarget: HTMLElement | null = null;

  const clearActive = () => {
    if (activeTarget) {
      resetTiltVars(activeTarget);
      activeTarget = null;
    }
    if (activeSurface) {
      resetTiltVars(activeSurface);
      activeSurface = null;
    }
  };

  const flushFrame = () => {
    rafId = 0;
    if (!isVisual3DFxEnabled()) {
      clearActive();
      return;
    }

    const next = pendingTarget;
    if (!next || !next.isConnected || isDisabledOrOptedOut(next)) {
      clearActive();
      return;
    }

    const parentSurface = next.matches(SURFACE_SELECTOR)
      ? null
      : (next.parentElement?.closest(SURFACE_SELECTOR) as HTMLElement | null);

    if (activeTarget && activeTarget !== next) {
      resetTiltVars(activeTarget);
    }
    if (activeSurface && activeSurface !== parentSurface && activeSurface !== next) {
      resetTiltVars(activeSurface);
    }

    const spec = getTiltSpec(next);
    if (spec) {
      applyTiltVars(next, lastX, lastY, spec);
      activeTarget = next;
    }

    if (parentSurface && !isDisabledOrOptedOut(parentSurface)) {
      const surfaceSpec = getTiltSpec(parentSurface);
      if (surfaceSpec) {
        const dampedSpec: TiltSpec = {
          ...surfaceSpec,
          maxTiltDeg: surfaceSpec.maxTiltDeg * 0.5,
          depthPx: surfaceSpec.depthPx * 0.55,
          magneticPx: 0,
          shadowPx: surfaceSpec.shadowPx * 0.55,
        };
        applyTiltVars(parentSurface, lastX, lastY, dampedSpec);
        activeSurface = parentSurface;
      }
    } else {
      activeSurface = null;
    }
  };

  const scheduleUpdate = (target: HTMLElement | null, clientX: number, clientY: number) => {
    pendingTarget = target;
    lastX = clientX;
    lastY = clientY;
    if (!rafId) {
      rafId = window.requestAnimationFrame(flushFrame);
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    if (!isVisual3DFxEnabled()) {
      if (activeTarget || activeSurface) clearActive();
      return;
    }
    const raw = e.target as Element | null;
    const hit = raw?.closest?.(COMBINED_SELECTOR) as HTMLElement | null;
    if (!hit) {
      if (activeTarget || activeSurface) clearActive();
      pendingTarget = null;
      return;
    }
    scheduleUpdate(hit, e.clientX, e.clientY);
  };

  const onPointerOut = (e: PointerEvent) => {
    if (!e.relatedTarget) {
      pendingTarget = null;
      clearActive();
      return;
    }
    const related = e.relatedTarget as Element | null;
    if (activeTarget && !activeTarget.contains(related)) {
      resetTiltVars(activeTarget);
      activeTarget = null;
    }
    if (activeSurface && !activeSurface.contains(related)) {
      resetTiltVars(activeSurface);
      activeSurface = null;
    }
  };

  const onPointerDown = () => {
    if (activeTarget) {
      activeTarget.dataset.tiltPressed = 'true';
    }
  };

  const onPointerUp = () => {
    if (activeTarget) {
      delete activeTarget.dataset.tiltPressed;
    }
  };

  const onWindowBlur = () => {
    pendingTarget = null;
    clearActive();
  };

  document.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('pointerout', onPointerOut, { passive: true });
  document.addEventListener('pointerdown', onPointerDown, { passive: true });
  document.addEventListener('pointerup', onPointerUp, { passive: true });
  document.addEventListener('pointercancel', onPointerUp, { passive: true });
  window.addEventListener('blur', onWindowBlur);

  return () => {
    if (rafId) window.cancelAnimationFrame(rafId);
    document.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerout', onPointerOut);
    document.removeEventListener('pointerdown', onPointerDown);
    document.removeEventListener('pointerup', onPointerUp);
    document.removeEventListener('pointercancel', onPointerUp);
    window.removeEventListener('blur', onWindowBlur);
    clearActive();
  };
}
