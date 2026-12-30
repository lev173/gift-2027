export class HudController {
  private stageEl: HTMLElement;
  private gyroEl: HTMLElement;
  private dotEl: HTMLElement;
  private hintEl: HTMLElement;
  private igniteBtn: HTMLButtonElement;
  private audioBtn: HTMLButtonElement;
  private cardEl: HTMLElement;

  constructor(
    root: HTMLElement,
    onIgnite: () => void,
    onToggleAudio: () => void
  ) {
    root.innerHTML = `
      <canvas id="gl"></canvas>
      <div class="letterbox top"></div>
      <div class="letterbox bot"></div>
      <div class="stage" data-stage>ACT I // GRAVITY FIELD</div>
      <div class="hud">
        <div class="top-bar">
          <div class="chip"><span class="dot" data-dot></span><span data-gyro>GYRO: STANDBY</span></div>
          <button class="pill" data-audio type="button">AUDIO: ON</button>
        </div>
        <div class="controls">
          <button class="cta" data-ignite type="button">Зажечь 2027</button>
          <div class="hint" data-hint>Наклони iPhone или проведи пальцем — вихрь пересчитывается в GPU</div>
        </div>
      </div>
      <div class="final-card" data-card>
        <div class="eyebrow">Signal Unlocked</div>
        <h1>2027</h1>
        <p>С Новым годом. Я люблю тебя — пусть этот год принесёт нам свет, тепло и нашу первую встречу.</p>
      </div>
    `;

    this.stageEl = root.querySelector('[data-stage]')!;
    this.gyroEl = root.querySelector('[data-gyro]')!;
    this.dotEl = root.querySelector('[data-dot]')!;
    this.hintEl = root.querySelector('[data-hint]')!;
    this.igniteBtn = root.querySelector('[data-ignite]')!;
    this.audioBtn = root.querySelector('[data-audio]')!;
    this.cardEl = root.querySelector('[data-card]')!;

    this.igniteBtn.addEventListener('click', onIgnite);
    this.audioBtn.addEventListener('click', onToggleAudio);
  }

  setGyroStatus(status: string): void {
    this.gyroEl.textContent = `GYRO: ${status}`;
    this.dotEl.className =
      'dot' + (status === 'ACTIVE' ? ' ok' : status === 'STANDBY' ? '' : ' warn');
  }

  setAudioLabel(enabled: boolean): void {
    this.audioBtn.textContent = enabled ? 'AUDIO: ON' : 'AUDIO: OFF';
  }

  setIgniteLabel(running: boolean): void {
    this.igniteBtn.textContent = running ? 'Вернуть поле' : 'Зажечь 2027';
  }

  setScene(label: string, hint: string, cinema: boolean, showCard: boolean): void {
    this.stageEl.textContent = label;
    this.hintEl.textContent = hint;
    document.body.classList.toggle('cinema', cinema);
    this.cardEl.classList.toggle('visible', showCard);
  }
}