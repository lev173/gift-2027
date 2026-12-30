import { AudioEngine } from './audio/AudioEngine';
import { DirectorTimeline, type ActCue } from './director/timeline';
import { GPGPUPipeline } from './engine/GPGPUPipeline';
import { SCENES } from './scenes/acts';
import { GyroBridge } from './sensors/GyroBridge';
import { HudController } from './ui/HudController';

const style = document.createElement('style');
style.textContent = `
  :root { --bg:#04030a; --ink:#f7f5ff; --muted:rgba(247,245,255,.66); --glass:rgba(11,10,24,.56); --border:rgba(255,255,255,.16); }
  * { box-sizing:border-box; -webkit-tap-highlight-color:transparent; user-select:none; }
  html,body,#app { margin:0; width:100%; height:100%; overflow:hidden; background:var(--bg); color:var(--ink); font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","Segoe UI",Roboto,sans-serif; touch-action:none; }
  #gl { position:fixed; inset:0; width:100%; height:100%; display:block; }
  .letterbox { position:fixed; left:0; right:0; height:0; background:#000; z-index:2; pointer-events:none; transition:height .9s cubic-bezier(.22,1,.36,1); }
  .letterbox.top{top:0} .letterbox.bot{bottom:0} body.cinema .letterbox{height:clamp(22px,5vh,50px)}
  .hud { position:fixed; inset:0; pointer-events:none; z-index:4; display:flex; flex-direction:column; justify-content:space-between; padding:max(18px,env(safe-area-inset-top)) 18px max(24px,env(safe-area-inset-bottom)); }
  .top-bar { display:flex; justify-content:space-between; align-items:center; gap:10px; }
  .chip,.pill { display:inline-flex; align-items:center; gap:8px; background:var(--glass); border:1px solid var(--border); backdrop-filter:blur(18px); -webkit-backdrop-filter:blur(18px); border-radius:999px; padding:8px 14px; font-size:11px; letter-spacing:.14em; text-transform:uppercase; color:var(--muted); }
  .pill { pointer-events:auto; color:var(--ink); cursor:pointer; }
  .dot { width:7px; height:7px; border-radius:50%; background:#94a3b8; }
  .dot.ok { background:#38bdf8; box-shadow:0 0 12px #38bdf8; } .dot.warn { background:#fb7185; box-shadow:0 0 12px #fb7185; }
  .stage { position:fixed; left:50%; top:max(68px,calc(env(safe-area-inset-top)+46px)); transform:translateX(-50%); z-index:4; pointer-events:none; font-size:11px; letter-spacing:.28em; text-transform:uppercase; color:rgba(247,245,255,.55); }
  .controls { display:flex; flex-direction:column; align-items:center; gap:10px; }
  .cta { pointer-events:auto; cursor:pointer; border:1px solid rgba(255,255,255,.28); background:linear-gradient(135deg,rgba(168,85,247,.5),rgba(56,189,248,.35)); backdrop-filter:blur(18px); -webkit-backdrop-filter:blur(18px); color:#fff; font-size:15px; font-weight:600; letter-spacing:.1em; padding:15px 32px; border-radius:999px; box-shadow:0 0 46px rgba(168,85,247,.42); }
  .hint { font-size:12px; color:var(--muted); text-align:center; }
  .final-card { position:fixed; left:50%; bottom:max(106px,calc(env(safe-area-inset-bottom)+82px)); transform:translateX(-50%) translateY(24px); width:min(92vw,440px); padding:18px 22px; border-radius:24px; background:linear-gradient(160deg,rgba(22,16,44,.74),rgba(9,12,26,.64)); border:1px solid rgba(255,255,255,.18); backdrop-filter:blur(22px); -webkit-backdrop-filter:blur(22px); text-align:center; opacity:0; pointer-events:none; z-index:5; transition:opacity 1.1s ease,transform 1.1s cubic-bezier(.22,1,.36,1); }
  .final-card.visible { opacity:1; transform:translateX(-50%) translateY(0); }
  .final-card .eyebrow { font-size:11px; letter-spacing:.25em; text-transform:uppercase; color:#e9d5ff; margin-bottom:6px; }
  .final-card h1 { margin:0 0 8px; font-size:clamp(32px,8.5vw,46px); letter-spacing:.08em; line-height:1.05; background:linear-gradient(120deg,#fff 0%,#f0abfc 50%,#7dd3fc 100%); -webkit-background-clip:text; background-clip:text; color:transparent; }
  .final-card p { margin:0; font-size:clamp(14.5px,4vw,17px); line-height:1.55; color:rgba(247,245,255,.92); }
`;
document.head.appendChild(style);

const app = document.getElementById('app')!;
const audio = new AudioEngine();
const gyro = new GyroBridge();
const timeline = new DirectorTimeline();
let countdownTimers: number[] = [];

const hud = new HudController(
  app,
  async () => {
    audio.ensure();
    const status = await gyro.requestFromGesture();
    hud.setGyroStatus(status);

    if (timeline.isRunning()) {
      clearCountdown();
      timeline.stop();
      engine.mode = SCENES.field.mode;
      hud.setIgniteLabel(false);
      hud.setScene(SCENES.field.label, SCENES.field.hint, false, false);
      return;
    }

    hud.setIgniteLabel(true);
    timeline.start((cue: ActCue) => applyCue(cue));
  },
  () => {
    const on = audio.toggle();
    hud.setAudioLabel(on);
  }
);

const canvas = document.getElementById('gl') as HTMLCanvasElement;
const engine = new GPGPUPipeline(canvas);

function clearCountdown(): void {
  countdownTimers.forEach((id) => clearTimeout(id));
  countdownTimers = [];
}

function applyCue(cue: ActCue): void {
  clearCountdown();
  const cfg = SCENES[cue.id];
  engine.mode = cfg.mode;
  hud.setScene(cfg.label, cfg.hint, cfg.cinema, cfg.showCard);
  audio.hit(cfg.freq, 0.06, 1.7);

  if (cue.id === 'countdown') {
    engine.mode = 1;
    engine.setTextTarget('3', 190);
    countdownTimers.push(window.setTimeout(() => { engine.mode = 2; engine.setTextTarget('2', 190); audio.hit(493.88, 0.05, 1.1); }, 1050));
    countdownTimers.push(window.setTimeout(() => { engine.mode = 3; engine.setTextTarget('1', 190); audio.hit(587.33, 0.05, 1.1); }, 2100));
  } else if (cue.id === 'ignition') {
    engine.impulse = 1.25;
    countdownTimers.push(window.setTimeout(() => (engine.impulse = 1.0), 650));
    countdownTimers.push(window.setTimeout(() => (engine.impulse = 0.85), 1350));
  } else if (cue.id === 'era2027') {
    engine.setTextTarget('2027', 136);
  } else if (cue.id === 'core') {
    engine.setHeartTarget();
  }
}

canvas.addEventListener('pointerdown', async (e) => {
  audio.ensure();
  const status = await gyro.requestFromGesture();
  hud.setGyroStatus(status);
  engine.pointer.x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
  engine.pointer.y = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
  engine.pointer.active = 1;
  engine.impulse = Math.max(engine.impulse, 0.75);
  audio.hit(392 + (e.clientX / Math.max(1, window.innerWidth)) * 440, 0.04, 1.0);
});

canvas.addEventListener('pointermove', (e) => {
  if (!engine.pointer.active) return;
  engine.pointer.x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
  engine.pointer.y = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
});

const releasePointer = () => { engine.pointer.active = 0; };
canvas.addEventListener('pointerup', releasePointer);
canvas.addEventListener('pointercancel', releasePointer);
window.addEventListener('resize', () => engine.resize());

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/gift-2027/sw.js').catch(() => {});
  });
}

let last = performance.now();
function loop(now: number): void {
  const dt = Math.min((now - last) / 1000, 0.033);
  last = now;
  gyro.update(0.07);
  engine.render(now * 0.001, dt, gyro.state.x, gyro.state.y);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);