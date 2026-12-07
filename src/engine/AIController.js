import * as THREE from 'three';

export class AIController {
  constructor(physics, track, skill = 0.9, preferredLane = 0) {
    this.car = physics;
    this.track = track;
    this.skill = skill; // 0.80 .. 1.02
    this.preferredLane = preferredLane; // -4.5 .. +4.5
    this.dynamicLane = preferredLane;
    this.laneTimer = 0;
  }

  update(dt, allCars) {
    const car = this.car;
    const speed = car.speedMs;

    // Lookahead distance scales with speed
    const lookAheadDist = 14 + speed * 0.48;
    const targetSample = this.track.getSampleAtDistance(car.trackS + lookAheadDist);

    // Scan upcoming corners (30m to 160m ahead) for braking anticipation
    let maxUpcomingCurv = 0;
    for (let d = 22; d <= 155; d += 14) {
      const sp = this.track.getSampleAtDistance(car.trackS + d);
      const c = Math.abs(sp.curvature);
      // Weight nearer corners more heavily
      const weighted = c * (1 - (d - 22) / 210);
      if (weighted > maxUpcomingCurv) maxUpcomingCurv = weighted;
    }

    // Also include immediate curvature
    const immediateCurv = Math.abs(this.track.getSampleAtDistance(car.trackS + 10).curvature);
    const effectiveCurv = Math.max(maxUpcomingCurv, immediateCurv * 0.95);

    // Target cornering speed from lateral acceleration limit (~16-20 m/s^2 for GT3 slicks)
    const maxLatG = (15.5 + this.skill * 4.4);
    let targetSpeed = 95;
    if (effectiveCurv > 0.0022) {
      targetSpeed = Math.sqrt(maxLatG / effectiveCurv);
    }
    targetSpeed = Math.min(92, Math.max(16, targetSpeed * (0.94 + this.skill * 0.08)));

    // Obstacle / traffic avoidance & overtaking
    this.laneTimer -= dt;
    let targetLane = this.preferredLane;
    let carAheadClose = false;

    for (const other of allCars) {
      if (other === car) continue;
      let ds = other.trackS - car.trackS;
      if (ds < -this.track.totalLength * 0.5) ds += this.track.totalLength;
      if (ds > this.track.totalLength * 0.5) ds -= this.track.totalLength;

      if (ds > 2 && ds < 28) {
        const dLat = other.trackLateral - this.dynamicLane;
        if (Math.abs(dLat) < 3.4) {
          if (ds < 10 && other.speedMs < speed) {
            carAheadClose = true;
          }
          // Pick passing side with more track space
          const shiftSide = other.trackLateral > 0 ? -1 : 1;
          targetLane = Math.max(
            -(this.track.halfWidth - 2.4),
            Math.min(this.track.halfWidth - 2.4, other.trackLateral + shiftSide * 4.0)
          );
          this.laneTimer = 1.2;
        }
      }
    }

    if (this.laneTimer <= 0) {
      // Shift slightly toward inside of upcoming corner apex
      const apexBias = -Math.sign(targetSample.curvature) * Math.min(3.5, Math.abs(targetSample.curvature) * 260);
      targetLane = Math.max(
        -(this.track.halfWidth - 2.6),
        Math.min(this.track.halfWidth - 2.6, this.preferredLane * 0.5 + apexBias)
      );
    }

    this.dynamicLane += (targetLane - this.dynamicLane) * Math.min(1, dt * 2.2);

    // Steering toward target point
    const targetWorld = targetSample.pos.clone().addScaledVector(targetSample.right, this.dynamicLane);
    const toTarget = targetWorld.sub(car.pos);
    const targetYaw = Math.atan2(toTarget.x, toTarget.z);
    let yawError = targetYaw - car.yaw;
    while (yawError > Math.PI) yawError -= Math.PI * 2;
    while (yawError < -Math.PI) yawError += Math.PI * 2;

    const steerRatio = Math.max(-1, Math.min(1, yawError / 0.38));
    car.steerInput = steerRatio;

    // Throttle & Brake control
    if (carAheadClose) {
      targetSpeed = Math.min(targetSpeed, speed * 0.85);
    }

    const speedDiff = targetSpeed - speed;
    if (speedDiff > 2.5) {
      car.throttle = Math.min(1, 0.55 + this.skill * 0.45);
      car.brake = 0;
    } else if (speedDiff > -1.5) {
      car.throttle = 0.45;
      car.brake = 0;
    } else {
      car.throttle = 0;
      car.brake = Math.min(1, Math.abs(speedDiff) / 14);
    }
    car.handbrake = false;
  }
}
