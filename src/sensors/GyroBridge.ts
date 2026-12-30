export interface TiltState {
  x: number;
  y: number;
  tx: number;
  ty: number;
  status: 'STANDBY' | 'ACTIVE' | 'DENIED' | 'BLOCKED' | 'UNSUPPORTED';
}

export class GyroBridge {
  state: TiltState = { x: 0, y: 0, tx: 0, ty: 0, status: 'STANDBY' };
  private bound = false;

  private onOrientation = (e: DeviceOrientationEvent) => {
    if (e.gamma == null || e.beta == null) return;
    this.state.tx = Math.max(-1, Math.min(1, e.gamma / 28));
    this.state.ty = Math.max(-1, Math.min(1, (e.beta - 45) / 30));
  };

  async requestFromGesture(): Promise<TiltState['status']> {
    if (this.bound) return this.state.status;
    const DOE = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (!DOE) {
      this.state.status = 'UNSUPPORTED';
      return this.state.status;
    }
    try {
      if (typeof DOE.requestPermission === 'function') {
        const res = await DOE.requestPermission();
        if (res === 'granted') {
          window.addEventListener('deviceorientation', this.onOrientation, { passive: true });
          this.bound = true;
          this.state.status = 'ACTIVE';
          return this.state.status;
        }
        this.state.status = 'DENIED';
        return this.state.status;
      }
      window.addEventListener('deviceorientation', this.onOrientation, { passive: true });
      this.bound = true;
      this.state.status = 'ACTIVE';
      return this.state.status;
    } catch {
      this.state.status = 'BLOCKED';
      return this.state.status;
    }
  }

  update(alpha = 0.07): void {
    this.state.x += (this.state.tx - this.state.x) * alpha;
    this.state.y += (this.state.ty - this.state.y) * alpha;
  }
}