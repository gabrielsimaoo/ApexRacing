import * as THREE from 'three';

let sharedBeamTex = null;
function getHeadlightPoolTexture() {
  if (sharedBeamTex) return sharedBeamTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(128, 220, 8, 128, 120, 130);
  grad.addColorStop(0.0, 'rgba(255, 250, 224, 0.95)');
  grad.addColorStop(0.35, 'rgba(254, 243, 199, 0.55)');
  grad.addColorStop(0.75, 'rgba(224, 242, 254, 0.16)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  sharedBeamTex = new THREE.CanvasTexture(canvas);
  sharedBeamTex.colorSpace = THREE.SRGBColorSpace;
  return sharedBeamTex;
}

export class CarModel {
  constructor(colors, options = {}) {
    this.root = new THREE.Group();
    this.bodyGroup = new THREE.Group();
    this.root.add(this.bodyGroup);

    this.frontSteerPivots = [];
    this.wheelSpinGroups = [];
    this.brakeLights = [];
    this.backfireMeshes = [];
    this.headlightSpot = null;

    this._buildCar(colors, options);
  }

  _addBox(w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0, castShadow = true) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    this.bodyGroup.add(mesh);
    return mesh;
  }

  _addWing(width, y, z, chord, pylonSpacing, paintMat, carbonMat, swanNeck = true) {
    this._addBox(width, 0.05, chord, carbonMat, 0, y, z, -0.11, 0, 0);
    for (const sx of [-width * 0.5, width * 0.5]) {
      this._addBox(0.04, 0.28, chord + 0.12, paintMat, sx, y - 0.04, z);
    }
    for (const sx of [-pylonSpacing, pylonSpacing]) {
      const pylonZ = swanNeck ? z + 0.14 : z + 0.04;
      this._addBox(0.05, y - 0.68, 0.14, carbonMat, sx, 0.68 + (y - 0.68) * 0.5, pylonZ, swanNeck ? -0.18 : 0.05);
    }
  }

  _addExhausts(xOffsets, y, z, radius, exhaustMat, flameMat) {
    for (const sx of xOffsets) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.18, 10), exhaustMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(sx, y, z);
      this.bodyGroup.add(pipe);

      const flame = new THREE.Mesh(new THREE.ConeGeometry(radius * 1.35, 0.38, 8), flameMat);
      flame.rotation.x = -Math.PI / 2;
      flame.position.set(sx, y, z - 0.18);
      this.bodyGroup.add(flame);
      this.backfireMeshes.push(flame);
    }
  }

  _addTaillightMesh(geo, x, y, z, rx = 0, ry = 0) {
    const tlMat = new THREE.MeshStandardMaterial({
      color: '#7f1d1d',
      emissive: '#ef4444',
      emissiveIntensity: 0.6,
    });
    const tl = new THREE.Mesh(geo, tlMat);
    tl.position.set(x, y, z);
    tl.rotation.set(rx, ry, 0);
    this.bodyGroup.add(tl);
    this.brakeLights.push(tlMat);
    return tl;
  }

  _buildCar(colors, options) {
    const style = options.bodyStyle || 'valkyrie-gt3';
    const primary = colors.primary || '#e11d48';
    const accent = colors.accent || '#ffffff';
    const caliper = colors.caliper || '#facc15';

    const paintMat = new THREE.MeshStandardMaterial({
      color: primary,
      metalness: 0.58,
      roughness: 0.22,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: accent,
      metalness: 0.35,
      roughness: 0.28,
    });
    const carbonMat = new THREE.MeshStandardMaterial({
      color: '#18181b',
      metalness: 0.25,
      roughness: 0.48,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      metalness: 0.9,
      roughness: 0.18,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#090d16',
      metalness: 0.92,
      roughness: 0.08,
    });
    const hlMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: style === 'sovereign-amg-gt3' || style === 'bavaria-m4-gt3' ? '#fef08a' : '#e0f2fe',
      emissiveIntensity: options.nightMode ? 3.8 : 1.35,
    });
    const exhaustMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.9, roughness: 0.2 });
    const flameMat = new THREE.MeshBasicMaterial({ color: '#fb923c', transparent: true, opacity: 0 });

    // Common carbon splitter & rear diffuser fins
    this._addBox(2.00, 0.07, 4.58, carbonMat, 0, 0.21, 0.04);
    for (let f = -0.52; f <= 0.52; f += 0.26) {
      this._addBox(0.04, 0.16, 0.36, carbonMat, f, 0.24, -2.14, 0, 0, 0, false);
    }

    // Side mirrors
    const mirrorZ = style === 'sovereign-amg-gt3' ? 0.12 : style === 'valkyrie-gt3' ? 0.55 : 0.40;
    for (const sx of [-0.88, 0.88]) {
      this._addBox(0.20, 0.08, 0.16, carbonMat, sx, 0.78, mirrorZ);
    }

    if (style === 'apex-911-rsr') {
      // === APEX 911 RSR: Curved sloping nose, raised round fender pods, teardrop cabin, full-width rear bar, massive RSR wing ===
      this._addBox(1.88, 0.38, 4.30, paintMat, 0, 0.42, -0.02);
      // Low sloping Porsche center bonnet
      this._addBox(1.22, 0.14, 1.48, paintMat, 0, 0.57, 1.32, 0.18, 0, 0);
      this._addBox(0.30, 0.02, 1.48, accentMat, 0, 0.65, 1.32, 0.18, 0, 0, false);
      // Iconic raised rounded front fender pods & frog-eye oval headlights
      for (const sx of [-0.72, 0.72]) {
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 1.25, 14), paintMat);
        pod.rotation.x = Math.PI / 2 + 0.12;
        pod.position.set(sx, 0.56, 1.40);
        pod.castShadow = true;
        this.bodyGroup.add(pod);

        const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 14), hlMat);
        hl.rotation.x = Math.PI / 2 - 0.35;
        hl.position.set(sx, 0.56, 2.02);
        this.bodyGroup.add(hl);
      }
      // Flared rear haunches
      for (const sx of [-0.88, 0.88]) {
        this._addBox(0.28, 0.36, 1.25, paintMat, sx, 0.58, -1.35);
      }
      // Teardrop fastback cabin + rear engine deck
      this._addBox(1.38, 0.42, 1.60, glassMat, 0, 0.84, -0.05);
      this._addBox(1.26, 0.08, 1.05, paintMat, 0, 1.06, -0.10);
      this._addBox(0.30, 0.02, 1.06, accentMat, 0, 1.105, -0.10, 0, 0, 0, false);
      // Sloped fastback rear louvers
      this._addBox(1.28, 0.12, 1.22, carbonMat, 0, 0.78, -1.30, -0.24, 0, 0);
      this._addBox(1.76, 0.16, 0.85, paintMat, 0, 0.65, -1.68);
      // Massive far-rear RSR swan-neck wing
      this._addWing(2.08, 1.20, -2.14, 0.38, 0.44, paintMat, carbonMat, true);
      // Full-width LED taillight strip + twin center exhausts
      this._addTaillightMesh(new THREE.BoxGeometry(1.62, 0.07, 0.06), 0, 0.60, -2.18);
      this._addExhausts([-0.14, 0.14], 0.27, -2.19, 0.065, exhaustMat, flameMat);

    } else if (style === 'bavaria-m4-gt3') {
      // === BAVARIA M4 GT3: Muscular power-dome hood, twin-kidney grille, boxy coupe cabin, quad outboard exhausts ===
      this._addBox(1.92, 0.44, 4.38, paintMat, 0, 0.44, 0.0);
      // Muscular hood + central power dome + dark hood vents
      this._addBox(1.80, 0.18, 1.62, paintMat, 0, 0.68, 1.28, 0.07, 0, 0);
      this._addBox(0.62, 0.08, 1.24, paintMat, 0, 0.77, 1.20, 0.07, 0, 0);
      this._addBox(0.18, 0.02, 1.60, accentMat, -0.26, 0.775, 1.28, 0.07, 0, 0, false);
      this._addBox(0.18, 0.02, 1.60, accentMat, 0.26, 0.775, 1.28, 0.07, 0, 0, false);
      for (const sx of [-0.48, 0.48]) {
        this._addBox(0.28, 0.03, 0.44, carbonMat, sx, 0.77, 1.32, 0.07, 0, 0, false);
      }
      // Twin-kidney aggressive grille + yellow DTM fang headlights
      for (const sx of [-0.21, 0.21]) {
        this._addBox(0.32, 0.34, 0.08, carbonMat, sx, 0.42, 2.18);
        this._addBox(0.36, 0.04, 0.09, accentMat, sx, 0.59, 2.18, 0, 0, 0, false);
      }
      for (const sx of [-0.68, 0.68]) {
        this._addBox(0.34, 0.09, 0.08, hlMat, sx, 0.54, 2.17, 0, sx > 0 ? -0.12 : 0.12, 0, false);
      }
      // Flared boxy fenders
      for (const sx of [-0.90, 0.90]) {
        for (const sz of [1.32, -1.40]) {
          this._addBox(0.26, 0.32, 1.08, paintMat, sx, 0.56, sz);
        }
      }
      // Coupe greenhouse + trunk deck + GT3 wing
      this._addBox(1.44, 0.46, 1.68, glassMat, 0, 0.88, -0.18);
      this._addBox(1.36, 0.07, 1.18, paintMat, 0, 1.12, -0.24);
      this._addBox(1.82, 0.16, 1.02, paintMat, 0, 0.70, -1.58);
      this._addBox(1.76, 0.08, 0.14, carbonMat, 0, 0.80, -2.06); // Ducktail trunk lip
      this._addWing(1.94, 1.16, -1.98, 0.32, 0.40, paintMat, carbonMat, false);
      // L-shaped taillights & quad outboard exhausts
      for (const sx of [-0.66, 0.66]) {
        this._addTaillightMesh(new THREE.BoxGeometry(0.44, 0.07, 0.06), sx, 0.62, -2.20);
        this._addTaillightMesh(new THREE.BoxGeometry(0.10, 0.15, 0.06), sx + (sx > 0 ? 0.18 : -0.18), 0.56, -2.20);
      }
      this._addExhausts([-0.62, -0.46, 0.46, 0.62], 0.27, -2.20, 0.045, exhaustMat, flameMat);

    } else if (style === 'sovereign-amg-gt3') {
      // === SOVEREIGN AMG GT3: Extra-long sweeping hood, cab-back stance, Panamericana vertical grille, wide stance ===
      this._addBox(1.96, 0.42, 4.44, paintMat, 0, 0.43, 0.02);
      // Long sweeping V8 hood + twin longitudinal accent stripes
      this._addBox(1.84, 0.16, 2.02, paintMat, 0, 0.66, 1.06, 0.09, 0, 0);
      this._addBox(0.32, 0.02, 2.00, accentMat, 0, 0.745, 1.06, 0.09, 0, 0, false);
      // Hood louver vent
      this._addBox(0.75, 0.03, 0.36, carbonMat, 0, 0.73, 1.25, 0.09, 0, 0, false);
      // Wide Panamericana grille with vertical chrome bars
      this._addBox(1.16, 0.28, 0.08, carbonMat, 0, 0.40, 2.22);
      for (let gx = -0.48; gx <= 0.48; gx += 0.12) {
        this._addBox(0.03, 0.25, 0.09, chromeMat, gx, 0.40, 2.23, 0, 0, 0, false);
      }
      // Swept amber-glow headlights
      for (const sx of [-0.72, 0.72]) {
        this._addBox(0.30, 0.11, 0.14, hlMat, sx, 0.54, 2.14, 0.15, sx > 0 ? -0.22 : 0.22, 0, false);
      }
      // Fender side gill vents + muscular arches
      for (const sx of [-0.94, 0.94]) {
        this._addBox(0.24, 0.30, 1.15, paintMat, sx, 0.56, 1.32);
        this._addBox(0.26, 0.32, 1.05, paintMat, sx, 0.57, -1.42);
        this._addBox(0.04, 0.20, 0.34, carbonMat, sx * 1.04, 0.52, 0.58, 0, 0, 0, false);
      }
      // Cab-backward greenhouse & short fastback tail
      this._addBox(1.42, 0.42, 1.45, glassMat, 0, 0.85, -0.52);
      this._addBox(1.32, 0.07, 0.96, paintMat, 0, 1.07, -0.56);
      this._addBox(1.80, 0.14, 0.78, paintMat, 0, 0.68, -1.72);
      this._addWing(1.98, 1.12, -2.04, 0.34, 0.44, paintMat, carbonMat, true);
      // Slim horizontal slit taillights + wide-spaced exhausts
      for (const sx of [-0.64, 0.64]) {
        this._addTaillightMesh(new THREE.BoxGeometry(0.48, 0.06, 0.06), sx, 0.58, -2.21);
      }
      this._addExhausts([-0.68, 0.68], 0.26, -2.20, 0.062, exhaustMat, flameMat);

    } else {
      // === VALKYRIE GT3 R: Low wedge Italian mid-engine V10, dive canards, roof snorkel, side intakes, glass engine bay ===
      this._addBox(1.92, 0.38, 4.38, paintMat, 0, 0.41, 0.0);
      // Steep wedge nose
      this._addBox(1.74, 0.15, 1.54, paintMat, 0, 0.58, 1.34, 0.16, 0, 0);
      this._addBox(0.34, 0.02, 1.54, accentMat, 0, 0.66, 1.34, 0.16, 0, 0, false);
      // Front aero canards (dive planes)
      for (const sx of [-0.98, 0.98]) {
        this._addBox(0.18, 0.03, 0.34, carbonMat, sx, 0.36, 1.98, 0.12, 0, sx > 0 ? -0.18 : 0.18);
      }
      // Sharp horizontal blade headlights
      for (const sx of [-0.66, 0.66]) {
        this._addBox(0.36, 0.07, 0.12, hlMat, sx, 0.49, 2.15, 0.18, sx > 0 ? -0.16 : 0.16, 0, false);
      }
      // Side air intake scoops + flared fenders
      for (const sx of [-0.90, 0.90]) {
        this._addBox(0.24, 0.28, 1.02, paintMat, sx, 0.53, 1.32);
        this._addBox(0.28, 0.32, 1.15, paintMat, sx, 0.57, -1.36);
        this._addBox(0.12, 0.26, 0.55, carbonMat, sx * 1.03, 0.52, -0.52);
      }
      // Forward-biased exotic cabin + roof air snorkel
      this._addBox(1.38, 0.42, 1.62, glassMat, 0, 0.82, 0.04);
      this._addBox(1.26, 0.06, 0.96, paintMat, 0, 1.04, 0.02);
      this._addBox(0.26, 0.12, 0.72, carbonMat, 0, 1.11, -0.26); // Roof V10 snorkel
      // Louvered mid-engine bay cover
      this._addBox(1.24, 0.10, 1.10, glassMat, 0, 0.72, -1.30, -0.10, 0, 0);
      for (let ez = -0.98; ez >= -1.62; ez -= 0.16) {
        this._addBox(0.95, 0.03, 0.05, carbonMat, 0, 0.76 - (ez + 1.3) * 0.06, ez, 0, 0, 0, false);
      }
      this._addBox(1.80, 0.14, 0.90, paintMat, 0, 0.66, -1.66);
      this._addWing(1.98, 1.16, -2.02, 0.34, 0.40, paintMat, carbonMat, true);
      // Twin-pod taillights & high-mount dual center exhausts
      for (const sx of [-0.72, -0.50, 0.50, 0.72]) {
        this._addTaillightMesh(new THREE.BoxGeometry(0.16, 0.10, 0.06), sx, 0.58, -2.20);
      }
      this._addExhausts([-0.18, 0.18], 0.34, -2.20, 0.058, exhaustMat, flameMat);
    }

    if (options.nightMode) {
      if (!options.isPlayer) {
        // Subtle forward asphalt glow for AI cars (visible ahead and in rear-view)
        const poolGeo = new THREE.PlaneGeometry(4.4, 18);
        poolGeo.rotateX(-Math.PI / 2);
        const poolMat = new THREE.MeshBasicMaterial({
          map: getHeadlightPoolTexture(),
          transparent: true,
          opacity: 0.14,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const pool = new THREE.Mesh(poolGeo, poolMat);
        pool.position.set(0, 0.08, 2.2 + 9);
        this.bodyGroup.add(pool);
      } else {
        // Balanced dual low-beams + long-throw center high-beam (no blown-out glare)
        for (const sx of [-0.66, 0.66]) {
          const lowBeam = new THREE.SpotLight('#fffbeb', 190, 135, Math.PI / 4.2, 0.72, 1.05);
          lowBeam.position.set(sx, 0.56, 2.15);
          const lowTarget = new THREE.Object3D();
          lowTarget.position.set(sx * 0.8, -0.45, 34);
          this.bodyGroup.add(lowTarget);
          lowBeam.target = lowTarget;
          this.bodyGroup.add(lowBeam);
        }

        const highBeam = new THREE.SpotLight('#ffffff', 260, 195, Math.PI / 5.5, 0.62, 1.05);
        highBeam.position.set(0, 0.62, 2.18);
        const highTarget = new THREE.Object3D();
        highTarget.position.set(0, -0.3, 62);
        this.bodyGroup.add(highTarget);
        highBeam.target = highTarget;
        this.bodyGroup.add(highBeam);
        this.headlightSpot = highBeam;
      }
    }

    // 4 Wheels
    this._buildWheels(caliper);
  }

  _buildWheels(caliper) {
    const tireGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.28, 20);
    tireGeo.rotateZ(Math.PI / 2);
    const tireMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.85 });

    const rimGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.29, 14);
    rimGeo.rotateZ(Math.PI / 2);
    const rimMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.85, roughness: 0.2 });

    const spokeGeo = new THREE.BoxGeometry(0.30, 0.36, 0.05);
    const calMat = new THREE.MeshStandardMaterial({ color: caliper, roughness: 0.35 });

    const wheelCoords = [
      { x: 0.88, y: 0.34, z: 1.32, front: true },
      { x: -0.88, y: 0.34, z: 1.32, front: true },
      { x: 0.90, y: 0.34, z: -1.40, front: false },
      { x: -0.90, y: 0.34, z: -1.40, front: false },
    ];

    for (const wc of wheelCoords) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(wc.x, wc.y, wc.z);
      this.root.add(steerPivot);

      const spinGroup = new THREE.Group();
      steerPivot.add(spinGroup);

      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.castShadow = true;
      const rim = new THREE.Mesh(rimGeo, rimMat);
      const spoke1 = new THREE.Mesh(spokeGeo, rimMat);
      const spoke2 = new THREE.Mesh(spokeGeo, rimMat);
      spoke2.rotation.x = Math.PI / 3;
      const spoke3 = new THREE.Mesh(spokeGeo, rimMat);
      spoke3.rotation.x = -Math.PI / 3;

      spinGroup.add(tire, rim, spoke1, spoke2, spoke3);

      const cal = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.14, 0.12), calMat);
      cal.position.set(wc.x > 0 ? -0.05 : 0.05, 0.06, -0.14);
      steerPivot.add(cal);

      if (wc.front) this.frontSteerPivots.push(steerPivot);
      this.wheelSpinGroups.push(spinGroup);
    }
  }

  updateFromPhysics(physics) {
    this.root.position.copy(physics.pos);

    const n = physics.surfaceNormal;
    const fx = Math.sin(physics.yaw);
    const fz = Math.cos(physics.yaw);
    const dot = fx * n.x + fz * n.z;
    const fwd = new THREE.Vector3(fx - dot * n.x, -dot * n.y, fz - dot * n.z).normalize();
    const left = new THREE.Vector3().crossVectors(n, fwd).normalize();
    const basis = new THREE.Matrix4().makeBasis(left, n, fwd);
    this.root.quaternion.setFromRotationMatrix(basis);

    this.bodyGroup.rotation.x = physics.pitch;
    this.bodyGroup.rotation.z = -physics.roll;

    for (const pivot of this.frontSteerPivots) {
      pivot.rotation.y = physics.steerAngle;
    }
    for (const spin of this.wheelSpinGroups) {
      spin.rotation.x = physics.wheelSpinAngle;
    }

    const brakeIntensity = physics.isBraking ? 4.2 : 0.55;
    for (const tlMat of this.brakeLights) {
      tlMat.emissiveIntensity = brakeIntensity;
    }

    const flameOp = physics.backfireTimer > 0 ? (physics.backfireTimer / 0.16) * 0.9 : 0;
    for (const f of this.backfireMeshes) {
      f.material.opacity = flameOp;
      f.visible = flameOp > 0.02;
    }
  }
}
