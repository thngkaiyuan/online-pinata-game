// ==========================================================================
// Motion & Accelerometer Controller (iOS 13+ Safari, iPadOS, Android & Keys)
// Handles tilt gravity + shake-to-whack with screen-orientation mapping
// ==========================================================================

export class MotionController {
  constructor({ onShake, onStatusChange }) {
    this.onShake = onShake || (() => {});
    this.onStatusChange = onStatusChange || (() => {});

    this.supported = typeof window !== 'undefined' &&
      ('DeviceMotionEvent' in window || 'DeviceOrientationEvent' in window);
    this.needsPermission = typeof DeviceMotionEvent !== 'undefined' &&
      typeof DeviceMotionEvent.requestPermission === 'function';

    this.enabled = false;
    this.hasSensorData = false;

    // Smoothed gravity tilt vector (-1..1) in screen coordinates
    this.tiltX = 0;
    this.tiltY = 0;

    // Keyboard fallback tilt (-1, 0, 1)
    this.keyLeft = false;
    this.keyRight = false;

    // High-pass filter state for devices without linear acceleration
    this._gravX = 0;
    this._gravY = 0;
    this._gravZ = 0;
    this._lastShakeMs = 0;

    this._boundMotion = (e) => this._handleMotion(e);
    this._boundOrientation = (e) => this._handleOrientation(e);

    this._setupKeyboardFallback();
  }

  _setupKeyboardFallback() {
    window.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.keyLeft = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.keyRight = true;
    });
    window.addEventListener('keyup', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.keyLeft = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.keyRight = false;
    });
  }

  /**
   * MUST be invoked directly inside a user tap/click handler on iOS 13+!
   */
  requestPermissionFromGesture() {
    if (!this.supported) {
      this.enabled = false;
      this.onStatusChange(false, 'Motion sensors not available on this device — tap, swipe or use arrow keys!');
      return Promise.resolve(false);
    }

    if (this.needsPermission) {
      // Call requestPermission synchronously in the gesture stack!
      const motionReq = DeviceMotionEvent.requestPermission();
      const orientReq = (typeof DeviceOrientationEvent !== 'undefined' &&
        typeof DeviceOrientationEvent.requestPermission === 'function')
        ? DeviceOrientationEvent.requestPermission().catch(() => 'denied')
        : Promise.resolve('granted');

      return Promise.all([motionReq, orientReq])
        .then(([motionState]) => {
          if (motionState === 'granted') {
            this.enable();
            this.onStatusChange(true, '📱 Tilt & Shake ON! Tilt to swing, shake to whack!');
            return true;
          }
          this.disable();
          this.onStatusChange(false, 'Motion off — tap or swipe anytime to play!');
          return false;
        })
        .catch(() => {
          this.disable();
          this.onStatusChange(false, 'Motion requires HTTPS on iOS — tap or swipe to play!');
          return false;
        });
    }

    // Non-iOS or browsers without permission gate
    this.enable();
    return Promise.resolve(true);
  }

  enable() {
    if (this.enabled || !this.supported) return;
    this.enabled = true;
    window.addEventListener('devicemotion', this._boundMotion, { passive: true });
    window.addEventListener('deviceorientation', this._boundOrientation, { passive: true });
    this.onStatusChange(true, null);
  }

  disable() {
    if (!this.enabled) return;
    this.enabled = false;
    window.removeEventListener('devicemotion', this._boundMotion);
    window.removeEventListener('deviceorientation', this._boundOrientation);
    this.tiltX = 0;
    this.tiltY = 0;
    this.onStatusChange(false, null);
  }

  toggleFromGesture() {
    if (this.enabled) {
      this.disable();
      this.onStatusChange(false, '📱 Motion controls paused');
      return Promise.resolve(false);
    }
    return this.requestPermissionFromGesture();
  }

  _getScreenAngle() {
    if (screen.orientation && typeof screen.orientation.angle === 'number') {
      return screen.orientation.angle;
    }
    if (typeof window.orientation === 'number') {
      return window.orientation;
    }
    return 0;
  }

  _mapAxesToScreen(ax, ay) {
    const angle = ((this._getScreenAngle() % 360) + 360) % 360;
    if (angle === 90) {
      // Landscape-left (home button / indicator on right)
      return { x: -ay, y: ax };
    }
    if (angle === 270) {
      // Landscape-right
      return { x: ay, y: -ax };
    }
    if (angle === 180) {
      return { x: -ax, y: -ay };
    }
    // Portrait (0 deg)
    return { x: ax, y: ay };
  }

  _handleMotion(e) {
    if (!this.enabled) return;
    const accG = e.accelerationIncludingGravity;
    const acc = e.acceleration;

    // 1. Update gravity tilt from accelerationIncludingGravity
    if (accG && (accG.x !== null || accG.y !== null)) {
      this.hasSensorData = true;
      const gx = accG.x || 0;
      const gy = accG.y || 0;
      const gz = accG.z || 0;

      // Normalize to -1..1 (~9.81 m/s^2)
      const mapped = this._mapAxesToScreen(gx, gy);
      // On iOS Safari, tilting right makes +x negative or positive depending on platform.
      // Use consistent sign: tilting top-right edge down yields +tiltX.
      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      const rawTiltX = Math.max(-1, Math.min(1, (isIOS ? mapped.x : -mapped.x) / 7.2));
      const rawTiltY = Math.max(-1, Math.min(1, mapped.y / 9.8));

      this.tiltX += (rawTiltX - this.tiltX) * 0.18;
      this.tiltY += (rawTiltY - this.tiltY) * 0.18;

      // High-pass filter gravity for shake fallback
      const alpha = 0.8;
      this._gravX = alpha * this._gravX + (1 - alpha) * gx;
      this._gravY = alpha * this._gravY + (1 - alpha) * gy;
      this._gravZ = alpha * this._gravZ + (1 - alpha) * gz;
    }

    // 2. Detect playful Shake / Swing-to-Whack!
    let lx = 0;
    let ly = 0;
    let lz = 0;
    if (acc && (acc.x !== null || acc.y !== null || acc.z !== null)) {
      lx = acc.x || 0;
      ly = acc.y || 0;
      lz = acc.z || 0;
    } else if (accG && accG.x !== null) {
      lx = (accG.x || 0) - this._gravX;
      ly = (accG.y || 0) - this._gravY;
      lz = (accG.z || 0) - this._gravZ;
    }

    const mag = Math.hypot(lx, ly, lz);
    const now = performance.now();
    // 13.5 m/s^2 is fun & easy for kids shaking an iPad/iPhone without false triggers
    if (mag > 13.5 && now - this._lastShakeMs > 260) {
      this._lastShakeMs = now;
      const strength = Math.max(0.6, Math.min(1.6, (mag - 9) / 14));
      const mappedShake = this._mapAxesToScreen(lx, ly);
      const dirX = mappedShake.x >= 0 ? 1 : -1;
      this.onShake(strength, dirX);
    }
  }

  _handleOrientation(e) {
    if (!this.enabled || this.hasSensorData) return;
    // Fallback if only deviceorientation provides gamma/beta
    if (typeof e.gamma === 'number') {
      const mapped = this._mapAxesToScreen(e.gamma, e.beta || 0);
      const target = Math.max(-1, Math.min(1, mapped.x / 40));
      this.tiltX += (target - this.tiltX) * 0.16;
    }
  }

  getTiltX() {
    let keyTilt = 0;
    if (this.keyLeft) keyTilt -= 0.85;
    if (this.keyRight) keyTilt += 0.85;
    if (keyTilt !== 0) return keyTilt;
    return this.enabled ? this.tiltX : 0;
  }
}
