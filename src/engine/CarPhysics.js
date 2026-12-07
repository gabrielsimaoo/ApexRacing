import * as THREE from 'three';

const G = 9.81;
const UP_VEC = new THREE.Vector3(0, 1, 0);

// Wheel local offsets matching CarModel.js (+x = left = -right, +z = forward)
const WHEEL_OFFSETS = [
  { x: 0.88, z: 1.32, front: true, side: -1 },  // FL
  { x: -0.88, z: 1.32, front: true, side: 1 },  // FR
  { x: 0.90, z: -1.40, front: false, side: -1 }, // RL
  { x: -0.90, z: -1.40, front: false, side: 1 }, // RR
];

// 3-circle car hull for accurate barrier/tire collision regardless of yaw angle
const HULL_CIRCLES = [
  { z: 1.52, r: 0.98 },
  { z: 0.0, r: 1.02 },
  { z: -1.52, r: 0.98 },
];

// 4 chassis corners for guardrail containment
const CHASSIS_CORNERS = [
  { x: 0.98, z: 2.22 },
  { x: -0.98, z: 2.22 },
  { x: 0.98, z: -2.20 },
  { x: -0.98, z: -2.20 },
];

export class CarPhysics {
  constructor(carConfig, options = {}) {
    this.config = carConfig;
    this.p = carConfig.physics;
    this.isPlayer = Boolean(options.isPlayer);

    // Assists
    this.tcsEnabled = options.tcs !== undefined ? options.tcs : true;
    this.absEnabled = options.abs !== undefined ? options.abs : true;
    this.autoGear = options.autoGear !== undefined ? options.autoGear : true;

    // World state
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.yawRate = 0;
    this.pitch = 0;
    this.roll = 0;

    // Chassis geometry
    this.wheelbase = 2.72;
    this.lf = 1.32;
    this.lr = 1.40;
    this.wheelRadius = 0.34;

    // Controls
    this.throttle = 0;
    this.brake = 0;
    this.steerInput = 0;
    this.handbrake = false;

    // Drivetrain state
    this.gear = 1; // 1..6 (0 = N, -1 = R)
    this.rpm = this.p.idleRpm;
    this.shiftTimer = 0;
    this.justShifted = 0; // +1 upshift, -1 downshift (consumed by GameEngine)
    this.steerAngle = 0;
    this.wheelSpinAngle = 0;

    // Telemetry & FX state
    this.speedMs = 0;
    this.speedKmh = 0;
    this.vForward = 0;
    this.vLat = 0;
    this.longAccel = 0;
    this.latAccel = 0;
    this.slipIntensity = 0;
    this.brakeSkidIntensity = 0;
    this.isBraking = false;
    this.backfireTimer = 0;
    this.onKerb = false;
    this.offTrack = false;
    this.grassFactor = 0; // 0..1 (fraction of wheels on grass)
    this.dirtyTireTimer = 0; // Seconds remaining of muddy tires after leaving grass
    this.grassBumpPhase = 0;
    this.draftFactor = 0;
    this.tcsActive = false;
    this.absActive = false;

    // Impact telemetry (consumed by GameEngine for audio/shake/FX)
    this.wallImpact = 0;
    this.wallImpactType = null; // 'tire' | 'rail'

    // Per-wheel contact state (used by SkidMarks & grass particles)
    this.wheelStates = WHEEL_OFFSETS.map((w) => ({
      offset: w,
      worldPos: new THREE.Vector3(),
      onGrass: false,
      onKerb: false,
      slip: 0,
    }));

    // Track projection / race progress
    this.trackSampleIdx = 0;
    this.trackS = 0;
    this.trackLateral = 0;
    this.lap = 0;
    this.maxProgressS = 0;
    this.totalRaceDistance = 0;
    this.finished = false;
    this.finishTime = 0;
    this.currentLapStart = 0;
    this.lastLapTime = 0;
    this.bestLapTime = 0;
    this.lapTimes = [];
    this.sectorTimes = [0, 0, 0];
    this.bestSectors = [0, 0, 0];
    this.currentSector = 0;
    this.sectorStartTime = 0;

    // Visual vectors
    this.forward = new THREE.Vector3(0, 0, 1);
    this.right = new THREE.Vector3(-1, 0, 0);
    this.surfaceNormal = new THREE.Vector3(0, 1, 0);
  }

  placeOnTrack(sample, lateralOffset = 0) {
    this.pos.copy(sample.pos)
      .addScaledVector(sample.right, lateralOffset)
      .addScaledVector(sample.normal, 0.03);
    this.vel.set(0, 0, 0);
    this.yaw = Math.atan2(sample.tangent.x, sample.tangent.z);
    this.yawRate = 0;
    this.pitch = 0;
    this.roll = 0;
    this.gear = 1;
    this.rpm = this.p.idleRpm;
    this.steerAngle = 0;
    this.grassFactor = 0;
    this.dirtyTireTimer = 0;
    this.wallImpact = 0;
    this.wallImpactType = null;
    this.trackSampleIdx = sample.index;
    this.trackS = sample.s;
    this.trackLateral = lateralOffset;
    this.surfaceNormal.copy(sample.normal);
    this._updateBasis();
  }

  _updateBasis() {
    const s = Math.sin(this.yaw);
    const c = Math.cos(this.yaw);
    this.forward.set(s, 0, c);
    this.right.set(-c, 0, s);
  }

  shiftUp() {
    if (this.gear < this.p.gearRatios.length && this.shiftTimer <= 0) {
      this.gear = this.gear <= 0 ? 1 : this.gear + 1;
      this.shiftTimer = 0.095;
      this.backfireTimer = 0.13;
      this.justShifted = 1;
    }
  }

  shiftDown() {
    if (this.gear > 1 && this.shiftTimer <= 0) {
      this.gear -= 1;
      this.shiftTimer = 0.09;
      this.backfireTimer = 0.17;
      this.justShifted = -1;
    } else if (this.gear === 1 && this.speedKmh < 8) {
      this.gear = -1;
      this.shiftTimer = 0.12;
      this.justShifted = -1;
    }
  }

  _getTorqueCurve(rpm) {
    const ratio = rpm / this.p.redlineRpm;
    if (ratio < 0.22) return 0.72;
    if (ratio < 0.48) return 0.72 + ((ratio - 0.22) / 0.26) * 0.24;
    if (ratio < 0.86) return 0.96 + Math.sin(((ratio - 0.48) / 0.38) * Math.PI) * 0.04;
    if (ratio <= 1.0) return 1.0 - ((ratio - 0.86) / 0.14) * 0.14;
    return 0.08; // Rev limiter cut
  }

  _evaluateWheelSurfaces(proj, track) {
    const hasKerbZone = Math.abs(proj.sample.curvature) > 0.0065;
    const grassEdge = hasKerbZone ? track.halfWidth + 1.12 : track.halfWidth + 0.08;
    const kerbInner = track.halfWidth - 0.22;
    const kerbOuter = track.halfWidth + 1.15;

    let grassCount = 0;
    let kerbCount = 0;
    let leftGrass = 0;
    let rightGrass = 0;

    for (let i = 0; i < 4; i++) {
      const ws = this.wheelStates[i];
      const o = ws.offset;
      // Local +x in CarModel is -this.right (left side of car)
      const wx = this.pos.x + this.forward.x * o.z - this.right.x * o.x;
      const wz = this.pos.z + this.forward.z * o.z - this.right.z * o.x;

      const dx = wx - proj.sample.pos.x;
      const dz = wz - proj.sample.pos.z;
      const wLat = dx * proj.sample.right.x + dz * proj.sample.right.z;
      const absWLat = Math.abs(wLat);

      ws.onKerb = hasKerbZone && absWLat >= kerbInner && absWLat <= kerbOuter;
      ws.onGrass = absWLat > grassEdge;

      // Exact ground surface elevation at wheel contact patch
      const wY = proj.sample.pos.y + proj.sample.right.y * wLat + proj.sample.normal.y * 0.02 + (ws.onKerb ? 0.04 : 0);
      ws.worldPos.set(wx, wY, wz);

      if (ws.onGrass) {
        grassCount++;
        if (o.side < 0) leftGrass++;
        else rightGrass++;
      }
      if (ws.onKerb) kerbCount++;
    }

    return {
      grassFactor: grassCount / 4,
      onKerb: kerbCount > 0,
      grassBias: (rightGrass - leftGrass) * 0.5, // +1 right side on grass, -1 left side on grass
    };
  }

  step(dt, track, canMove = true) {
    this._updateBasis();

    if (this.backfireTimer > 0) this.backfireTimer = Math.max(0, this.backfireTimer - dt);
    if (this.shiftTimer > 0) this.shiftTimer = Math.max(0, this.shiftTimer - dt);

    // Project onto track
    const proj = track.projectPoint(this.pos, this.trackSampleIdx);
    this.trackSampleIdx = proj.sampleIndex;
    this.trackS = proj.s;
    this.trackLateral = proj.lateral;
    this.surfaceNormal.lerp(proj.sample.normal, Math.min(1, dt * 12)).normalize();

    const surf = this._evaluateWheelSurfaces(proj, track);
    this.grassFactor = surf.grassFactor;
    this.onKerb = surf.onKerb;
    this.offTrack = this.grassFactor >= 0.25;

    if (!canMove) {
      // Pre-start grid revving
      const targetRpm = this.p.idleRpm + this.throttle * (this.p.redlineRpm * 0.80 - this.p.idleRpm);
      this.rpm += (targetRpm - this.rpm) * Math.min(1, dt * 12);
      this.pos.y = proj.groundY;
      this.isBraking = this.brake > 0.1;
      return;
    }

    // Current local velocities
    const vF = this.vel.dot(this.forward);
    const vR = this.vel.dot(this.right);
    this.vForward = vF;
    this.vLat = vR;
    this.speedMs = Math.hypot(vF, vR);
    this.speedKmh = this.speedMs * 3.6;

    // Track muddy/dirty tires carrying brief dirt onto asphalt right after grass excursions
    if (this.grassFactor > 0 && this.speedMs > 1.5) {
      this.dirtyTireTimer = Math.min(1.4, Math.max(this.dirtyTireTimer, 0.7 + this.grassFactor * 0.7));
    } else if (this.dirtyTireTimer > 0 && this.speedMs > 1.0) {
      this.dirtyTireTimer = Math.max(0, this.dirtyTireTimer - dt * (0.75 + this.speedMs * 0.035));
    }

    // Grass bumpiness phase
    if (this.grassFactor > 0 && this.speedMs > 2) {
      this.grassBumpPhase += dt * (18 + this.speedMs * 1.6);
    }

    // Responsive GT3 steering (sharper turn-in, strong high-speed authority, trail-braking friendly)
    const speedNorm = Math.min(1, this.speedKmh / 290);
    const brakeSteerScale = this.isPlayer ? (1 - 0.05 * this.brake) : 1.0;
    const maxSteerNow = this.p.maxSteerAngle * (1 - 0.50 * Math.pow(speedNorm, 0.90)) * brakeSteerScale;
    const targetSteer = this.steerInput * maxSteerNow;
    const steerDiff = targetSteer - this.steerAngle;
    const isReturningToCenter =
      (Math.abs(targetSteer) < Math.abs(this.steerAngle) && Math.sign(targetSteer) !== Math.sign(this.steerAngle)) ||
      Math.abs(this.steerInput) < 0.05;
    const steerRate = this.isPlayer
      ? (isReturningToCenter ? 5.8 : (4.8 - 0.9 * speedNorm))
      : 6.5;
    this.steerAngle += Math.sign(steerDiff) * Math.min(Math.abs(steerDiff), steerRate * dt);

    // Auto gearbox & reverse handling
    let throttleCmd = this.throttle;
    let brakeCmd = this.brake;

    // Pre-compute coupled RPM for accurate shift timing without lag overshoot
    const currGearRatio = this.gear === -1 ? -3.4 : this.p.gearRatios[Math.max(0, this.gear - 1)];
    const currTotalRatio = Math.abs(currGearRatio) * this.p.finalDrive;
    const wheelRpm = (Math.abs(vF) / (2 * Math.PI * this.wheelRadius)) * 60;
    const coupledRpmNow = Math.max(this.p.idleRpm, wheelRpm * currTotalRatio);

    if (this.autoGear) {
      if (this.gear === -1) {
        if (this.throttle > 0.2 && this.vForward > -1.5) {
          this.gear = 1;
        }
      } else if (this.brake > 0.35 && Math.abs(this.vForward) < 0.4 && this.throttle < 0.1) {
        this.gear = -1;
      }

      if (this.gear === -1) {
        throttleCmd = this.brake;
        brakeCmd = this.throttle;
      } else if (this.shiftTimer <= 0) {
        // Upshift right at shiftUpRpm using coupled RPM so 1st gear never overshoots!
        const effectiveShiftRpm = Math.max(this.rpm, coupledRpmNow);
        if (effectiveShiftRpm >= this.p.shiftUpRpm && this.gear < this.p.gearRatios.length && vF > 4) {
          this.shiftUp();
        } else if (this.gear > 1) {
          // Smart downshift: normal low-RPM threshold OR eager rev-matched downshift while braking
          const lowerRatio = this.p.gearRatios[this.gear - 2] * this.p.finalDrive;
          const rpmInLower = wheelRpm * lowerRatio;
          const wantsDownshift =
            (coupledRpmNow <= this.p.shiftDownRpm && rpmInLower < this.p.shiftUpRpm * 0.93) ||
            (brakeCmd > 0.45 && rpmInLower < this.p.shiftUpRpm * 0.84);
          if (wantsDownshift) {
            this.shiftDown();
          }
        }
      }
    }

    // Re-evaluate drivetrain after potential shift
    const gearRatio = this.gear === -1 ? -3.4 : this.p.gearRatios[Math.max(0, this.gear - 1)];
    const totalRatio = Math.abs(gearRatio) * this.p.finalDrive;
    const coupledRpm = Math.max(this.p.idleRpm, wheelRpm * totalRatio);

    if (this.shiftTimer > 0) {
      // Quick crisp sequential gearbox RPM sync (blip on downshift, drop on upshift)
      const shiftTarget = Math.min(this.p.redlineRpm * 0.98, coupledRpm * 0.98);
      this.rpm += (shiftTarget - this.rpm) * Math.min(1, dt * 22);
    } else {
      const clutchSlipRpm =
        throttleCmd > 0.1 && this.gear === 1 && this.speedKmh < 24
          ? this.p.idleRpm + throttleCmd * 2600
          : this.p.idleRpm;
      const targetRpm = Math.min(this.p.redlineRpm * 1.015, Math.max(coupledRpm, clutchSlipRpm));
      this.rpm += (targetRpm - this.rpm) * Math.min(1, dt * 26);
    }

    // Engine torque + true power ceiling (P = T * omega) for realistic speed-per-gear curve
    const omega = Math.max(120, (this.rpm * 2 * Math.PI) / 60);
    const curveFactor = this._getTorqueCurve(this.rpm);
    const powerCapTorque = (this.p.maxPowerKw * 1000) / omega;
    let torque = Math.min(this.p.maxTorqueNm * curveFactor, powerCapTorque * 1.05) * throttleCmd;
    if (this.rpm >= this.p.redlineRpm * 0.995) {
      torque *= 0.08; // Hard rev limiter
    }
    if (this.shiftTimer > 0) torque *= 0.18;

    let driveForce = (torque * totalRatio * 0.91) / this.wheelRadius;
    if (this.gear === -1) driveForce = -driveForce * 0.58;

    // Aerodynamics: Drag (reduced by slipstream!) + Downforce
    const airDensity = 1.225;
    const frontalArea = 2.12;
    const effectiveDrag = this.p.dragCoeff * (1 - 0.24 * this.draftFactor);
    const dragForce = 0.5 * airDensity * frontalArea * effectiveDrag * this.speedMs * vF;
    const downforce = 0.5 * airDensity * this.p.downforceCoeff * this.speedMs * this.speedMs;

    // Rolling resistance + Grass heavy turf drag + Slope gravity
    const gf = this.grassFactor;
    const kerbExtra = this.onKerb ? 55 : 0;
    const surfaceDrag = 38 + kerbExtra + gf * 2200;
    const grassViscous = gf * (vF * 88 + vF * Math.abs(vF) * 1.15);
    const rollingRes = surfaceDrag * Math.sign(vF) + vF * 1.35 + grassViscous;

    const slopeSin = proj.sample.tangent.dot(UP_VEC) * Math.sign(this.forward.dot(proj.sample.tangent) || 1);
    const gravitySlope = -this.p.mass * G * slopeSin * 0.85;

    // Surface grip modifier: high-grip GT3 slicks on asphalt, significantly reduced on grass & dirty tires
    const dirtyPenalty = this.dirtyTireTimer > 0 && gf === 0 ? 1 - Math.min(0.10, this.dirtyTireTimer * 0.036) : 1.0;
    const asphaltGrip = 1.48 * dirtyPenalty;
    const kerbGrip = 1.36;
    const grassGrip = 0.56;
    const baseSurfaceGrip = gf > 0
      ? asphaltGrip * (1 - gf) + grassGrip * gf
      : (this.onKerb ? kerbGrip : asphaltGrip);

    const staticWeight = this.p.mass * G * baseSurfaceGrip;
    const aeroLoad = downforce * (1 - gf * 0.35);

    // Weight transfer + GT3 aero balance (44% front / 56% rear for strong front turn-in & braking)
    const weightTransfer = Math.max(-1100, Math.min(1100, (this.longAccel * this.p.mass * 0.22) / this.wheelbase));
    const loadFront = Math.max(1800, staticWeight * 0.49 + aeroLoad * 0.44 - weightTransfer);
    const loadRear = Math.max(1900, staticWeight * 0.51 + aeroLoad * 0.56 + weightTransfer);
    const totalVerticalLoad = loadFront + loadRear;

    // TCS check on drive force
    const maxRearTraction = loadRear * this.p.rearGrip * 1.38;
    this.tcsActive = false;
    if (this.tcsEnabled && Math.abs(driveForce) > maxRearTraction) {
      driveForce = Math.sign(driveForce) * maxRearTraction * 0.97;
      this.tcsActive = true;
    }

    // Braking force + ABS (strong carbon-ceramic GT3 brakes, reduced on grass)
    let brakeDecelForce = 0;
    this.absActive = false;
    this.isBraking = brakeCmd > 0.08 && this.gear !== -1;
    this.brakeSkidIntensity = 0;

    if (brakeCmd > 0.01) {
      const maxBrakeGrip = totalVerticalLoad * 1.48;
      let rawBrake = this.p.brakeForce * brakeCmd;
      if (rawBrake > maxBrakeGrip) {
        if (this.absEnabled) {
          rawBrake = maxBrakeGrip * 0.99;
          this.absActive = true;
        } else {
          // True wheel lockup without ABS -> leaves black rubber skidmarks
          rawBrake = maxBrakeGrip * 0.88;
          this.brakeSkidIntensity = Math.min(1, brakeCmd * 0.95);
        }
      }

      if (Math.abs(vF) > 0.5) {
        brakeDecelForce = -Math.sign(vF) * rawBrake;
      } else {
        brakeDecelForce = -vF * this.p.mass * 14;
      }
    }

    // Lateral tire physics (high-bite GT3 slick Pacejka-style curve)
    const denom = Math.max(Math.abs(vF), 3.2);
    const signF = vF >= -0.2 ? 1 : -1;
    const slipFront = Math.atan2(vR - this.yawRate * this.lf, denom) + this.steerAngle * signF;
    const slipRear = Math.atan2(vR + this.yawRate * this.lr, denom);

    const lateralGripCurve = (slip, load, gripCoeff) => {
      const stiffness = 11.4 * (1 - gf * 0.35);
      const peak = load * gripCoeff;
      return -peak * Math.tanh(stiffness * slip * 0.44);
    };

    let fyFront = lateralGripCurve(slipFront, loadFront, this.p.frontGrip * 1.12);
    let fyRear = lateralGripCurve(slipRear, loadRear, this.p.rearGrip * 1.10);

    if (this.handbrake) {
      fyRear *= 0.28;
      brakeDecelForce -= Math.sign(vF) * 6200;
    }

    // Traction circle reduction under excessive wheelspin without TCS
    if (!this.tcsEnabled && Math.abs(driveForce) > maxRearTraction * 0.85) {
      fyRear *= 0.70;
    }

    const totalLongForce = driveForce + brakeDecelForce - dragForce - rollingRes + gravitySlope;
    const totalLatForce = fyFront * Math.cos(this.steerAngle) + fyRear;

    const ax = totalLongForce / this.p.mass;
    const ay = totalLatForce / this.p.mass;
    this.longAccel = ax;
    this.latAccel = ay;

    // Yaw dynamics (crisp rotation + gentle asymmetric grass drag pull when straddling edge)
    const grassPullTorque = -surf.grassBias * Math.min(55, Math.abs(vF)) * 55;
    const yawTorque = (this.lr * fyRear - this.lf * fyFront * Math.cos(this.steerAngle)) + grassPullTorque;
    const yawInertia = this.p.mass * 1.38;
    const baseYawDamp = this.speedMs < 3 ? 3800 : (this.isBraking && this.absEnabled ? 3000 : 2300);
    const yawDamping = -this.yawRate * baseYawDamp;
    const yawAccel = (yawTorque + yawDamping) / yawInertia;

    // Integrate velocities
    const newVF = vF + ax * dt;
    let newVR = vR + ay * dt;
    this.yawRate += yawAccel * dt;

    // Active GT3 stability & self-centering (allows sharp corner rotation without fishtailing)
    if (this.isPlayer && !this.handbrake && Math.abs(vF) > 4) {
      const targetKinematicYaw = (vF / this.wheelbase) * Math.tan(this.steerAngle) * 1.08;
      if (this.absEnabled || this.tcsEnabled) {
        const maxAllowedYaw = Math.abs(targetKinematicYaw) + 0.48;
        if (Math.abs(this.yawRate) > maxAllowedYaw) {
          this.yawRate += (Math.sign(this.yawRate) * maxAllowedYaw - this.yawRate) * Math.min(1, dt * 8.5);
        }
      }
      if (Math.abs(this.steerInput) < 0.05) {
        newVR *= Math.max(0, 1 - dt * (this.isBraking ? 6.5 : 4.2));
        this.yawRate *= Math.max(0, 1 - dt * 5.0);
      }
    }

    if (this.speedMs < 1.2 && throttleCmd < 0.05) {
      newVR *= Math.max(0, 1 - dt * 12);
      this.yawRate *= Math.max(0, 1 - dt * 12);
    }

    this.vel.copy(this.forward).multiplyScalar(newVF).addScaledVector(this.right, newVR);
    this.pos.addScaledVector(this.vel, dt);
    this.yaw += this.yawRate * dt;
    this._updateBasis();

    // Re-project onto track
    let postProj = track.projectPoint(this.pos, this.trackSampleIdx);
    this.trackSampleIdx = postProj.sampleIndex;
    this.trackS = postProj.s;
    this.trackLateral = postProj.lateral;
    this.surfaceNormal.lerp(postProj.sample.normal, Math.min(1, dt * 16)).normalize();

    // 1. Solid physical collision against individual FIA tire barriers (3-circle car hull)
    if (track.getNearbyTireBarriers) {
      const nearbyTires = track.getNearbyTireBarriers(postProj.sampleIndex);
      if (nearbyTires.length > 0) {
        this._resolveTireBarrierCollisions(nearbyTires, track);
        postProj = track.projectPoint(this.pos, this.trackSampleIdx);
        this.trackSampleIdx = postProj.sampleIndex;
        this.trackS = postProj.s;
        this.trackLateral = postProj.lateral;
      }
    }

    // 2. Solid 4-corner chassis containment against steel Armco guardrails
    this._resolveGuardrailCollision(postProj, track);

    // Final road elevation + kerb/grass vertical feel
    const finalProj = track.projectPoint(this.pos, this.trackSampleIdx);
    this.trackSampleIdx = finalProj.sampleIndex;
    this.trackS = finalProj.s;
    this.trackLateral = finalProj.lateral;

    const absPostLat = Math.abs(finalProj.lateral);
    const kerbLift =
      absPostLat >= track.halfWidth - 0.15 &&
      absPostLat <= track.halfWidth + 1.15 &&
      Math.abs(finalProj.sample.curvature) > 0.0065
        ? 0.045
        : 0;
    const grassVerticalJitter =
      this.grassFactor > 0 && this.speedMs > 3
        ? Math.sin(this.grassBumpPhase) * 0.028 * this.grassFactor * Math.min(1, this.speedMs / 25)
        : 0;
    this.pos.y = finalProj.groundY + kerbLift + grassVerticalJitter;

    // Refresh wheel world positions after collision resolution for crisp skidmarks
    this._evaluateWheelSurfaces(finalProj, track);

    // Suspension pitch/roll + grass bumpiness
    const grassPitchJolt =
      this.grassFactor > 0 && this.speedMs > 3
        ? Math.sin(this.grassBumpPhase * 1.15) * 0.012 * this.grassFactor * Math.min(1, this.speedMs / 22)
        : 0;
    const grassRollJolt =
      this.grassFactor > 0 && this.speedMs > 3
        ? Math.cos(this.grassBumpPhase * 0.87) * 0.015 * this.grassFactor * Math.min(1, this.speedMs / 22)
        : 0;

    const targetPitch = Math.max(-0.032, Math.min(0.032, -ax * 0.0018)) + grassPitchJolt;
    const targetRoll = Math.max(-0.036, Math.min(0.036, ay * 0.0020)) + grassRollJolt;
    this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 11);
    this.roll += (targetRoll - this.roll) * Math.min(1, dt * 11);

    // Wheel rotation
    this.wheelSpinAngle += (vF / this.wheelRadius) * dt;

    // Tire slip intensity for audio, smoke & skidmarks
    const avgSlip = Math.max(Math.abs(slipFront), Math.abs(slipRear));
    this.slipIntensity =
      this.speedMs > 4
        ? Math.max(0, Math.min(1, (avgSlip - 0.11) / 0.25))
        : 0;

    // Per-wheel skid intensity: very rare on asphalt (only heavy drift, handbrake, ABS-off lockup, or TCS-off wheelspin)
    const wheelSlipFront = Math.max(
      this.brakeSkidIntensity,
      this.speedMs > 6 ? Math.max(0, (Math.abs(slipFront) - 0.30) / 0.24) : 0
    );
    const wheelSlipRear = Math.max(
      this.brakeSkidIntensity * 0.9,
      this.handbrake && this.speedMs > 5 ? 0.95 : 0,
      !this.tcsEnabled && Math.abs(driveForce) > maxRearTraction * 1.08 && this.speedMs > 2 ? 0.85 : 0,
      this.speedMs > 6 ? Math.max(0, (Math.abs(slipRear) - 0.30) / 0.24) : 0
    );
    this.wheelStates[0].slip = Math.min(1, wheelSlipFront);
    this.wheelStates[1].slip = Math.min(1, wheelSlipFront);
    this.wheelStates[2].slip = Math.min(1, wheelSlipRear);
    this.wheelStates[3].slip = Math.min(1, wheelSlipRear);
  }

  _resolveTireBarrierCollisions(nearbyTires, track) {
    for (let i = 0; i < nearbyTires.length; i++) {
      const tb = nearbyTires[i];
      const tx = tb.pos.x;
      const tz = tb.pos.z;

      for (let c = 0; c < HULL_CIRCLES.length; c++) {
        const hc = HULL_CIRCLES[c];
        const cx = this.pos.x + this.forward.x * hc.z;
        const cz = this.pos.z + this.forward.z * hc.z;

        const dx = cx - tx;
        const dz = cz - tz;
        const minDist = hc.r + tb.radius;
        const distSq = dx * dx + dz * dz;

        if (distSq < minDist * minDist && distSq > 0.00001) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const nz = dz / dist;
          const overlap = minDist - dist;

          // Push car cleanly outside the tire barrier
          this.pos.x += nx * overlap;
          this.pos.z += nz * overlap;

          // Velocity at the contact circle (including rotational velocity)
          // r = forward * hc.z; yawRate * (UP x r) => (-right * hc.z * yawRate)
          const rvx = this.vel.x - this.right.x * (hc.z * this.yawRate);
          const rvz = this.vel.z - this.right.z * (hc.z * this.yawRate);
          const vn = rvx * nx + rvz * nz;

          if (vn < 0) {
            const impactSpeed = -vn;
            // Rubber tire barrier absorbs energy with controlled elastic bounce
            const restitution = 0.38;
            const jn = (1 + restitution) * impactSpeed;

            this.vel.x += nx * jn;
            this.vel.z += nz * jn;

            // Tangential rubber friction scrubs sliding speed along tires
            const tangX = -nz;
            const tangZ = nx;
            const vt = this.vel.x * tangX + this.vel.z * tangZ;
            const frictionDrop = Math.min(Math.abs(vt), impactSpeed * 0.42);
            this.vel.x -= Math.sign(vt) * frictionDrop * tangX;
            this.vel.z -= Math.sign(vt) * frictionDrop * tangZ;
            this.vel.multiplyScalar(0.92);

            // Angular torque from hitting nose/tail corner off-center
            if (Math.abs(hc.z) > 0.1) {
              const rx = this.forward.x * hc.z;
              const rz = this.forward.z * hc.z;
              // 2D cross product r x n (about Y axis: rz*nx - rx*nz)
              const torqueArm = rz * nx - rx * nz;
              this.yawRate += Math.max(-2.4, Math.min(2.4, torqueArm * impactSpeed * 0.14));
            }
            this.yawRate *= 0.65;

            if (impactSpeed > this.wallImpact) {
              this.wallImpact = impactSpeed;
              this.wallImpactType = 'tire';
            }

            // Visually compress/jolt the struck tire stack
            if (track.hitTireBarrier) {
              track.hitTireBarrier(tb, -nx, -nz, impactSpeed);
            }
          }
        }
      }
    }
  }

  _resolveGuardrailCollision(postProj, track) {
    const railLimit = track.barrierOffset - 0.14;
    const rx = postProj.sample.right.x;
    const rz = postProj.sample.right.z;

    let maxExcess = 0;
    let hitSign = 0;

    for (let i = 0; i < CHASSIS_CORNERS.length; i++) {
      const cc = CHASSIS_CORNERS[i];
      const wx = this.pos.x + this.forward.x * cc.z - this.right.x * cc.x;
      const wz = this.pos.z + this.forward.z * cc.z - this.right.z * cc.x;
      const lat = (wx - postProj.sample.pos.x) * rx + (wz - postProj.sample.pos.z) * rz;
      const absLat = Math.abs(lat);
      if (absLat > railLimit) {
        const ex = absLat - railLimit;
        if (ex > maxExcess) {
          maxExcess = ex;
          hitSign = Math.sign(lat);
        }
      }
    }

    if (maxExcess > 0 && hitSign !== 0) {
      this.pos.x -= rx * hitSign * maxExcess;
      this.pos.z -= rz * hitSign * maxExcess;

      const vIntoWall = (this.vel.x * rx + this.vel.z * rz) * hitSign;
      if (vIntoWall > 0) {
        this.vel.x -= rx * hitSign * vIntoWall * 1.28;
        this.vel.z -= rz * hitSign * vIntoWall * 1.28;
        this.vel.multiplyScalar(0.86);

        if (vIntoWall > this.wallImpact) {
          this.wallImpact = vIntoWall;
          this.wallImpactType = 'rail';
        }
      }

      // Gently guide yaw parallel to rail so player never gets wedged
      const tangentYaw = Math.atan2(postProj.sample.tangent.x, postProj.sample.tangent.z);
      let dYaw = tangentYaw - this.yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      this.yaw += dYaw * 0.14;
      this.yawRate *= 0.45;
      this._updateBasis();
    }
  }
}
