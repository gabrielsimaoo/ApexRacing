import './styles/main.css';
import { GameEngine } from './engine/GameEngine.js';
import { HUD, formatLapTime } from './ui/HUD.js';
import { Menu } from './ui/Menu.js';

const canvas = document.getElementById('game-canvas');
const pauseModal = document.getElementById('pause-modal');
const resultsModal = document.getElementById('results-modal');
const resTitle = document.getElementById('res-title');
const resTable = document.getElementById('res-table');

let lastRaceOptions = null;

const hud = new HUD();
const engine = new GameEngine(canvas, {
  onCountdown(litCount, isGo) {
    hud.updateCountdown(litCount, isGo);
  },
  onTelemetry(data) {
    hud.update(data);
  },
  onToast(msg) {
    hud.showToast(msg);
  },
  onPauseChange(paused) {
    pauseModal.classList.toggle('hidden', !paused);
  },
  onRaceFinish(standings) {
    const playerRank = standings.findIndex((r) => r.isPlayer) + 1;
    resTitle.textContent =
      playerRank === 1
        ? 'P1 — VITÓRIA HISTÓRICA!'
        : playerRank <= 3
        ? `P${playerRank} — PÓDIO CONQUISTADO!`
        : `P${playerRank} — CORRIDA CONCLUÍDA`;

    resTable.innerHTML = standings
      .map((r, idx) => {
        const timeStr = r.physics.finished
          ? formatLapTime(r.physics.finishTime)
          : 'Em pista';
        const bestStr = r.physics.bestLapTime
          ? formatLapTime(r.physics.bestLapTime)
          : '--:--.---';
        return `<div class="res-row ${r.isPlayer ? 'player' : ''}">
          <strong>P${idx + 1}</strong>
          <span class="lb-dot" style="background:${r.color}"></span>
          <span>${r.name} <small style="color:#94a3b8">(${r.carName})</small></span>
          <span style="font-family:var(--font-display);font-size:12px">${timeStr}</span>
          <span style="font-family:var(--font-display);font-size:12px;color:#c084fc">${bestStr}</span>
        </div>`;
      })
      .join('');

    resultsModal.classList.remove('hidden');
  },
});

const menu = new Menu({
  onCarSelect(car) {
    engine.setShowcaseCar(car);
  },
  onStartRace(options) {
    lastRaceOptions = options;
    menu.hide();
    resultsModal.classList.add('hidden');
    pauseModal.classList.add('hidden');
    hud.show();
    engine.startRace(options);
  },
});

// HUD & Modal buttons
const lookBackBtn = document.getElementById('hud-lookback-btn');
const setLookBackHold = (active) => {
  engine.lookBackHeld = active;
  lookBackBtn.classList.toggle('active', active);
};
lookBackBtn.addEventListener('pointerdown', () => setLookBackHold(true));
lookBackBtn.addEventListener('pointerup', () => setLookBackHold(false));
lookBackBtn.addEventListener('pointerleave', () => setLookBackHold(false));
lookBackBtn.addEventListener('pointercancel', () => setLookBackHold(false));

document.getElementById('hud-line-btn')?.addEventListener('click', () => engine.toggleRacingLine());
document.getElementById('hud-cam-btn').addEventListener('click', () => engine.cycleCamera());
document.getElementById('hud-mute-btn').addEventListener('click', (e) => {
  const muted = engine.toggleMute();
  e.currentTarget.textContent = muted ? '🔇' : '🔊';
});
document.getElementById('hud-pause-btn').addEventListener('click', () => engine.pauseRace());

document.getElementById('btn-resume').addEventListener('click', () => engine.resumeRace());
document.getElementById('btn-restart').addEventListener('click', () => {
  if (lastRaceOptions) {
    pauseModal.classList.add('hidden');
    hud.show();
    engine.startRace(lastRaceOptions);
  }
});

const exitToGarage = () => {
  pauseModal.classList.add('hidden');
  resultsModal.classList.add('hidden');
  hud.hide();
  engine.returnToMenu();
  engine.setShowcaseCar(menu.selectedCar);
  menu.show();
};

document.getElementById('btn-exit-menu').addEventListener('click', exitToGarage);
document.getElementById('btn-back-garage').addEventListener('click', exitToGarage);
document.getElementById('btn-race-again').addEventListener('click', () => {
  if (lastRaceOptions) {
    resultsModal.classList.add('hidden');
    hud.show();
    engine.startRace(lastRaceOptions);
  }
});

menu.show();
