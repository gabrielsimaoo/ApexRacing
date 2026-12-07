import * as THREE from 'three';

function createTireMarkTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 64, 32);

  // Feathered tire tread profile across width (U = 0..1)
  const grad = ctx.createLinearGradient(0, 0, 64, 0);
  grad.addColorStop(0.00, 'rgba(255,255,255,0.0)');
  grad.addColorStop(0.14, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.32, 'rgba(255,255,255,1.0)');
  grad.addColorStop(0.46, 'rgba(255,255,255,0.68)'); // Subtle center tread groove
  grad.addColorStop(0.54, 'rgba(255,255,255,0.68)');
  grad.addColorStop(0.68, 'rgba(255,255,255,1.0)');
  grad.addColorStop(0.86, 'rgba(255,255,255,0.85)');
  grad.addColorStop(1.00, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 32);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export class SkidMarks {
  constructor(maxQuads = 3600) {
    this.maxQuads = maxQuads;
    this.cursor = 0;

    // Timed fade-out tracking per quad (hold full for 7s, fade smoothly over next 5s -> gone after 12s)
    this.holdDuration = 7.0;
    this.fadeDuration = 5.0;
    this.maxAge = this.holdDuration + this.fadeDuration;
    this.quadAges = new Float32Array(maxQuads);
    this.quadAges.fill(-1); // -1 = inactive
    this.quadBaseAlpha0 = new Float32Array(maxQuads);
    this.quadBaseAlpha1 = new Float32Array(maxQuads);
    this.activeQuadCount = 0;

    const vertCount = maxQuads * 4;
    const positions = new Float32Array(vertCount * 3);
    const colors = new Float32Array(vertCount * 4);
    const uvs = new Float32Array(vertCount * 2);
    const indices = new Uint32Array(maxQuads * 6);

    for (let q = 0; q < maxQuads; q++) {
      const vb = q * 4;
      const ib = q * 6;
      indices[ib] = vb;
      indices[ib + 1] = vb + 1;
      indices[ib + 2] = vb + 2;
      indices[ib + 3] = vb + 1;
      indices[ib + 4] = vb + 3;
      indices[ib + 5] = vb + 2;

      uvs[vb * 2] = 0;
      uvs[vb * 2 + 1] = 0;
      uvs[(vb + 1) * 2] = 1;
      uvs[(vb + 1) * 2 + 1] = 0;
      uvs[(vb + 2) * 2] = 0;
      uvs[(vb + 2) * 2 + 1] = 1;
      uvs[(vb + 3) * 2] = 1;
      uvs[(vb + 3) * 2 + 1] = 1;
    }

    this.geometry = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(positions, 3);
    this.posAttr.setUsage(THREE.DynamicDrawUsage);
    this.colAttr = new THREE.BufferAttribute(colors, 4);
    this.colAttr.setUsage(THREE.DynamicDrawUsage);

    this.geometry.setAttribute('position', this.posAttr);
    this.geometry.setAttribute('color', this.colAttr);
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    this.geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 5000);

    const material = new THREE.MeshBasicMaterial({
      map: createTireMarkTexture(),
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;

    this.trails = new Map();
    this._tmpLeft = new THREE.Vector3();
    this._tmpRight = new THREE.Vector3();
    this._tmpDir = new THREE.Vector3();
    this._tmpSide = new THREE.Vector3();
    this._dirty = false;
  }

  updateForCar(carId, physics) {
    const speed = physics.speedMs;
    const wheels = physics.wheelStates;
    const normal = physics.surfaceNormal;

    for (let w = 0; w < 4; w++) {
      const ws = wheels[w];
      const key = carId * 4 + w;
      let trail = this.trails.get(key);
      if (!trail) {
        trail = {
          active: false,
          prevPos: new THREE.Vector3(),
          prevLeft: new THREE.Vector3(),
          prevRight: new THREE.Vector3(),
          prevR: 0,
          prevG: 0,
          prevB: 0,
          prevA: 0,
        };
        this.trails.set(key, trail);
      }

      // Determine whether this wheel should leave a visible mark & what material/color
      let intensity = 0;
      let r = 0.05;
      let g = 0.05;
      let b = 0.06;
      let halfW = 0.16;

      if (ws.onGrass && speed > 1.2) {
        // Muddy crushed-grass tire tracks! Always full & visible when off-track on grass
        r = 0.15;
        g = 0.10;
        b = 0.05;
        halfW = 0.19;
        intensity = Math.min(0.84, 0.52 + Math.min(1, speed / 20) * 0.24 + ws.slip * 0.15);
      } else if (ws.slip > 0.52 && speed > 5.0) {
        // Rare black rubber skidmarks on asphalt (only extreme slide / lockup / handbrake)
        r = 0.04;
        g = 0.04;
        b = 0.05;
        halfW = 0.15;
        intensity = Math.min(0.62, (ws.slip - 0.48) * 1.1);
      } else if (physics.dirtyTireTimer > 0.22 && speed > 2.0) {
        // Brief muddy carry-over tracks right after returning from grass onto asphalt
        r = 0.22;
        g = 0.16;
        b = 0.09;
        halfW = 0.16;
        intensity = Math.min(0.36, (physics.dirtyTireTimer / 1.4) * 0.34);
      }

      if (intensity <= 0.03) {
        trail.active = false;
        continue;
      }

      const currPos = ws.worldPos;
      if (!trail.active) {
        // Start a fresh trail anchor
        this._tmpSide.copy(physics.right).multiplyScalar(halfW);
        trail.prevPos.copy(currPos);
        trail.prevLeft.copy(currPos).sub(this._tmpSide).addScaledVector(normal, 0.035);
        trail.prevRight.copy(currPos).add(this._tmpSide).addScaledVector(normal, 0.035);
        trail.prevR = r;
        trail.prevG = g;
        trail.prevB = b;
        trail.prevA = intensity;
        trail.active = true;
        continue;
      }

      const distSq = currPos.distanceToSquared(trail.prevPos);
      if (distSq < 0.20) continue; // Minimum ~0.45m per quad for smooth performance
      if (distSq > 36) {
        // Teleported or respawned — reset anchor without drawing a line across the map
        trail.active = false;
        continue;
      }

      this._tmpDir.subVectors(currPos, trail.prevPos).normalize();
      this._tmpSide.crossVectors(this._tmpDir, normal);
      if (this._tmpSide.lengthSq() < 0.001) {
        this._tmpSide.copy(physics.right);
      } else {
        this._tmpSide.normalize();
      }
      this._tmpSide.multiplyScalar(halfW);

      this._tmpLeft.copy(currPos).sub(this._tmpSide).addScaledVector(normal, 0.035);
      this._tmpRight.copy(currPos).add(this._tmpSide).addScaledVector(normal, 0.035);

      this._emitQuad(
        trail.prevLeft,
        trail.prevRight,
        this._tmpLeft,
        this._tmpRight,
        trail.prevR, trail.prevG, trail.prevB, trail.prevA,
        r, g, b, intensity
      );

      trail.prevPos.copy(currPos);
      trail.prevLeft.copy(this._tmpLeft);
      trail.prevRight.copy(this._tmpRight);
      trail.prevR = r;
      trail.prevG = g;
      trail.prevB = b;
      trail.prevA = intensity;
    }
  }

  _emitQuad(p0, p1, p2, p3, r0, g0, b0, a0, r1, g1, b1, a1) {
    const q = this.cursor;
    const vb = q * 4;
    const pos = this.posAttr.array;
    const col = this.colAttr.array;

    const pIdx = vb * 3;
    pos[pIdx] = p0.x;
    pos[pIdx + 1] = p0.y;
    pos[pIdx + 2] = p0.z;

    pos[pIdx + 3] = p1.x;
    pos[pIdx + 4] = p1.y;
    pos[pIdx + 5] = p1.z;

    pos[pIdx + 6] = p2.x;
    pos[pIdx + 7] = p2.y;
    pos[pIdx + 8] = p2.z;

    pos[pIdx + 9] = p3.x;
    pos[pIdx + 10] = p3.y;
    pos[pIdx + 11] = p3.z;

    const cIdx = vb * 4;
    col[cIdx] = r0; col[cIdx + 1] = g0; col[cIdx + 2] = b0; col[cIdx + 3] = a0;
    col[cIdx + 4] = r0; col[cIdx + 5] = g0; col[cIdx + 6] = b0; col[cIdx + 7] = a0;
    col[cIdx + 8] = r1; col[cIdx + 9] = g1; col[cIdx + 10] = b1; col[cIdx + 11] = a1;
    col[cIdx + 12] = r1; col[cIdx + 13] = g1; col[cIdx + 14] = b1; col[cIdx + 15] = a1;

    if (this.quadAges[q] < 0) this.activeQuadCount++;
    this.quadAges[q] = 0;
    this.quadBaseAlpha0[q] = a0;
    this.quadBaseAlpha1[q] = a1;

    this.cursor = (this.cursor + 1) % this.maxQuads;
    this._dirty = true;
  }

  update(dt) {
    if (this.activeQuadCount <= 0) return;
    const col = this.colAttr.array;
    const ages = this.quadAges;
    const hold = this.holdDuration;
    const fade = this.fadeDuration;
    const maxAge = this.maxAge;
    let colorDirty = false;

    for (let q = 0; q < this.maxQuads; q++) {
      const age = ages[q];
      if (age < 0) continue;

      const nextAge = age + dt;
      if (nextAge >= maxAge) {
        ages[q] = -1;
        this.activeQuadCount--;
        const cIdx = q * 16;
        col[cIdx + 3] = 0;
        col[cIdx + 7] = 0;
        col[cIdx + 11] = 0;
        col[cIdx + 15] = 0;
        colorDirty = true;
      } else {
        ages[q] = nextAge;
        if (nextAge > hold) {
          const factor = 1 - (nextAge - hold) / fade;
          const a0 = this.quadBaseAlpha0[q] * factor;
          const a1 = this.quadBaseAlpha1[q] * factor;
          const cIdx = q * 16;
          col[cIdx + 3] = a0;
          col[cIdx + 7] = a0;
          col[cIdx + 11] = a1;
          col[cIdx + 15] = a1;
          colorDirty = true;
        }
      }
    }

    if (colorDirty) {
      this.colAttr.needsUpdate = true;
    }
  }

  flush() {
    if (!this._dirty) return;
    this.posAttr.needsUpdate = true;
    this.colAttr.needsUpdate = true;
    this._dirty = false;
  }

  clear() {
    this.posAttr.array.fill(0);
    this.colAttr.array.fill(0);
    this.quadAges.fill(-1);
    this.activeQuadCount = 0;
    this.posAttr.needsUpdate = true;
    this.colAttr.needsUpdate = true;
    this.cursor = 0;
    this.trails.clear();
    this._dirty = false;
  }
}
