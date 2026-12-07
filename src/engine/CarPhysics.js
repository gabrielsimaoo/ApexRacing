import * as THREE from 'three';

const G = 9.81;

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
    this.isBraking = false;
    this.backfireTimer = 0;
    this.onKerb = false;
    this.offTrack = false;
    this.draftFactor = 0;
    this.tcsActive = false;
    this.absActive = false;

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
      this.shiftTimer = 0.12;
      this.backfireTimer = 0.12;
    }
  }

  shiftDown() {
    if (this.gear > 1 && this.shiftTimer <= 0) {
      this.gear -= 1;
      this.shiftTimer = 0.11;
      this.backfireTimer = 0.16;
    } else if (this.gear === 1 && this.speedKmh < 8) {
      this.gear = -1;
      this.shiftTimer = 0.12;
    }
  }

  _getTorqueCurve(rpm) {
    const ratio = rpm / this.p.redlineRpm;
    if (ratio < 0.2) return 0.65;
    if (ratio < 0.45) return 0.65 + ((ratio - 0.2) / 0.25) * 0.27;
    if (ratio < 0.82) return 0.92 + Math.sin(((ratio - 0.45) / 0.37) * Math.PI) * 0.08;
    if (ratio <= 1.0) return 1.0 - ((ratio - 0.82) / 0.18) * 0.15;
    return 0.15; // Rev limiter cut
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

    const absLat = Math.abs(proj.lateral);
    this.onKerb = absLat >= track.halfWidth - 0.3 && absLat <= track.halfWidth + 1.25 && Math.abs(proj.sample.curvature) > 0.0065;
    this.offTrack = absLat > track.halfWidth + 1.25;

    if (!canMove) {
      // Pre-start grid revving
      const targetRpm = this.p.idleRpm + this.throttle * (this.p.redlineRpm * 0.78 - this.p.idleRpm);
      this.rpm += (targetRpm - this.rpm) * Math.min(1, dt * 10);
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

    // Progressive speed-sensitive & brake-stabilized steering (responsive turn-in, smooth center return)
    const speedNorm = Math.min(1, this.speedKmh / 235);
    const brakeSteerScale = this.isPlayer ? (1 - 0.14 * this.brake) : 1.0;
    const maxSteerNow = this.p.maxSteerAngle * (1 - 0.68 * Math.pow(speedNorm, 0.80)) * brakeSteerScale;
    const targetSteer = this.steerInput * maxSteerNow;
    const steerDiff = targetSteer - this.steerAngle;
    const isReturningToCenter = Math.abs(targetSteer) < Math.abs(this.steerAngle) && Math.sign(targetSteer) !== Math.sign(this.steerAngle) || Math.abs(this.steerInput) < 0.05;
    const steerRate = this.isPlayer
      ? (isReturningToCenter ? 4.2 : (3.15 - 0.85 * speedNorm))
      : 6.0;
    this.steerAngle += Math.sign(steerDiff) * Math.min(Math.abs(steerDiff), steerRate * dt);

    // Auto gearbox & reverse handling
    let throttleCmd = this.throttle;
    let brakeCmd = this.brake;

    if (this.autoGear) {
      if (this.gear === -1) {
        if (this.throttle > 0.2 && this.vForward > -1.5) {
          this.gear = 1;
        }
      } else if (this.brake > 0.35 && Math.abs(this.vForward) < 0.4 && this.throttle < 0.1) {
        this.gear = -1;
      }

      if (this.gear === -1) {
        // Swap meaning of brake/throttle when reversing automatically
        throttleCmd = this.brake;
        brakeCmd = this.throttle;
      } else if (this.shiftTimer <= 0) {
        if (this.rpm >= this.p.shiftUpRpm && this.gear < this.p.gearRatios.length && vF > 4) {
          this.shiftUp();
        } else if (this.rpm <= this.p.shiftDownRpm && this.gear > 1) {
          this.shiftDown();
        }
      }
    }

    // Engine RPM & drive force
    const gearRatio = this.gear === -1 ? -3.1 : this.p.gearRatios[Math.max(0, this.gear - 1)];
    const totalRatio = Math.abs(gearRatio) * this.p.finalDrive;
    const wheelRpm = (Math.abs(vF) / (2 * Math.PI * this.wheelRadius)) * 60;
    const coupledRpm = Math.max(this.p.idleRpm, wheelRpm * totalRatio);

    if (this.shiftTimer > 0) {
      this.rpm += (coupledRpm * 0.92 - this.rpm) * Math.min(1, dt * 14);
    } else {
      const clutchSlipRpm = throttleCmd > 0.1 && this.speedKmh < 38 ? this.p.idleRpm + throttleCmd * 3400 : this.p.idleRpm;
      const targetRpm = Math.min(this.p.redlineRpm * 1.02, Math.max(coupledRpm, clutchSlipRpm));
      this.rpm += (targetRpm - this.rpm) * Math.min(1, dt * 16);
    }

    let torque = this.p.maxTorqueNm * this._getTorqueCurve(this.rpm) * throttleCmd;
    if (this.shiftTimer > 0) torque *= 0.15;

    let driveForce = (torque * totalRatio * 0.90) / this.wheelRadius;
    if (this.gear === -1) driveForce = -driveForce * 0.65;

    // Aerodynamics: Drag (reduced by slipstream!) + Downforce
    const airDensity = 1.225;
    const frontalArea = 2.05;
    const effectiveDrag = this.p.dragCoeff * (1 - 0.22 * this.draftFactor);
    const dragForce = 0.5 * airDensity * frontalArea * effectiveDrag * this.speedMs * vF;
    const downforce = 0.5 * airDensity * this.p.downforceCoeff * this.speedMs * this.speedMs;

    // Rolling resistance + slope gravity
    const surfaceDrag = this.offTrack ? 420 : (this.onKerb ? 85 : 38);
    const rollingRes = surfaceDrag * Math.sign(vF) + (this.offTrack ? vF * 28 : vF * 1.4);
    const slopeSin = proj.sample.tangent.dot(new THREE.Vector3(0, 1, 0)) *
      Math.sign(this.forward.dot(proj.sample.tangent));
    const gravitySlope = -this.p.mass * G * slopeSin * 0.85;

    // Surface grip modifier (GT3 racing slicks ~1.28x base friction)
    const surfaceGrip = (this.offTrack ? 0.56 : (this.onKerb ? 0.96 : 1.0)) * 1.28;
    const staticWeight = this.p.mass * G * surfaceGrip;
    const aeroLoad = downforce * surfaceGrip;

    // Controlled weight transfer + rear-biased GT3 wing downforce (42% front / 58% rear)
    const weightTransfer = Math.max(-900, Math.min(900, (this.longAccel * this.p.mass * 0.22) / this.wheelbase));
    const loadFront = Math.max(1600, staticWeight * 0.48 + aeroLoad * 0.42 - weightTransfer);
    const loadRear = Math.max(1800, staticWeight * 0.52 + aeroLoad * 0.58 + weightTransfer);
    const totalVerticalLoad = loadFront + loadRear;

    // TCS check on drive force
    const maxRearTraction = loadRear * this.p.rearGrip * 1.32;
    this.tcsActive = false;
    if (this.tcsEnabled && Math.abs(driveForce) > maxRearTraction) {
      driveForce = Math.sign(driveForce) * maxRearTraction * 0.97;
      this.tcsActive = true;
    }

    // Braking force + ABS
    let brakeDecelForce = 0;
    this.absActive = false;
    this.isBraking = brakeCmd > 0.08 && this.gear !== -1;
    if (brakeCmd > 0.01) {
      const maxBrakeGrip = totalVerticalLoad * 1.22;
      let rawBrake = this.p.brakeForce * brakeCmd;
      if (this.absEnabled && rawBrake > maxBrakeGrip) {
        rawBrake = maxBrakeGrip * 0.98;
        this.absActive = true;
      }
      if (Math.abs(vF) > 0.5) {
        brakeDecelForce = -Math.sign(vF) * rawBrake;
      } else {
        brakeDecelForce = -vF * this.p.mass * 12;
      }
    }

    // Lateral tire physics (bicycle model with smooth Pacejka-like saturation)
    const denom = Math.max(Math.abs(vF), 3.5);
    const signF = vF >= -0.2 ? 1 : -1;
    const slipFront = Math.atan2(vR - this.yawRate * this.lf, denom) + this.steerAngle * signF;
    const slipRear = Math.atan2(vR + this.yawRate * this.lr, denom);

    const lateralGripCurve = (slip, load, gripCoeff) => {
      const stiffness = 9.2;
      const peak = load * gripCoeff;
      return -peak * Math.tanh(stiffness * slip * 0.40);
    };

    // Balanced GT3 lateral grip (crisp front turn-in with stable rear)
    let fyFront = lateralGripCurve(slipFront, loadFront, this.p.frontGrip * 1.04);
    let fyRear = lateralGripCurve(slipRear, loadRear, this.p.rearGrip * 1.05);

    if (this.handbrake) {
      fyRear *= 0.30;
      brakeDecelForce -= Math.sign(vF) * 5200;
    }

    // Slight traction circle reduction when applying heavy throttle without TCS
    if (!this.tcsEnabled && Math.abs(driveForce) > maxRearTraction * 0.85) {
      fyRear *= 0.72;
    }

    const totalLongForce = driveForce + brakeDecelForce - dragForce - rollingRes + gravitySlope;
    const totalLatForce = fyFront * Math.cos(this.steerAngle) + fyRear;

    const ax = totalLongForce / this.p.mass;
    const ay = totalLatForce / this.p.mass;
    this.longAccel = ax;
    this.latAccel = ay;

    // Balanced yaw damping (agile turn-in without fishtailing)
    const yawTorque = (this.lr * fyRear - this.lf * fyFront * Math.cos(this.steerAngle));
    const yawInertia = this.p.mass * 1.55;
    const baseYawDamp = this.speedMs < 3 ? 3800 : (this.isBraking && this.absEnabled ? 3400 : 2550);
    const yawDamping = -this.yawRate * baseYawDamp;
    const yawAccel = (yawTorque + yawDamping) / yawInertia;

    // Integrate velocities
    const newVF = vF + ax * dt;
    let newVR = vR + ay * dt;
    this.yawRate += yawAccel * dt;

    // Active GT3 stability & self-centering damping (prevents oscillating sideways on straight)
    if (this.isPlayer && !this.handbrake && Math.abs(vF) > 4) {
      const targetKinematicYaw = (vF / this.wheelbase) * Math.tan(this.steerAngle) * 1.02;
      if (this.absEnabled || this.tcsEnabled) {
        const maxAllowedYaw = Math.abs(targetKinematicYaw) + 0.34;
        if (Math.abs(this.yawRate) > maxAllowedYaw) {
          this.yawRate += (Math.sign(this.yawRate) * maxAllowedYaw - this.yawRate) * Math.min(1, dt * 9);
        }
      }
      if (Math.abs(this.steerInput) < 0.05) {
        newVR *= Math.max(0, 1 - dt * (this.isBraking ? 6.0 : 3.8));
        this.yawRate *= Math.max(0, 1 - dt * 4.5);
      }
    }

    // Low-speed lateral snap damping to prevent sliding when stationary
    if (this.speedMs < 1.2 && throttleCmd < 0.05) {
      newVR *= Math.max(0, 1 - dt * 12);
      this.yawRate *= Math.max(0, 1 - dt * 12);
    }

    this.vel.copy(this.forward).multiplyScalar(newVF).addScaledVector(this.right, newVR);
    this.pos.addScaledVector(this.vel, dt);
    this.yaw += this.yawRate * dt;

    // Re-project to enforce road elevation & barrier collision
    const postProj = track.projectPoint(this.pos, this.trackSampleIdx);
    this.trackSampleIdx = postProj.sampleIndex;
    this.trackS = postProj.s;
    this.trackLateral = postProj.lateral;
    this.surfaceNormal.lerp(postProj.sample.normal, Math.min(1, dt * 16)).normalize();

    const absPostLat = Math.abs(postProj.lateral);
    const kerbLift = (absPostLat >= track.halfWidth - 0.15 && absPostLat <= track.halfWidth + 1.15 && Math.abs(postProj.sample.curvature) > 0.0065) ? 0.045 : 0;
    this.pos.y = postProj.groundY + kerbLift;

    // Guardrail / tire barrier bounce
    const hasTireBarrier = Math.abs(postProj.sample.curvature) > 0.0115 &&
      Math.sign(postProj.lateral) === (-Math.sign(postProj.sample.curvature) || 1);
    const maxLat = track.barrierOffset - (hasTireBarrier ? 1.75 : 1.15);
    if (absPostLat > maxLat) {
      const sign = Math.sign(postProj.lateral);
      const excess = absPostLat - maxLat;
      this.pos.addScaledVector(postProj.sample.right, -sign * excess);
      this.trackLateral = sign * maxLat;
      const clampedSurface = postProj.sample.pos.clone()
        .addScaledVector(postProj.sample.right, this.trackLateral)
        .addScaledVector(postProj.sample.normal, 0.03);
      this.pos.y = clampedSurface.y;

      const vIntoWall = this.vel.dot(postProj.sample.right) * sign;
      if (vIntoWall > 0) {
        this.vel.addScaledVector(postProj.sample.right, -sign * vIntoWall * 1.25);
        this.vel.multiplyScalar(0.84);
      }
      // Gently align yaw along barrier tangent to prevent getting stuck
      const tangentYaw = Math.atan2(postProj.sample.tangent.x, postProj.sample.tangent.z);
      let dYaw = tangentYaw - this.yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      this.yaw += dYaw * 0.12;
      this.yawRate *= 0.4;
    }

    // Balanced GT3 racing suspension pitch/roll (~1.8 deg max cornering lean)
    const targetPitch = Math.max(-0.024, Math.min(0.024, -ax * 0.0016));
    const targetRoll = Math.max(-0.032, Math.min(0.032, ay * 0.0020));
    this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 9);
    this.roll += (targetRoll - this.roll) * Math.min(1, dt * 9);

    // Wheel rotation
    this.wheelSpinAngle += (vF / this.wheelRadius) * dt;

    // Tire slip intensity for audio & smoke
    const avgSlip = Math.max(Math.abs(slipFront), Math.abs(slipRear));
    this.slipIntensity = this.speedMs > 4
      ? Math.max(0, Math.min(1, (avgSlip - 0.12) / 0.28))
      : 0;
  }
}
