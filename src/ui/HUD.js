export function formatLapTime(sec, allowZero = false) {
  if (sec === undefined || sec === null || !isFinite(sec) || sec < 0 || (!allowZero && sec === 0)) {
    return '--:--.---';
  }
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  const whole = Math.floor(rem);
  const ms = Math.floor((rem - whole) * 1000);
  return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

export class HUD {
  constructor() {
    this.root = document.getElementById('hud-overlay');
    this.posEl = document.getElementById('hud-pos');
    this.totalCarsEl = document.getElementById('hud-total-cars');
    this.lapEl = document.getElementById('hud-lap');
    this.totalLapsEl = document.getElementById('hud-total-laps');
    this.currLapEl = document.getElementById('hud-curr-lap');
    this.bestLapEl = document.getElementById('hud-best-lap');
    this.secEls = [
      document.getElementById('hud-s1'),
      document.getElementById('hud-s2'),
      document.getElementById('hud-s3'),
    ];
    this.camNameEl = document.getElementById('hud-cam-name');
    this.lineBtn = document.getElementById('hud-line-btn');
    this.leaderboardEl = document.getElementById('hud-leaderboard');

    this.lightsBanner = document.getElementById('start-lights-banner');
    this.lightDots = Array.from(this.lightsBanner.querySelectorAll('.light-dot'));
    this.lightsText = document.getElementById('start-lights-text');
    this.toastEl = document.getElementById('hud-toast');
    this.toastTimer = null;

    this.minimapCanvas = document.getElementById('minimap-canvas');
    this.minimapCtx = this.minimapCanvas.getContext('2d');
    this.cachedTrackId = null;
    this.mapTransform = null;

    this.draftBadge = document.getElementById('draft-badge');
    this.shiftLeds = Array.from(document.getElementById('shift-leds').children);
    this.arcFill = document.getElementById('rpm-arc-fill');
    this.arcLen = 220;
    this.arcFill.style.strokeDasharray = String(this.arcLen);

    this.gearEl = document.getElementById('hud-gear');
    this.speedEl = document.getElementById('hud-speed');
    this.barBrake = document.getElementById('bar-brake');
    this.barThrottle = document.getElementById('bar-throttle');
    this.flagTcs = document.getElementById('flag-tcs');
    this.flagAbs = document.getElementById('flag-abs');
    this.flagGear = document.getElementById('flag-gear');
  }

  show() {
    this.root.classList.remove('hidden');
  }

  hide() {
    this.root.classList.add('hidden');
    this.lightsBanner.classList.add('hidden');
  }

  showToast(msg) {
    this.toastEl.textContent = msg;
    this.toastEl.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.toastEl.classList.add('hidden');
    }, 2000);
  }

  updateCountdown(litCount, isGo) {
    this.lightsBanner.classList.remove('hidden');
    if (isGo) {
      this.lightDots.forEach((d) => {
        d.classList.remove('lit');
        d.classList.add('green');
      });
      this.lightsText.textContent = 'LARGADA!';
      setTimeout(() => {
        this.lightsBanner.classList.add('hidden');
        this.lightDots.forEach((d) => d.classList.remove('green'));
      }, 1100);
    } else {
      this.lightDots.forEach((d, idx) => {
        d.classList.remove('green');
        d.classList.toggle('lit', idx < litCount);
      });
      this.lightsText.textContent = litCount === 0 ? 'PREPARE-SE NO GRID' : 'ATENÇÃO...';
    }
  }

  update(data) {
    const { player, standings, track, raceElapsed, totalLaps, raceStarted, cameraName, racingLineEnabled } = data;
    const p = player.physics;

    if (this.lineBtn && racingLineEnabled !== undefined) {
      this.lineBtn.classList.toggle('active', Boolean(racingLineEnabled));
    }

    const playerRank = standings.findIndex((r) => r.isPlayer) + 1;
    this.posEl.textContent = `P${playerRank}`;
    this.totalCarsEl.textContent = `/${standings.length}`;
    this.lapEl.textContent = String(Math.max(1, Math.min(totalLaps, p.lap || 1)));
    this.totalLapsEl.textContent = `/${totalLaps}`;
    this.camNameEl.textContent = cameraName;

    const currLap = raceStarted && p.lap >= 1 ? raceElapsed - p.currentLapStart : 0;
    this.currLapEl.textContent = formatLapTime(currLap, raceStarted);
    this.bestLapEl.textContent = formatLapTime(p.bestLapTime);

    for (let i = 0; i < 3; i++) {
      const st = p.sectorTimes[i];
      this.secEls[i].textContent = st > 0 ? `S${i + 1} ${st.toFixed(1)}` : `S${i + 1} --.-`;
      this.secEls[i].classList.toggle('good', st > 0 && st <= p.bestSectors[i] + 0.001);
    }

    // Leaderboard (top 8)
    const maxRows = Math.min(standings.length, 8);
    let lbHtml = '';
    for (let i = 0; i < maxRows; i++) {
      const r = standings[i];
      lbHtml += `<div class="lb-row ${r.isPlayer ? 'player' : ''}">
        <span class="lb-pos">P${i + 1}</span>
        <span class="lb-dot" style="background:${r.color}"></span>
        <span class="lb-name">${r.name}</span>
      </div>`;
    }
    this.leaderboardEl.innerHTML = lbHtml;

    // Tachometer & Telemetry
    this.gearEl.textContent = p.gear === -1 ? 'R' : p.gear === 0 ? 'N' : String(p.gear);
    this.speedEl.textContent = String(Math.round(p.speedKmh));

    const rpmRatio = Math.max(0, Math.min(1, p.rpm / p.p.redlineRpm));
    this.arcFill.style.strokeDashoffset = String(this.arcLen * (1 - rpmRatio));
    this.arcFill.style.stroke = rpmRatio > 0.9 ? '#ef4444' : rpmRatio > 0.76 ? '#facc15' : '#38bdf8';

    const litLeds = Math.round(rpmRatio * 10);
    this.shiftLeds.forEach((led, idx) => {
      led.className = '';
      if (idx < litLeds) {
        led.className = idx >= 8 ? 'r' : idx >= 5 ? 'y' : 'g';
      }
    });

    this.barThrottle.style.width = `${Math.round(p.throttle * 100)}%`;
    this.barBrake.style.width = `${Math.round(p.brake * 100)}%`;

    this.flagTcs.className = `flag ${p.tcsEnabled ? 'on' : ''} ${p.tcsActive ? 'triggered' : ''}`;
    this.flagAbs.className = `flag ${p.absEnabled ? 'on' : ''} ${p.absActive ? 'triggered' : ''}`;
    this.flagGear.textContent = p.autoGear ? 'AUTO' : 'MAN';
    this.flagGear.className = `flag ${p.autoGear ? 'on' : ''}`;

    this.draftBadge.classList.toggle('hidden', p.draftFactor < 0.2);

    this._drawMinimap(track, standings);
  }

  _drawMinimap(track, standings) {
    const ctx = this.minimapCtx;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;

    if (this.cachedTrackId !== track.config.id) {
      this.cachedTrackId = track.config.id;
      const b = track.bounds;
      const pad = 16;
      const spanX = b.maxX - b.minX || 1;
      const spanZ = b.maxZ - b.minZ || 1;
      const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);
      const offsetX = (w - spanX * scale) * 0.5 - b.minX * scale;
      const offsetY = (h - spanZ * scale) * 0.5 - b.minZ * scale;
      this.mapTransform = { scale, offsetX, offsetY };
    }

    const { scale, offsetX, offsetY } = this.mapTransform;
    ctx.clearRect(0, 0, w, h);

    // Track loop
    ctx.beginPath();
    for (let i = 0; i < track.samples.length; i += 6) {
      const pt = track.samples[i].pos;
      const x = pt.x * scale + offsetX;
      const y = pt.z * scale + offsetY;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 5;
    ctx.stroke();

    // Start line dot
    const s0 = track.samples[0].pos;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(s0.x * scale + offsetX - 3, s0.z * scale + offsetY - 3, 6, 6);

    // Cars
    for (const r of standings) {
      const pt = r.physics.pos;
      const x = pt.x * scale + offsetX;
      const y = pt.z * scale + offsetY;
      ctx.beginPath();
      ctx.arc(x, y, r.isPlayer ? 5 : 3.2, 0, Math.PI * 2);
      ctx.fillStyle = r.isPlayer ? '#e11d48' : r.color;
      ctx.fill();
      if (r.isPlayer) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }
  }
}
