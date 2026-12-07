import { CARS } from '../data/cars.js';
import { TRACKS } from '../data/tracks.js';
import { formatLapTime } from './HUD.js';

export class Menu {
  constructor(callbacks) {
    this.callbacks = callbacks;
    this.overlay = document.getElementById('menu-overlay');
    this.carListEl = document.getElementById('car-list');
    this.carSpecsEl = document.getElementById('car-specs');
    this.trackListEl = document.getElementById('track-list');
    this.trackMetaEl = document.getElementById('track-meta');
    this.previewCanvas = document.getElementById('track-preview-canvas');
    this.bestLapBadge = document.getElementById('menu-best-lap');

    this.selectedCar = CARS[0];
    this.selectedTrack = TRACKS[0];
    this.options = {
      laps: 3,
      aiCount: 7,
      difficulty: 'pro',
      timeOfDay: 'day',
      tcs: true,
      abs: true,
      autoGear: true,
      racingLine: true,
    };

    this._renderCars();
    this._renderTracks();
    this._bindOptions();
    this._updateCarSpecs();
    this._updateTrackPreview();
  }

  show() {
    this.overlay.classList.remove('hidden');
    this._updateBestLapBadge();
  }

  hide() {
    this.overlay.classList.add('hidden');
  }

  _renderCars() {
    this.carListEl.innerHTML = '';
    for (const car of CARS) {
      const btn = document.createElement('button');
      btn.className = `select-card ${car.id === this.selectedCar.id ? 'active' : ''}`;
      btn.innerHTML = `
        <span class="swatch" style="background:${car.primaryColor}"></span>
        <div class="card-info">
          <strong>${car.name}</strong>
          <small>${car.manufacturer} • ${car.engineType}</small>
        </div>
      `;
      btn.addEventListener('click', () => {
        this.selectedCar = car;
        this._renderCars();
        this._updateCarSpecs();
        this.callbacks.onCarSelect?.(car);
      });
      this.carListEl.appendChild(btn);
    }
  }

  _updateCarSpecs() {
    const s = this.selectedCar.stats;
    const rows = [
      ['Vel. Máxima', s.topSpeed],
      ['Aceleração', s.acceleration],
      ['Aderência', s.handling],
      ['Frenagem', s.braking],
    ];
    this.carSpecsEl.innerHTML = rows
      .map(
        ([label, val]) => `
      <div class="spec-row">
        <span>${label}</span>
        <div class="spec-bar"><div class="spec-fill" style="width:${val}%"></div></div>
      </div>`
      )
      .join('');
  }

  _renderTracks() {
    this.trackListEl.innerHTML = '';
    for (const tr of TRACKS) {
      const btn = document.createElement('button');
      btn.className = `select-card ${tr.id === this.selectedTrack.id ? 'active' : ''}`;
      btn.innerHTML = `
        <span class="swatch" style="background:${tr.theme.nightMode ? '#fb923c' : '#38bdf8'}"></span>
        <div class="card-info">
          <strong>${tr.name}</strong>
          <small>${tr.country} • ${tr.lengthLabel} • ${tr.difficulty}</small>
        </div>
      `;
      btn.addEventListener('click', () => {
        this.selectedTrack = tr;
        this._renderTracks();
        this._updateTrackPreview();
      });
      this.trackListEl.appendChild(btn);
    }
  }

  _updateTrackPreview() {
    const tr = this.selectedTrack;
    this.trackMetaEl.innerHTML = `
      <strong>${tr.name}</strong>
      <div>Extensão: ${tr.lengthLabel}</div>
      <div>Curvas: ${tr.corners}</div>
      <div>${tr.subtitle}</div>
    `;
    this._updateBestLapBadge();

    // Draw miniature track outline
    const ctx = this.previewCanvas.getContext('2d');
    const w = this.previewCanvas.width;
    const h = this.previewCanvas.height;
    ctx.clearRect(0, 0, w, h);

    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, , z] of tr.points) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }
    const pad = 18;
    const scale = Math.min((w - pad * 2) / (maxX - minX), (h - pad * 2) / (maxZ - minZ));
    const ox = (w - (maxX - minX) * scale) * 0.5 - minX * scale;
    const oy = (h - (maxZ - minZ) * scale) * 0.5 - minZ * scale;

    ctx.beginPath();
    tr.points.forEach(([x, , z], idx) => {
      const px = x * scale + ox;
      const py = z * scale + oy;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Start marker
    const [sx, , sz] = tr.points[0];
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.arc(sx * scale + ox, sz * scale + oy, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  _updateBestLapBadge() {
    let best = 0;
    try {
      best = parseFloat(localStorage.getItem(`apex_gt_best_${this.selectedTrack.id}`) || '0');
    } catch {
      best = 0;
    }
    this.bestLapBadge.innerHTML = `RECORDE DA PISTA: <strong>${formatLapTime(best)}</strong>`;
  }

  _bindOptions() {
    document.querySelectorAll('.seg-group').forEach((grp) => {
      const key = grp.dataset.opt;
      grp.querySelectorAll('button').forEach((btn) => {
        btn.addEventListener('click', () => {
          grp.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          const v = btn.dataset.val;
          this.options[key] = (key === 'difficulty' || key === 'timeOfDay') ? v : Number(v);
        });
      });
    });

    const tcsBtn = document.getElementById('toggle-tcs');
    tcsBtn.addEventListener('click', () => {
      this.options.tcs = !this.options.tcs;
      tcsBtn.classList.toggle('active', this.options.tcs);
      tcsBtn.textContent = `TCS: ${this.options.tcs ? 'ON' : 'OFF'}`;
    });

    const absBtn = document.getElementById('toggle-abs');
    absBtn.addEventListener('click', () => {
      this.options.abs = !this.options.abs;
      absBtn.classList.toggle('active', this.options.abs);
      absBtn.textContent = `ABS: ${this.options.abs ? 'ON' : 'OFF'}`;
    });

    const gearBtn = document.getElementById('toggle-gear');
    gearBtn.addEventListener('click', () => {
      this.options.autoGear = !this.options.autoGear;
      gearBtn.classList.toggle('active', this.options.autoGear);
      gearBtn.textContent = `Câmbio: ${this.options.autoGear ? 'AUTO' : 'MANUAL'}`;
    });

    const lineBtn = document.getElementById('toggle-line');
    if (lineBtn) {
      lineBtn.addEventListener('click', () => {
        this.options.racingLine = !this.options.racingLine;
        lineBtn.classList.toggle('active', this.options.racingLine);
        lineBtn.textContent = `Traçado: ${this.options.racingLine ? 'ON' : 'OFF'}`;
      });
    }

    document.getElementById('start-race-btn').addEventListener('click', () => {
      this.callbacks.onStartRace?.({
        carConfig: this.selectedCar,
        trackConfig: this.selectedTrack,
        ...this.options,
      });
    });
  }
}
