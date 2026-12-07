import * as THREE from 'three';
import { CARS, AI_LIVERIES } from '../data/cars.js';
import { TRACKS } from '../data/tracks.js';
import { Track } from './Track.js';
import { CarPhysics } from './CarPhysics.js';
import { CarModel } from './CarModel.js';
import { AIController } from './AIController.js';
import { AudioEngine } from './AudioEngine.js';
import { SkidMarks } from './SkidMarks.js';

function createSkyDome(topHex, horizonHex) {
  const geo = new THREE.SphereGeometry(1400, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(topHex) },
      horizonColor: { value: new THREE.Color(horizonHex) },
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      varying vec3 vWorldPosition;
      void main() {
        float h = normalize(vWorldPosition).y;
        float t = pow(max(h, 0.0), 0.55);
        gl_FragColor = vec4(mix(horizonColor, topColor, t), 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

function createEnvMap(renderer, mode = 'studio') {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();

  if (mode === 'studio') {
    envScene.background = new THREE.Color('#0c1220');
    const stripMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const warmMat = new THREE.MeshBasicMaterial({ color: '#ffedd5' });
    const coolMat = new THREE.MeshBasicMaterial({ color: '#bae6fd' });

    // Overhead automotive showroom light strips
    const top1 = new THREE.Mesh(new THREE.PlaneGeometry(18, 3.2), stripMat);
    top1.position.set(0, 10, 0);
    top1.rotation.x = Math.PI / 2;
    const top2 = new THREE.Mesh(new THREE.PlaneGeometry(16, 2.2), warmMat);
    top2.position.set(-7, 8, 5);
    top2.lookAt(0, 0, 0);
    const top3 = new THREE.Mesh(new THREE.PlaneGeometry(16, 2.2), coolMat);
    top3.position.set(7, 8, -5);
    top3.lookAt(0, 0, 0);
    // Low horizon accent band for crisp body-side reflection line
    const horizon = new THREE.Mesh(
      new THREE.CylinderGeometry(16, 16, 2.0, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: '#334155', side: THREE.BackSide })
    );
    horizon.position.y = 1.5;
    envScene.add(top1, top2, top3, horizon);
  } else if (mode === 'night') {
    envScene.background = new THREE.Color('#09101f');
    const lampMat = new THREE.MeshBasicMaterial({ color: '#fef3c7' });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const lamp = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.5), lampMat);
      lamp.position.set(Math.cos(a) * 14, 7, Math.sin(a) * 14);
      lamp.lookAt(0, 0, 0);
      envScene.add(lamp);
    }
  } else {
    envScene.background = new THREE.Color('#6ea8dc');
    const sunPanel = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshBasicMaterial({ color: '#fffbeb' }));
    sunPanel.position.set(12, 12, -10);
    sunPanel.lookAt(0, 0, 0);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60),
      new THREE.MeshBasicMaterial({ color: '#1e293b' })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -4;
    const horizonBand = new THREE.Mesh(
      new THREE.CylinderGeometry(20, 20, 4.5, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: '#e2e8f0', side: THREE.BackSide })
    );
    horizonBand.position.y = 0.5;
    envScene.add(sunPanel, ground, horizonBand);
  }

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

export class GameEngine {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.25, 2200);
    this.envMaps = {
      studio: createEnvMap(this.renderer, 'studio'),
      day: createEnvMap(this.renderer, 'day'),
      night: createEnvMap(this.renderer, 'night'),
    };
    this.scene.environment = this.envMaps.studio;

    this.audio = new AudioEngine();
    this.keys = new Set();

    // State
    this.mode = 'showcase'; // 'showcase' | 'racing' | 'paused' | 'finished'
    this.track = null;
    this.trackConfig = TRACKS[0];
    this.sunLight = null;
    this.sunOffset = new THREE.Vector3(120, 140, -100);

    this.racers = []; // { id, name, team, isPlayer, physics, model, ai }
    this.playerRacer = null;
    this.totalLaps = 3;
    this.raceElapsed = 0;
    this.countdownTimer = 0;
    this.countdownStep = 0;
    this.raceStarted = false;
    this.greenBannerTimer = 0;

    // Camera & speed-perception FX
    this.cameraMode = 0;
    this.cameraNames = ['Perseguição GT', 'Perseguição Próxima', 'Capô', 'Para-choque'];
    this.camPos = new THREE.Vector3();
    this.camLook = new THREE.Vector3();
    this.lookBack = false;
    this.lookBackHeld = false;
    this.cameraShake = 0;
    this.camSurge = 0;
    this.camSway = 0;
    this.shakeTime = 0;
    this.trackLightPool = [];
    this.racingLineEnabled = true;

    // Speed-lines overlay canvas
    this.speedFxCanvas = document.getElementById('speed-fx-canvas');
    this.speedFxCtx = this.speedFxCanvas ? this.speedFxCanvas.getContext('2d') : null;
    this._syncSpeedFxSize();

    // Showcase
    this.showcaseGroup = new THREE.Group();
    this.showcaseCarModel = null;
    this.showcaseAngle = 0;

    // Particles & SkidMarks
    this.particles = [];
    this.particleMesh = null;
    this.particleCursor = 0;
    this.skidMarks = null;
    this._pColSmoke = new THREE.Color('#cbd5e1');
    this._pColGrass = new THREE.Color('#4b6b28');
    this._pColDirt = new THREE.Color('#5c4427');
    this._pColRubber = new THREE.Color('#1f2937');

    this.lastFrameTime = performance.now();
    this.accumulator = 0;
    this._rafId = null;

    this._bindEvents();
    this.setShowcaseCar(CARS[0]);
    this._animate();
  }

  _bindEvents() {
    window.addEventListener('resize', this._onResize);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.lookBackHeld = false;
    });
  }

  _syncSpeedFxSize() {
    if (!this.speedFxCanvas) return;
    this.speedFxCanvas.width = window.innerWidth;
    this.speedFxCanvas.height = window.innerHeight;
  }

  _onResize = () => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this._syncSpeedFxSize();
  };

  _onKeyDown = (e) => {
    const code = e.code;
    this.keys.add(code);

    if (this.mode === 'racing') {
      if (code === 'KeyC') {
        this.cycleCamera();
      } else if (code === 'KeyT' && this.playerRacer) {
        this.playerRacer.physics.tcsEnabled = !this.playerRacer.physics.tcsEnabled;
        this.callbacks.onToast?.(`Controle de Tração (TCS): ${this.playerRacer.physics.tcsEnabled ? 'LIGADO' : 'DESLIGADO'}`);
      } else if (code === 'KeyB' && this.playerRacer) {
        this.playerRacer.physics.absEnabled = !this.playerRacer.physics.absEnabled;
        this.callbacks.onToast?.(`Freio ABS: ${this.playerRacer.physics.absEnabled ? 'LIGADO' : 'DESLIGADO'}`);
      } else if (code === 'KeyG' && this.playerRacer) {
        this.playerRacer.physics.autoGear = !this.playerRacer.physics.autoGear;
        this.callbacks.onToast?.(`Câmbio: ${this.playerRacer.physics.autoGear ? 'AUTOMÁTICO' : 'MANUAL (Q/E)'}`);
      } else if (code === 'KeyL') {
        this.toggleRacingLine();
      } else if (code === 'KeyE' && this.playerRacer) {
        this.playerRacer.physics.shiftUp();
      } else if (code === 'KeyQ' && this.playerRacer) {
        this.playerRacer.physics.shiftDown();
      } else if (code === 'KeyM') {
        this.toggleMute();
      } else if (code === 'KeyR') {
        this.recoverPlayer();
      } else if (code === 'Escape' || code === 'KeyP') {
        this.pauseRace();
      }
    } else if (this.mode === 'paused') {
      if (code === 'Escape' || code === 'KeyP') {
        this.resumeRace();
      }
    }
  };

  _onKeyUp = (e) => {
    this.keys.delete(e.code);
  };

  cycleCamera() {
    this.cameraMode = (this.cameraMode + 1) % 4;
    this.callbacks.onToast?.(`Câmera: ${this.cameraNames[this.cameraMode]}`);
  }

  toggleRacingLine() {
    this.racingLineEnabled = !this.racingLineEnabled;
    if (this.track) {
      this.track.setRacingLineVisible(this.racingLineEnabled);
    }
    this.callbacks.onToast?.(`Traçado de Ajuda: ${this.racingLineEnabled ? 'LIGADO' : 'DESLIGADO'}`);
    return this.racingLineEnabled;
  }

  toggleMute() {
    this.audio.setMuted(!this.audio.muted);
    this.callbacks.onToast?.(this.audio.muted ? 'Áudio Silenciado' : 'Áudio Ativado');
    return this.audio.muted;
  }

  recoverPlayer() {
    if (!this.playerRacer || !this.track) return;
    const p = this.playerRacer.physics;
    const sp = this.track.getSampleAtDistance(p.trackS);
    p.placeOnTrack(sp, 0);
    this.callbacks.onToast?.('Carro reposicionado na pista');
  }

  _clearScene() {
    while (this.scene.children.length > 0) {
      this.scene.remove(this.scene.children[0]);
    }
    this.racers = [];
    this.particles = [];
    this.particleMesh = null;
    this.skidMarks = null;
    this.sunLight = null;
    this.trackLightPool = [];
    this.cameraShake = 0;
    this.camSurge = 0;
    this.camSway = 0;
    if (this.speedFxCtx && this.speedFxCanvas) {
      this.speedFxCtx.clearRect(0, 0, this.speedFxCanvas.width, this.speedFxCanvas.height);
    }
  }

  setShowcaseCar(carConfig) {
    if (this.mode !== 'showcase') return;
    this._clearScene();

    this.scene.background = new THREE.Color('#090d16');
    this.scene.fog = new THREE.FogExp2('#090d16', 0.018);
    this.scene.environment = this.envMaps.studio;

    const hemi = new THREE.HemisphereLight('#94a3b8', '#0f172a', 1.1);
    this.scene.add(hemi);

    const spot1 = new THREE.SpotLight('#ffffff', 95, 40, Math.PI / 4, 0.5);
    spot1.position.set(6, 9, 7);
    spot1.castShadow = true;
    this.scene.add(spot1);

    const rimLight = new THREE.DirectionalLight('#38bdf8', 1.2);
    rimLight.position.set(-7, 4, -6);
    this.scene.add(rimLight);

    // Studio floor turntable
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(4.4, 4.6, 0.18, 48),
      new THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.7, roughness: 0.25 })
    );
    disc.position.y = -0.09;
    disc.receiveShadow = true;

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 4.35, 48),
      new THREE.MeshBasicMaterial({ color: carConfig.primaryColor, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 80),
      new THREE.MeshStandardMaterial({ color: '#070a11', roughness: 0.65, metalness: 0.2 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.1;
    floor.receiveShadow = true;

    this.showcaseGroup = new THREE.Group();
    this.showcaseGroup.add(disc, ring);

    this.showcaseCarModel = new CarModel({
      primary: carConfig.primaryColor,
      accent: carConfig.accentColor,
      caliper: carConfig.caliperColor,
    }, { nightMode: false, bodyStyle: carConfig.id, isHeroLivery: true });
    this.showcaseGroup.add(this.showcaseCarModel.root);

    this.scene.add(floor, this.showcaseGroup);
  }

  startRace(options) {
    const {
      carConfig,
      trackConfig,
      laps = 3,
      aiCount = 7,
      difficulty = 'pro',
      timeOfDay = 'day',
      tcs = true,
      abs = true,
      autoGear = true,
      racingLine = true,
    } = options;

    this.audio.init(carConfig);
    this.audio.setCarConfig(carConfig);

    this._clearScene();
    this.trackConfig = trackConfig;
    this.totalLaps = laps;
    this.mode = 'racing';
    this.raceElapsed = 0;
    this.countdownTimer = 0;
    this.countdownStep = 0;
    this.raceStarted = false;
    this.greenBannerTimer = 0;

    // Effective Day / Night theme
    const isNight = timeOfDay === 'night';
    const baseTheme = trackConfig.theme;
    const theme = isNight
      ? {
          ...baseTheme,
          nightMode: true,
          skyTop: '#020617',
          skyHorizon: '#0f172a',
          fogColor: '#060a14',
          fogDensity: 0.00125,
          sunColor: '#94a3b8',
          sunIntensity: 0.55,
          ambientColor: '#334155',
          ambientIntensity: 0.65,
        }
      : {
          ...baseTheme,
          nightMode: false,
          skyTop: baseTheme.nightMode ? '#0284c7' : baseTheme.skyTop,
          skyHorizon: baseTheme.nightMode ? '#bae6fd' : baseTheme.skyHorizon,
          fogColor: baseTheme.nightMode ? '#9ecae6' : baseTheme.fogColor,
          fogDensity: baseTheme.nightMode ? 0.00095 : baseTheme.fogDensity,
          sunColor: baseTheme.nightMode ? '#ffffff' : baseTheme.sunColor,
          sunIntensity: baseTheme.nightMode ? 2.5 : baseTheme.sunIntensity,
          ambientColor: baseTheme.nightMode ? '#93c5fd' : baseTheme.ambientColor,
          ambientIntensity: baseTheme.nightMode ? 0.92 : baseTheme.ambientIntensity,
          grassColor: baseTheme.nightMode ? '#255224' : baseTheme.grassColor,
          grassAltColor: baseTheme.nightMode ? '#1d411c' : baseTheme.grassAltColor,
        };

    this.renderer.toneMappingExposure = isNight ? 1.05 : 1.08;

    // Sky & Lighting
    this.scene.background = new THREE.Color(theme.fogColor);
    this.scene.fog = new THREE.FogExp2(theme.fogColor, theme.fogDensity);
    this.scene.environment = isNight ? this.envMaps.night : this.envMaps.day;
    this.scene.add(createSkyDome(theme.skyTop, theme.skyHorizon));

    const hemi = new THREE.HemisphereLight(theme.ambientColor, '#1e293b', theme.ambientIntensity);
    this.scene.add(hemi);

    this.sunOffset.set(...theme.sunPosition);
    this.sunLight = new THREE.DirectionalLight(theme.sunColor, theme.sunIntensity);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 450;
    const d = 110;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Build Track
    this.racingLineEnabled = racingLine;
    this.track = new Track(trackConfig, theme);
    this.track.setRacingLineVisible(this.racingLineEnabled);
    this.scene.add(this.track.group);

    // 3D Tire Marks / Grass Rut system
    this.skidMarks = new SkidMarks(3600);
    this.scene.add(this.skidMarks.mesh);

    // Dynamic stadium floodlight pool for Night races
    if (theme.nightMode && this.track.floodlightPositions.length > 0) {
      for (let i = 0; i < 8; i++) {
        const pt = new THREE.PointLight('#fff4d6', 140, 78, 1.35);
        this.scene.add(pt);
        this.trackLightPool.push(pt);
      }
    }

    // Particle pool (smoke / dust)
    this._initParticles();

    // Build Grid
    const totalCars = aiCount + 1;
    const playerGridIdx = Math.max(0, totalCars - 2); // Start near back-mid for exciting overtakes
    const skillBase = difficulty === 'rookie' ? 0.78 : difficulty === 'ace' ? 0.99 : 0.89;

    let aiUsed = 0;
    for (let g = 0; g < totalCars; g++) {
      const isPlayer = g === playerGridIdx;
      const row = Math.floor(g / 2);
      const col = g % 2;
      const gridS = this.track.totalLength - 16 - row * 10.5;
      const gridLat = col === 0 ? -3.4 : 3.4;
      const sample = this.track.getSampleAtDistance(gridS);

      let chosenCar = carConfig;
      let livery = {
        primary: carConfig.primaryColor,
        accent: carConfig.accentColor,
        caliper: carConfig.caliperColor,
      };
      let driverName = 'VOCÊ';
      let teamName = carConfig.manufacturer;

      if (!isPlayer) {
        chosenCar = CARS[aiUsed % CARS.length];
        const aiLiv = AI_LIVERIES[aiUsed % AI_LIVERIES.length];
        livery = {
          primary: aiLiv.primary,
          accent: aiLiv.accent,
          caliper: '#facc15',
        };
        driverName = aiLiv.name;
        teamName = aiLiv.team;
        aiUsed++;
      }

      const physics = new CarPhysics(chosenCar, {
        isPlayer,
        tcs: isPlayer ? tcs : true,
        abs: isPlayer ? abs : true,
        autoGear: isPlayer ? autoGear : true,
      });
      physics.placeOnTrack(sample, gridLat);
      physics.maxProgressS = -16 - row * 10.5;
      physics.totalRaceDistance = physics.maxProgressS;

      const model = new CarModel(livery, {
        isPlayer,
        nightMode: theme.nightMode,
        bodyStyle: chosenCar.id,
        isHeroLivery: isPlayer,
      });
      model.updateFromPhysics(physics);
      this.scene.add(model.root);

      let ai = null;
      if (!isPlayer) {
        const spread = (1 - (g / totalCars)) * 0.09;
        const skill = Math.min(1.04, skillBase + spread + (Math.random() - 0.5) * 0.04);
        const lanePref = (col === 0 ? -2.2 : 2.2) + (Math.random() - 0.5) * 2.0;
        ai = new AIController(physics, this.track, skill, lanePref);
      }

      const racer = {
        id: g,
        name: driverName,
        team: teamName,
        carName: chosenCar.name,
        color: livery.primary,
        isPlayer,
        physics,
        model,
        ai,
      };
      this.racers.push(racer);
      if (isPlayer) this.playerRacer = racer;
    }

    // Snap camera right behind player car
    const pp = this.playerRacer.physics;
    this.camPos.copy(pp.pos).addScaledVector(pp.forward, -7.5).add(new THREE.Vector3(0, 3.0, 0));
    this.camLook.copy(pp.pos).addScaledVector(pp.forward, 8);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    this.track.setStartLights(0);
    this.callbacks.onCountdown?.(0, false);
  }

  _initParticles() {
    const count = 220;
    const geo = new THREE.SphereGeometry(0.42, 6, 6);
    const mat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.particleMesh = new THREE.InstancedMesh(geo, mat, count);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particles = Array.from({ length: count }, () => ({
      pos: new THREE.Vector3(0, -500, 0),
      vel: new THREE.Vector3(),
      life: 0,
      maxLife: 1,
      scale: 0.01,
    }));
    const dummy = new THREE.Object3D();
    dummy.position.set(0, -500, 0);
    dummy.updateMatrix();
    for (let i = 0; i < count; i++) {
      this.particleMesh.setMatrixAt(i, dummy.matrix);
      this.particleMesh.setColorAt(i, this._pColSmoke);
    }
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.particleMesh);
  }

  _spawnSmoke(pos, mode = 'smoke', velBoost = null) {
    if (!this.particleMesh) return;
    const idx = this.particleCursor;
    const p = this.particles[idx];
    this.particleCursor = (this.particleCursor + 1) % this.particles.length;
    p.pos.copy(pos);
    p.pos.y += mode === 'grass' ? 0.14 : 0.22;
    p.vel.set(
      (Math.random() - 0.5) * (mode === 'grass' ? 3.2 : 2.2),
      (mode === 'grass' ? 1.4 : 0.8) + Math.random() * 1.4,
      (Math.random() - 0.5) * (mode === 'grass' ? 3.2 : 2.2)
    );
    if (velBoost) {
      p.vel.addScaledVector(velBoost, 0.22);
    }
    p.life = mode === 'grass' ? 0.58 : 0.65;
    p.maxLife = p.life;
    p.scale = mode === 'grass' ? 0.72 + Math.random() * 0.45 : mode === 'rubber' ? 0.85 : 0.72;

    const col =
      mode === 'grass'
        ? (Math.random() > 0.45 ? this._pColGrass : this._pColDirt)
        : mode === 'rubber'
        ? this._pColRubber
        : this._pColSmoke;
    this.particleMesh.setColorAt(idx, col);
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }

  _updateParticles(dt) {
    if (!this.particleMesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.life > 0) {
        p.life -= dt;
        p.pos.addScaledVector(p.vel, dt);
        const age = 1 - Math.max(0, p.life) / p.maxLife;
        const s = p.scale * (0.6 + age * 1.8) * (1 - age * 0.65);
        dummy.position.copy(p.pos);
        dummy.scale.setScalar(Math.max(0.01, s));
      } else {
        dummy.position.set(0, -500, 0);
        dummy.scale.setScalar(0.01);
      }
      dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, dummy.matrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
  }

  pauseRace() {
    if (this.mode === 'racing') {
      this.mode = 'paused';
      this.audio.update(this.playerRacer.physics, true);
      this.callbacks.onPauseChange?.(true);
    }
  }

  resumeRace() {
    if (this.mode === 'paused') {
      this.mode = 'racing';
      this.lastFrameTime = performance.now();
      this.callbacks.onPauseChange?.(false);
    }
  }

  returnToMenu() {
    this.mode = 'showcase';
    if (this.playerRacer) {
      this.audio.update(this.playerRacer.physics, true);
    }
    this.setShowcaseCar(CARS[0]);
  }

  _readPlayerControls() {
    if (!this.playerRacer) return;
    const p = this.playerRacer.physics;
    const up = this.keys.has('KeyW') || this.keys.has('ArrowUp');
    const down = this.keys.has('KeyS') || this.keys.has('ArrowDown');
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    const handbrake = this.keys.has('Space');
    this.lookBack = this.keys.has('KeyV') || this.keys.has('KeyX') || this.lookBackHeld;

    p.throttle = up ? 1 : 0;
    p.brake = down ? 1 : 0;
    p.steerInput = (left ? 1 : 0) + (right ? -1 : 0);
    p.handbrake = handbrake;
  }

  _updateCountdown(dt) {
    if (this.raceStarted) {
      if (this.greenBannerTimer > 0) {
        this.greenBannerTimer = Math.max(0, this.greenBannerTimer - dt);
      }
      return;
    }

    this.countdownTimer += dt;
    const step = Math.floor(this.countdownTimer / 0.78);
    if (step > this.countdownStep && this.countdownStep < 5) {
      this.countdownStep = Math.min(5, step);
      this.track.setStartLights(this.countdownStep);
      this.audio.playBeep(false);
      this.callbacks.onCountdown?.(this.countdownStep, false);
    }

    // Lights out!
    if (this.countdownTimer >= 4.45) {
      this.raceStarted = true;
      this.greenBannerTimer = 1.6;
      this.track.setStartLights(0);
      this.audio.playBeep(true);
      this.callbacks.onCountdown?.(0, true);
      for (const r of this.racers) {
        r.physics.currentLapStart = 0;
        r.physics.sectorStartTime = 0;
      }
    }
  }

  _resolveCarCollisions() {
    const minDist = 2.25;
    const minDistSq = minDist * minDist;
    const n = this.racers.length;

    for (let i = 0; i < n; i++) {
      const a = this.racers[i].physics;
      for (let j = i + 1; j < n; j++) {
        const b = this.racers[j].physics;
        const dx = b.pos.x - a.pos.x;
        const dz = b.pos.z - a.pos.z;
        const distSq = dx * dx + dz * dz;

        if (distSq < minDistSq && distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const nz = dz / dist;
          const overlap = minDist - dist;

          a.pos.x -= nx * overlap * 0.5;
          a.pos.z -= nz * overlap * 0.5;
          b.pos.x += nx * overlap * 0.5;
          b.pos.z += nz * overlap * 0.5;

          const rvx = b.vel.x - a.vel.x;
          const rvz = b.vel.z - a.vel.z;
          const velAlongNormal = rvx * nx + rvz * nz;

          if (velAlongNormal < 0) {
            const impulse = -velAlongNormal * 0.65;
            a.vel.x -= impulse * nx;
            a.vel.z -= impulse * nz;
            b.vel.x += impulse * nx;
            b.vel.z += impulse * nz;

            if ((this.racers[i].isPlayer || this.racers[j].isPlayer) && Math.abs(velAlongNormal) > 3.5) {
              const imp = Math.min(1, Math.abs(velAlongNormal) / 18);
              this.audio.playCrash(imp, 'rail');
              this.cameraShake = Math.min(1, this.cameraShake + 0.18 + imp * 0.45);
            }
          }
        }
      }
    }
  }

  _updateDrafting() {
    for (const r of this.racers) {
      const a = r.physics;
      let bestDraft = 0;
      for (const other of this.racers) {
        if (other === r) continue;
        const b = other.physics;
        const rel = new THREE.Vector3().subVectors(b.pos, a.pos);
        const forwardDist = rel.dot(a.forward);
        const lateralDist = Math.abs(rel.dot(a.right));

        if (forwardDist > 3.2 && forwardDist < 28 && lateralDist < 2.1 && a.speedKmh > 90) {
          const d = (1 - (forwardDist - 3.2) / 24.8) * (1 - lateralDist / 2.1);
          if (d > bestDraft) bestDraft = d;
        }
      }
      a.draftFactor = bestDraft;
    }
  }

  _updateRaceProgress() {
    const L = this.track.totalLength;
    for (const r of this.racers) {
      const p = r.physics;
      if (p.finished) continue;

      const s = p.trackS;
      const sector = s < L / 3 ? 0 : s < (2 * L) / 3 ? 1 : 2;

      // Sector transition timing
      if (sector !== p.currentSector) {
        if ((p.currentSector === 0 && sector === 1) || (p.currentSector === 1 && sector === 2)) {
          const split = this.raceElapsed - p.sectorStartTime;
          p.sectorTimes[p.currentSector] = split;
          if (!p.bestSectors[p.currentSector] || split < p.bestSectors[p.currentSector]) {
            p.bestSectors[p.currentSector] = split;
          }
          p.sectorStartTime = this.raceElapsed;
          p.currentSector = sector;
        } else if (p.currentSector === 2 && sector === 0) {
          // Completed a lap across S/F line!
          if (p.lap === 0) {
            // Crossing line right after grid start begins Lap 1
            p.lap = 1;
            p.currentLapStart = this.raceElapsed;
            p.sectorStartTime = this.raceElapsed;
            p.currentSector = 0;
          } else {
            const s3 = this.raceElapsed - p.sectorStartTime;
            p.sectorTimes[2] = s3;
            if (!p.bestSectors[2] || s3 < p.bestSectors[2]) {
              p.bestSectors[2] = s3;
            }
            const lapTime = this.raceElapsed - p.currentLapStart;
            if (lapTime > 12) {
              p.lastLapTime = lapTime;
              p.lapTimes.push(lapTime);
              if (!p.bestLapTime || lapTime < p.bestLapTime) {
                p.bestLapTime = lapTime;
                if (r.isPlayer) {
                  this._saveBestLap(this.trackConfig.id, lapTime);
                }
              }
            }

            if (p.lap >= this.totalLaps) {
              p.finished = true;
              p.finishTime = this.raceElapsed;
              p.totalRaceDistance = this.totalLaps * L + 1;
              if (r.isPlayer) {
                this._finishPlayerRace();
              }
            } else {
              p.lap += 1;
              p.currentLapStart = this.raceElapsed;
              p.sectorStartTime = this.raceElapsed;
              p.currentSector = 0;
            }
          }
        }
      }

      // Handle initial crossing from grid (grid starts at s ~ L - 20 in sector 2)
      if (p.lap === 0 && s < L * 0.25) {
        p.lap = 1;
        p.currentLapStart = 0;
        p.sectorStartTime = 0;
        p.currentSector = 0;
      }

      if (!p.finished) {
        if (p.lap === 0) {
          p.totalRaceDistance = s - L;
        } else {
          p.totalRaceDistance = (p.lap - 1) * L + s;
        }
      }
    }
  }

  _saveBestLap(trackId, lapTime) {
    try {
      const key = `apex_gt_best_${trackId}`;
      const prev = parseFloat(localStorage.getItem(key) || '0');
      if (!prev || lapTime < prev) {
        localStorage.setItem(key, lapTime.toFixed(3));
      }
    } catch {
      // ignore storage errors
    }
  }

  _finishPlayerRace() {
    this.mode = 'finished';
    // Hand player car over to AI for cool-down lap!
    this.playerRacer.ai = new AIController(this.playerRacer.physics, this.track, 0.85, 0);
    this.audio.update(this.playerRacer.physics, true);

    const standings = this.getStandings();
    this.callbacks.onRaceFinish?.(standings);
  }

  getStandings() {
    return [...this.racers].sort((a, b) => {
      if (a.physics.finished && b.physics.finished) {
        return a.physics.finishTime - b.physics.finishTime;
      }
      if (a.physics.finished) return -1;
      if (b.physics.finished) return 1;
      return b.physics.totalRaceDistance - a.physics.totalRaceDistance;
    });
  }

  _updateCamera(dt) {
    if (!this.playerRacer) return;
    const p = this.playerRacer.physics;
    const speedRatio = Math.min(1, p.speedKmh / 290);
    const speedCurve = Math.pow(speedRatio, 1.25);

    this.shakeTime += dt;
    this.cameraShake = Math.max(0, this.cameraShake - dt * 2.8);

    // G-force longitudinal surge (camera lags slightly back under hard accel, closes in under braking)
    const targetSurge = Math.max(-0.58, Math.min(0.68, p.longAccel * 0.042));
    this.camSurge += (targetSurge - this.camSurge) * Math.min(1, dt * 7.5);

    // Subtle lateral cornering sway
    const targetSway = Math.max(-0.42, Math.min(0.42, -p.latAccel * 0.018));
    this.camSway += (targetSway - this.camSway) * Math.min(1, dt * 6.5);

    // Combined road vibration + kerb + grass bumpiness + wall impact shake
    const highSpeedVib = p.speedKmh > 135 ? ((p.speedKmh - 135) / 175) * 0.038 : 0;
    const grassVib = p.grassFactor * Math.min(1, p.speedMs / 18) * 0.095;
    const kerbVib = p.onKerb && p.speedMs > 8 ? 0.055 : 0;
    const totalShake = highSpeedVib + grassVib + kerbVib + this.cameraShake * 0.34;
    const sx = (Math.sin(this.shakeTime * 47.0) + Math.sin(this.shakeTime * 79.0) * 0.5) * totalShake;
    const sy = (Math.cos(this.shakeTime * 53.0) + Math.sin(this.shakeTime * 67.0) * 0.5) * totalShake * 0.85;

    if (this.lookBack) {
      const desired = p.pos.clone()
        .addScaledVector(p.forward, 5.8)
        .addScaledVector(p.surfaceNormal, 2.35);
      const look = p.pos.clone()
        .addScaledVector(p.forward, -24)
        .addScaledVector(p.surfaceNormal, 0.9);
      this.camera.position.copy(desired);
      this.camera.lookAt(look);
      this.camera.fov = 66;
      this.camera.updateProjectionMatrix();
      return;
    }

    const draftFovBoost = p.draftFactor * 3.5;

    if (this.cameraMode === 0 || this.cameraMode === 1) {
      // Chase Far or Chase Close
      const baseDist = this.cameraMode === 0 ? 7.2 : 5.3;
      const distBack = baseDist + speedCurve * (this.cameraMode === 0 ? 1.55 : 1.05) + this.camSurge;
      const height = (this.cameraMode === 0 ? 2.65 : 1.98) - speedCurve * 0.22;
      const lookAhead = this.cameraMode === 0 ? 11.5 : 13.0;

      const desiredPos = p.pos.clone()
        .addScaledVector(p.forward, -distBack)
        .addScaledVector(p.right, this.camSway)
        .add(new THREE.Vector3(0, height, 0));

      // Keep camera slightly above road
      const groundProj = this.track.projectPoint(desiredPos, p.trackSampleIdx);
      if (desiredPos.y < groundProj.groundY + 1.05) {
        desiredPos.y = groundProj.groundY + 1.05;
      }

      const desiredLook = p.pos.clone()
        .addScaledVector(p.forward, lookAhead)
        .add(new THREE.Vector3(0, 0.88, 0));

      const smooth = 1 - Math.exp(-dt * 12);
      this.camPos.lerp(desiredPos, smooth);
      this.camLook.lerp(desiredLook, 1 - Math.exp(-dt * 16));

      this.camera.position.copy(this.camPos)
        .addScaledVector(p.right, sx)
        .add(new THREE.Vector3(0, sy, 0));
      this.camera.lookAt(this.camLook);

      const targetFov = (this.cameraMode === 0 ? 59 : 63) + speedCurve * 24 + draftFovBoost;
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 8.5);
      this.camera.updateProjectionMatrix();
    } else if (this.cameraMode === 2) {
      // Hood Cam
      const pos = p.pos.clone()
        .addScaledVector(p.forward, 0.45 - this.camSurge * 0.12)
        .addScaledVector(p.right, sx * 0.55)
        .add(new THREE.Vector3(0, 1.18 + sy * 0.55, 0));
      const look = p.pos.clone().addScaledVector(p.forward, 26).add(new THREE.Vector3(0, 0.85, 0));
      this.camera.position.copy(pos);
      this.camera.lookAt(look);
      const targetFov = 68 + speedCurve * 21 + draftFovBoost;
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 8.5);
      this.camera.updateProjectionMatrix();
    } else {
      // Bumper Cam
      const pos = p.pos.clone()
        .addScaledVector(p.forward, 2.25)
        .addScaledVector(p.right, sx * 0.45)
        .add(new THREE.Vector3(0, 0.62 + sy * 0.45, 0));
      const look = p.pos.clone().addScaledVector(p.forward, 28).add(new THREE.Vector3(0, 0.55, 0));
      this.camera.position.copy(pos);
      this.camera.lookAt(look);
      const targetFov = 72 + speedCurve * 20 + draftFovBoost;
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 8.5);
      this.camera.updateProjectionMatrix();
    }
  }

  _drawSpeedFx(p) {
    const ctx = this.speedFxCtx;
    const canvas = this.speedFxCanvas;
    if (!ctx || !canvas) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (this.mode !== 'racing' || this.lookBack || !p) return;

    const speedNorm = Math.max(0, Math.min(1, (p.speedKmh - 140) / 165));
    const intensity = Math.min(1, speedNorm * speedNorm + p.draftFactor * 0.35 * speedNorm);
    if (intensity <= 0.02) return;

    const cx = w * 0.5;
    const cy = h * 0.5;
    const maxR = Math.hypot(cx, cy);

    // Subtle peripheral speed vignette (keeps center crisp and focused on apexes)
    const vig = ctx.createRadialGradient(cx, cy, maxR * 0.48, cx, cy, maxR);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, `rgba(6, 12, 24, ${(intensity * 0.36).toFixed(3)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    // Subtle peripheral radial speed streaks
    const lineCount = Math.floor(18 + intensity * 30);
    const t = this.shakeTime * (14 + speedNorm * 18);
    ctx.lineCap = 'round';

    for (let i = 0; i < lineCount; i++) {
      const seed = (i * 1.6180339 + Math.floor(t * 0.5) * 0.13) % 1;
      const angle = (i / lineCount) * Math.PI * 2 + Math.sin(i * 3.7 + t * 0.4) * 0.08;
      const phase = (t * 0.9 + seed * 10) % 1;
      const rStart = maxR * (0.58 + phase * 0.18);
      const rEnd = rStart + maxR * (0.14 + intensity * 0.18);

      const x0 = cx + Math.cos(angle) * rStart;
      const y0 = cy + Math.sin(angle) * rStart;
      const x1 = cx + Math.cos(angle) * rEnd;
      const y1 = cy + Math.sin(angle) * rEnd;

      const alpha = intensity * (0.12 + (1 - phase) * 0.22);
      ctx.strokeStyle = p.draftFactor > 0.25
        ? `rgba(125, 211, 252, ${alpha.toFixed(3)})`
        : `rgba(241, 245, 249, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.2 + intensity * 1.6;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
  }

  _animate = () => {
    this._rafId = requestAnimationFrame(this._animate);
    const now = performance.now();
    const rawDt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;

    if (this.mode === 'showcase') {
      this.showcaseAngle += rawDt * 0.42;
      if (this.showcaseGroup) {
        this.showcaseGroup.rotation.y = this.showcaseAngle;
      }
      this.camera.position.set(5.4, 2.1, 6.2);
      this.camera.lookAt(0, 0.55, 0);
      this.camera.fov = 44;
      this.camera.updateProjectionMatrix();
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.mode === 'racing' || this.mode === 'finished') {
      this._updateCountdown(rawDt);
      if (this.raceStarted) {
        this.raceElapsed += rawDt;
      }

      const fixedDt = 1 / 120;
      this.accumulator += rawDt;
      const allPhysics = this.racers.map((r) => r.physics);

      while (this.accumulator >= fixedDt) {
        if (this.mode === 'racing') {
          this._readPlayerControls();
        }
        for (const r of this.racers) {
          if (r.ai && this.raceStarted) {
            r.ai.update(fixedDt, allPhysics);
          }
          r.physics.step(fixedDt, this.track, this.raceStarted);
        }
        if (this.raceStarted) {
          this._resolveCarCollisions();
          this._updateDrafting();
          this._updateRaceProgress();
        }
        this.accumulator -= fixedDt;
      }

      // Visual updates, skidmarks, grass spray & impact feedback
      for (const r of this.racers) {
        const phys = r.physics;
        r.model.updateFromPhysics(phys);

        // Tire marks on grass, muddy carry-over, and asphalt skids
        if (this.skidMarks && this.raceStarted) {
          this.skidMarks.updateForCar(r.id, phys);
        }

        // Auto-shift pop & tactile surge kick for player
        if (r.isPlayer && phys.justShifted !== 0) {
          this.audio.playShiftPop();
          this.camSurge += phys.justShifted > 0 ? 0.14 : -0.10;
          phys.justShifted = 0;
        } else {
          phys.justShifted = 0;
        }

        // Tire barrier & guardrail impact feedback
        if (phys.wallImpact > 0) {
          if (r.isPlayer && phys.wallImpact > 2.2) {
            const impNorm = Math.min(1, phys.wallImpact / 20);
            this.audio.playCrash(impNorm, phys.wallImpactType || 'rail');
            this.cameraShake = Math.min(1.0, this.cameraShake + 0.25 + impNorm * 0.75);
            for (let k = 0; k < 4; k++) {
              this._spawnSmoke(phys.pos, phys.wallImpactType === 'tire' ? 'rubber' : 'smoke');
            }
          }
          phys.wallImpact = 0;
          phys.wallImpactType = null;
        }

        // Per-wheel grass turf spray & asphalt tire smoke
        if (phys.speedMs > 4.5) {
          for (let w = 0; w < 4; w++) {
            const ws = phys.wheelStates[w];
            if (ws.onGrass && Math.random() < 0.34) {
              this._spawnSmoke(ws.worldPos, 'grass', phys.vel);
            } else if (!ws.onGrass && ws.slip > 0.36 && Math.random() < 0.22) {
              this._spawnSmoke(ws.worldPos, 'smoke', phys.vel);
            }
          }
        }
      }

      if (this.skidMarks) {
        this.skidMarks.update(rawDt);
        this.skidMarks.flush();
      }
      this.track.updateTireBarriers(rawDt);
      this._updateParticles(rawDt);

      // Move sun shadow frustum, night floodlight pool & update dynamic racing line
      if (this.playerRacer) {
        const pp = this.playerRacer.physics.pos;
        this.track.updateRacingLine(this.playerRacer.physics.speedMs, this.playerRacer.physics.trackSampleIdx);
        if (this.sunLight) {
          this.sunLight.position.copy(pp).add(this.sunOffset);
          this.sunLight.target.position.copy(pp);
        }
        if (this.trackLightPool.length > 0 && this.track.floodlightPositions.length > 0) {
          const sorted = this.track.floodlightPositions
            .map((lp) => ({ lp, dSq: lp.distanceToSquared(pp) }))
            .sort((a, b) => a.dSq - b.dSq);
          for (let i = 0; i < this.trackLightPool.length; i++) {
            const target = sorted[i % sorted.length].lp;
            this.trackLightPool[i].position.copy(target);
          }
        }
      }

      this._updateCamera(rawDt);
      this._drawSpeedFx(this.playerRacer?.physics);

      if (this.mode === 'racing') {
        this.audio.update(this.playerRacer.physics, false);
        this.callbacks.onTelemetry?.({
          player: this.playerRacer,
          standings: this.getStandings(),
          track: this.track,
          raceElapsed: this.raceElapsed,
          totalLaps: this.totalLaps,
          raceStarted: this.raceStarted,
          greenBannerTimer: this.greenBannerTimer,
          cameraName: this.cameraNames[this.cameraMode],
          racingLineEnabled: this.racingLineEnabled,
        });
      }
    }

    this.renderer.render(this.scene, this.camera);
  };
}
