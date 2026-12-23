// Mobile Support & Touch Handling
import { gameState } from './game-state.js';

export class MobileSupport {
  constructor(canvas, camera) {
    this.canvas = canvas;
    this.camera = camera;
    this.isMobile = this.detectMobile();
    this.touchHandlersAttached = false;
    this.lastPinchDistance = null;
    this.lastPanCenter = null;
    this.pinchSensitivity = 0.8;
    this.compactBreakpoint = 430;
    this.landscapeBreakpoint = 900;
    this.cleanupCallbacks = [];

    this.init();
  }

  detectMobile() {
    return (
      /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
      (window.matchMedia && window.matchMedia('(max-width: 768px)').matches) ||
      'ontouchstart' in window
    );
  }

  init() {
    this.applyMobileStyles();
  }

  noteCameraOverride(durationMs = 6000) {
    gameState.autoDirectorOverrideUntil = performance.now() + durationMs;
    this.camera?.setUserOverride?.(true);
  }

  registerListener(target, eventName, handler, options) {
    target.addEventListener(eventName, handler, options);
    this.cleanupCallbacks.push(() => target.removeEventListener(eventName, handler, options));
  }

  ensureTouchHandlers() {
    if (this.touchHandlersAttached) return;
    this.touchHandlersAttached = true;
    this.registerListener(this.canvas, 'touchstart', e => this.handleTouchStart(e), { passive: false });
    this.registerListener(this.canvas, 'touchmove', e => this.handleTouchMove(e), { passive: false });
    this.registerListener(this.canvas, 'touchend', e => this.handleTouchEnd(e), { passive: false });
    this.registerListener(this.canvas, 'touchcancel', e => this.handleTouchEnd(e), { passive: false });
  }

  applyMobileStyles() {
    // Adjust viewport for better mobile experience
    const viewport = document.querySelector('meta[name="viewport"]');
    if (viewport) {
      viewport.content = 'width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content';
    }

    // Stabilize viewport height to account for dynamic browser chrome
    const setViewportHeight = () => {
      const viewportHeight = window.visualViewport?.height || window.innerHeight;
      // A zero height is real — a backgrounded or not-yet-laid-out tab reports
      // it — but publishing it pins --vh at 0px, and every rule sized against
      // it silently collapses to its floor until the next resize corrects it.
      // Keep the last good value instead.
      if (!(viewportHeight > 0)) return;
      const vh = viewportHeight * 0.01;
      if (vh === this._lastVh) return;
      this._lastVh = vh;
      document.documentElement.style.setProperty('--vh', `${vh}px`);
    };

    const updateKeyboardOffset = () => {
      const visualViewport = window.visualViewport;
      const viewportHeight = visualViewport?.height || window.innerHeight;
      const viewportOffset = visualViewport?.offsetTop || 0;
      const offset = Math.max(0, window.innerHeight - viewportHeight - viewportOffset);
      if (offset === this._lastKeyboardOffset) return;
      this._lastKeyboardOffset = offset;
      document.documentElement.style.setProperty('--keyboard-offset', `${offset}px`);
      document.body.classList.toggle('keyboard-open', offset > 0);
    };

    const syncMobileLayoutProfile = () => {
      const wasMobile = this.isMobile;
      this.isMobile = this.detectMobile();

      const viewportWidth = window.visualViewport?.width || window.innerWidth;
      const viewportHeight = window.visualViewport?.height || window.innerHeight;
      // "Compact" is the short edge so portrait and landscape agree; landscape
      // is just wider-than-tall (the old 900px cap dropped every large phone).
      const shortEdge = Math.min(viewportWidth, viewportHeight);
      const isCompact = this.isMobile && shortEdge <= this.compactBreakpoint;
      const isLandscape = this.isMobile && viewportWidth > viewportHeight;

      document.body.classList.toggle('mobile-device', this.isMobile);
      document.body.classList.toggle('mobile-compact-ui', isCompact);
      document.body.classList.toggle('mobile-landscape-ui', isLandscape);

      this.canvas.style.touchAction = this.isMobile ? 'none' : '';

      if (this.isMobile) {
        this.ensureTouchHandlers();
      } else {
        this.lastPinchDistance = null;
        this.lastPanCenter = null;
        document.body.classList.remove('keyboard-open');
      }

      if (!wasMobile && this.isMobile) {
        console.debug('📱 Mobile layout detected - enabling touch controls');
      }

      if (wasMobile !== this.isMobile) {
        window.dispatchEvent(
          new CustomEvent('creature:mobile-layout-change', {
            detail: { active: this.isMobile }
          })
        );
      }
    };

    // Coalesce every viewport signal (window resize, orientationchange,
    // visualViewport resize/scroll) into one rAF pass. Previously each event
    // independently wrote CSS vars and toggled body classes, so URL-bar
    // movement during a scroll produced repeated identical DOM writes.
    let viewportSyncRaf = null;
    const runViewportSync = () => {
      viewportSyncRaf = null;
      setViewportHeight();
      updateKeyboardOffset();
      syncMobileLayoutProfile();
    };
    const scheduleViewportSync = () => {
      if (viewportSyncRaf !== null) return;
      viewportSyncRaf = requestAnimationFrame(runViewportSync);
    };

    setViewportHeight();
    updateKeyboardOffset();
    syncMobileLayoutProfile();
    this.registerListener(window, 'resize', scheduleViewportSync);
    this.registerListener(window, 'orientationchange', scheduleViewportSync);
    if (window.visualViewport) {
      this.registerListener(window.visualViewport, 'resize', scheduleViewportSync);
      this.registerListener(window.visualViewport, 'scroll', scheduleViewportSync);
    }

    this.registerListener(document, 'focusin', event => {
      if (!this.isMobile) return;
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      if (!target.matches('input, textarea, select')) return;
      setTimeout(() => {
        target.scrollIntoView({ block: 'center', behavior: 'smooth' });
        updateKeyboardOffset();
      }, 50);
    });

    this.registerListener(document, 'focusout', () => {
      if (!this.isMobile) return;
      setTimeout(() => updateKeyboardOffset(), 50);
    });
  }

  // Pointer events own all one-finger actions. Touch events own only the
  // two-finger camera gesture. Never synthesize a second tap, paint, or pan.
  handleTouchStart(e) {
    e.preventDefault();
    if (e.touches.length === 2) this.handlePinchStart(e.touches);
  }

  handleTouchMove(e) {
    e.preventDefault();
    if (e.touches.length === 2) this.handlePinchMove(e.touches);
  }

  handleTouchEnd(e) {
    e.preventDefault();
    // The remaining finger is part of the same gesture and must not act as
    // a new brush stroke or fire a tap on lift.
    if (e.touches.length < 2) {
      this.lastPinchDistance = null;
      this.lastPanCenter = null;
    }
    if (e.touches.length === 0) gameState.pinchActive = false;
  }

  handlePinchStart(touches) {
    gameState.pinchActive = true;
    const distance = Math.hypot(touches[1].clientX - touches[0].clientX, touches[1].clientY - touches[0].clientY);
    this.lastPinchDistance = distance;

    const centerX = (touches[0].clientX + touches[1].clientX) / 2;
    const centerY = (touches[0].clientY + touches[1].clientY) / 2;
    this.lastPanCenter = { x: centerX, y: centerY };
  }

  handlePinchMove(touches) {
    this.noteCameraOverride();
    this.camera.travel = null;
    const distance = Math.hypot(touches[1].clientX - touches[0].clientX, touches[1].clientY - touches[0].clientY);

    // Pan (two-finger drag)
    const centerX = (touches[0].clientX + touches[1].clientX) / 2;
    const centerY = (touches[0].clientY + touches[1].clientY) / 2;

    if (this.lastPinchDistance) {
      // Zoom
      const scale = distance / this.lastPinchDistance;
      const zoomFactor = 1 + (scale - 1) * this.pinchSensitivity;
      const zoomBefore = this.camera.targetZoom;
      const minZoom = this.camera.minZoom ?? 0.1;
      const maxZoom = this.camera.maxZoom ?? 3.0;
      const zoomAfter = Math.max(minZoom, Math.min(maxZoom, zoomBefore * zoomFactor));
      this.camera.targetZoom = zoomAfter;

      // Anchor the zoom to the point between the fingers. Scaling targetZoom
      // on its own zooms about the top-left of the view, so whatever the
      // player had pinched slid away from under them — the usual "zoom feels
      // wrong" complaint. Worked in target space so it survives the camera's
      // own smoothing toward those targets.
      if (zoomAfter !== zoomBefore && zoomBefore > 0 && zoomAfter > 0) {
        const rect = this.canvas?.getBoundingClientRect?.();
        // Camera stores its world center; screen offsets must be measured from
        // the viewport center, not the left/top edge, or the anchor maths pans
        // the world sideways while pinching.
        const anchorX = (this.lastPanCenter?.x ?? centerX) - (rect?.left ?? 0) - (rect?.width ?? 0) / 2;
        const anchorY = (this.lastPanCenter?.y ?? centerY) - (rect?.top ?? 0) - (rect?.height ?? 0) / 2;
        const worldX = anchorX / zoomBefore + this.camera.targetX;
        const worldY = anchorY / zoomBefore + this.camera.targetY;
        this.camera.targetX = worldX - anchorX / zoomAfter;
        this.camera.targetY = worldY - anchorY / zoomAfter;
      }
    }

    if (this.lastPanCenter) {
      const dx = centerX - this.lastPanCenter.x;
      const dy = centerY - this.lastPanCenter.y;

      // Pan in target space, like the zoom anchor above. This makes the
      // world stay under the moving midpoint while zoom is still smoothing.
      this.camera.targetX -= dx / this.camera.targetZoom;
      this.camera.targetY -= dy / this.camera.targetZoom;
    }
    this.camera._clampTargets?.();

    this.lastPinchDistance = distance;
    this.lastPanCenter = { x: centerX, y: centerY };
  }

  destroy() {
    while (this.cleanupCallbacks.length > 0) {
      const cleanup = this.cleanupCallbacks.pop();
      cleanup?.();
    }
  }
}
