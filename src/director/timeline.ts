export type ActId = 'boot' | 'field' | 'countdown' | 'ignition' | 'era2027' | 'core';

export interface ActCue {
  id: ActId;
  atMs: number;
  label: string;
  freq: number;
}

export const ACT_SEQUENCE: ActCue[] = [
  { id: 'field', atMs: 0, label: 'ACT I // GRAVITY FIELD', freq: 392 },
  { id: 'countdown', atMs: 2200, label: 'ACT II // T-MINUS 03', freq: 440 },
  { id: 'ignition', atMs: 5600, label: 'ACT III // SALVO', freq: 659.25 },
  { id: 'era2027', atMs: 8600, label: 'ACT IV // 2027', freq: 783.99 },
  { id: 'core', atMs: 11800, label: 'ACT V // SIGNAL CORE', freq: 880 }
];

export class DirectorTimeline {
  private timers: number[] = [];
  private running = false;

  start(onCue: (cue: ActCue) => void): void {
    this.stop();
    this.running = true;
    for (const cue of ACT_SEQUENCE) {
      const id = window.setTimeout(() => {
        if (!this.running) return;
        onCue(cue);
        if (cue.id === 'core') {
          localStorage.setItem('gift2027_unlocked_at', new Date().toISOString());
        }
      }, cue.atMs);
      this.timers.push(id);
    }
  }

  stop(): void {
    this.running = false;
    this.timers.forEach((id) => clearTimeout(id));
    this.timers = [];
  }

  isRunning(): boolean {
    return this.running;
  }
}