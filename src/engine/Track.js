import * as THREE from 'three';

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function createAsphaltTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Base dark asphalt
  ctx.fillStyle = '#252830';
  ctx.fillRect(0, 0, 512, 512);

  // Fine aggregate grain + subtle longitudinal tire wear streaks for stronger speed perception
  for (let i = 0; i < 18000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 26 + Math.floor(Math.random() * 30);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }
  for (let i = 0; i < 240; i++) {
    const x = 24 + Math.random() * 464;
    const y = Math.random() * 512;
    const h = 18 + Math.random() * 46;
    const bright = Math.random() > 0.55;
    ctx.fillStyle = bright ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, 2, h);
  }

  // Subtle rubber racing groove in middle
  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0.0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.25, 'rgba(10,10,14,0.32)');
  grad.addColorStop(0.5, 'rgba(10,10,12,0.18)');
  grad.addColorStop(0.75, 'rgba(10,10,14,0.32)');
  grad.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Crisp white track edge lines + subtle periodic edge ticks for peripheral speed flow
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(10, 0, 11, 512);
  ctx.fillRect(491, 0, 11, 512);
  ctx.fillStyle = 'rgba(226,232,240,0.22)';
  for (let y = 0; y < 512; y += 64) {
    ctx.fillRect(24, y, 6, 22);
    ctx.fillRect(482, y, 6, 22);
  }

  // Crisp dashed centerline
  ctx.fillStyle = 'rgba(226,232,240,0.18)';
  ctx.fillRect(254, 24, 4, 110);
  ctx.fillRect(254, 194, 4, 110);
  ctx.fillRect(254, 364, 4, 110);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRacingLineTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 128, 256);

  // Soft center glow band
  const bg = ctx.createLinearGradient(0, 0, 128, 0);
  bg.addColorStop(0.0, 'rgba(255,255,255,0.0)');
  bg.addColorStop(0.22, 'rgba(255,255,255,0.28)');
  bg.addColorStop(0.5, 'rgba(255,255,255,0.42)');
  bg.addColorStop(0.78, 'rgba(255,255,255,0.28)');
  bg.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 128, 256);

  // Two crisp forward-pointing chevrons per tile (+V points forward along track)
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  for (const baseY of [28, 156]) {
    ctx.beginPath();
    ctx.moveTo(64, baseY);          // tip (top = higher V when flipped or bottom)
    ctx.lineTo(114, baseY + 56);
    ctx.lineTo(96, baseY + 74);
    ctx.lineTo(64, baseY + 38);
    ctx.lineTo(32, baseY + 74);
    ctx.lineTo(14, baseY + 56);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function createGrassTexture(colorA, colorB) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = colorA;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = colorB;
  for (let i = 0; i < 64; i++) {
    ctx.fillRect((i % 8) * 32, Math.floor(i / 8) * 32, 16, 16);
    ctx.fillRect((i % 8) * 32 + 16, Math.floor(i / 8) * 32 + 16, 16, 16);
  }
  for (let i = 0; i < 3500; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(45, 45);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCheckerTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const size = 16;
  for (let y = 0; y < 64; y += size) {
    for (let x = 0; x < 256; x += size) {
      ctx.fillStyle = ((x / size + y / size) % 2 === 0) ? '#f8fafc' : '#0f172a';
      ctx.fillRect(x, y, size, size);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGuardrailTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  // Metallic corrugated W-beam shading
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.00, '#e2e8f0');
  grad.addColorStop(0.14, '#94a3b8');
  grad.addColorStop(0.28, '#cbd5e1');
  grad.addColorStop(0.45, '#475569');
  grad.addColorStop(0.55, '#64748b');
  grad.addColorStop(0.72, '#cbd5e1');
  grad.addColorStop(0.86, '#64748b');
  grad.addColorStop(1.00, '#94a3b8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  // Vertical splice seam + bolts
  ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.fillRect(250, 0, 6, 128);
  ctx.fillStyle = '#334155';
  for (const bx of [240, 10]) {
    for (const by of [28, 64, 100]) {
      ctx.beginPath();
      ctx.arc(bx, by, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBrakeSignTexture(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 128, 96);
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 120, 88);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 46px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 64, 50);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class Track {
  constructor(trackConfig, themeOverride = null) {
    this.config = trackConfig;
    this.theme = { ...trackConfig.theme, ...(themeOverride || {}) };
    this.width = trackConfig.trackWidth || 17;
    this.halfWidth = this.width * 0.5;
    this.runoffWidth = 5.5; // Barrier distance outside asphalt edge
    this.barrierOffset = this.halfWidth + this.runoffWidth;
    this.floodlightPositions = [];

    const controlPoints = trackConfig.points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    this.curve = new THREE.CatmullRomCurve3(controlPoints, true, 'centripetal', 0.5);

    this.sampleCount = 1200;
    this.samples = [];
    this.totalLength = 0;
    this.bounds = {
      minX: Infinity, maxX: -Infinity,
      minY: Infinity, maxY: -Infinity,
      minZ: Infinity, maxZ: -Infinity,
    };

    this.group = new THREE.Group();
    this.startLightMeshes = [];

    // Physical tire barrier colliders + spatial buckets
    this.tireBarriers = [];
    this.tireBarrierBuckets = new Map();
    this.tireInst = null;
    this._tireDummy = new THREE.Object3D();

    // Dynamic racing / braking line
    this.idealLine = [];
    this.racingLineMesh = null;
    this.racingLineVisible = true;
    this._rlColorGreen = new THREE.Color('#22c55e');
    this._rlColorYellow = new THREE.Color('#facc15');
    this._rlColorRed = new THREE.Color('#ff2438');
    this._rlTmpColor = new THREE.Color();

    this._buildSamples();
    this._buildMeshes();
    this._buildRacingLine();
  }

  _buildSamples() {
    const rawPts = this.curve.getSpacedPoints(this.sampleCount);
    // getSpacedPoints(N) returns N+1 points where last === first
    const N = this.sampleCount;
    const pts = rawPts.slice(0, N);
    const UP = new THREE.Vector3(0, 1, 0);

    // First pass: positions, tangents, cumulative distance
    const tangents = [];
    let cumDist = 0;
    for (let i = 0; i < N; i++) {
      const prev = pts[(i - 1 + N) % N];
      const curr = pts[i];
      const next = pts[(i + 1) % N];
      const t = new THREE.Vector3().subVectors(next, prev).normalize();
      tangents.push(t);

      if (i > 0) {
        cumDist += curr.distanceTo(pts[i - 1]);
      }

      this.bounds.minX = Math.min(this.bounds.minX, curr.x);
      this.bounds.maxX = Math.max(this.bounds.maxX, curr.x);
      this.bounds.minY = Math.min(this.bounds.minY, curr.y);
      this.bounds.maxY = Math.max(this.bounds.maxY, curr.y);
      this.bounds.minZ = Math.min(this.bounds.minZ, curr.z);
      this.bounds.maxZ = Math.max(this.bounds.maxZ, curr.z);
    }
    this.totalLength = cumDist + pts[0].distanceTo(pts[N - 1]);
    const segLen = this.totalLength / N;

    // Second pass: curvature, banking, normal, right
    for (let i = 0; i < N; i++) {
      const tPrev = tangents[(i - 3 + N) % N];
      const tNext = tangents[(i + 3) % N];
      const tangent = tangents[i];

      // Horizontal angle delta for signed curvature
      const a1 = Math.atan2(tPrev.x, tPrev.z);
      const a2 = Math.atan2(tNext.x, tNext.z);
      let dAngle = a2 - a1;
      while (dAngle > Math.PI) dAngle -= Math.PI * 2;
      while (dAngle < -Math.PI) dAngle += Math.PI * 2;

      const curvature = dAngle / (6 * segLen);
      // Inward positive road camber (~1.8 deg max for realistic GT circuits)
      const bankAngle = Math.max(-0.032, Math.min(0.032, -curvature * 1.1));

      const flatRight = new THREE.Vector3().crossVectors(tangent, UP).normalize();
      const baseNormal = new THREE.Vector3().crossVectors(flatRight, tangent).normalize();
      const normal = baseNormal.clone().applyAxisAngle(tangent, bankAngle).normalize();
      const right = new THREE.Vector3().crossVectors(tangent, normal).normalize();

      this.samples.push({
        index: i,
        pos: pts[i],
        tangent,
        normal,
        right,
        curvature,
        bankAngle,
        s: (i / N) * this.totalLength,
      });
    }
  }

  getSampleAtIndex(idx) {
    const N = this.sampleCount;
    return this.samples[((idx % N) + N) % N];
  }

  getSampleAtDistance(s) {
    const wrapped = ((s % this.totalLength) + this.totalLength) % this.totalLength;
    const f = (wrapped / this.totalLength) * this.sampleCount;
    const i0 = Math.floor(f) % this.sampleCount;
    const i1 = (i0 + 1) % this.sampleCount;
    const alpha = f - Math.floor(f);

    const s0 = this.samples[i0];
    const s1 = this.samples[i1];
    return {
      index: i0,
      pos: new THREE.Vector3().lerpVectors(s0.pos, s1.pos, alpha),
      tangent: new THREE.Vector3().lerpVectors(s0.tangent, s1.tangent, alpha).normalize(),
      normal: new THREE.Vector3().lerpVectors(s0.normal, s1.normal, alpha).normalize(),
      right: new THREE.Vector3().lerpVectors(s0.right, s1.right, alpha).normalize(),
      curvature: s0.curvature + (s1.curvature - s0.curvature) * alpha,
      s: wrapped,
    };
  }

  /**
   * Projects world position onto the closest point on the track spline.
   * Uses hintIndex for fast local search, falling back to full scan if needed.
   */
  projectPoint(pos, hintIndex = -1) {
    const N = this.sampleCount;
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintIndex >= 0) {
      const window = 45;
      for (let offset = -window; offset <= window; offset++) {
        const idx = ((hintIndex + offset) % N + N) % N;
        const p = this.samples[idx].pos;
        const dx = pos.x - p.x;
        const dz = pos.z - p.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = idx;
        }
      }
    }

    // Fallback full scan if no hint or too far away
    if (hintIndex < 0 || bestDistSq > 900) {
      bestDistSq = Infinity;
      for (let i = 0; i < N; i += 4) {
        const p = this.samples[i].pos;
        const dx = pos.x - p.x;
        const dz = pos.z - p.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
      const center = bestIdx;
      for (let offset = -6; offset <= 6; offset++) {
        const idx = ((center + offset) % N + N) % N;
        const p = this.samples[idx].pos;
        const dx = pos.x - p.x;
        const dz = pos.z - p.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = idx;
        }
      }
    }

    // Sub-segment refinement between bestIdx and neighbor
    const sCurr = this.samples[bestIdx];
    const rel = new THREE.Vector3().subVectors(pos, sCurr.pos);
    const along = rel.dot(sCurr.tangent);
    const segLen = this.totalLength / N;
    const sExact = ((sCurr.s + along) % this.totalLength + this.totalLength) % this.totalLength;
    const interp = this.getSampleAtDistance(sExact);

    const delta = new THREE.Vector3().subVectors(pos, interp.pos);
    const lateral = delta.dot(interp.right);
    const vertical = delta.dot(interp.normal);

    // Exact point on the 3D road/runoff ribbon matching _buildRoadRibbon
    const surfacePt = interp.pos.clone()
      .addScaledVector(interp.right, lateral)
      .addScaledVector(interp.normal, 0.03);

    return {
      sampleIndex: bestIdx,
      s: sExact,
      lateral,
      vertical,
      groundY: surfacePt.y,
      sample: interp,
    };
  }

  _buildMeshes() {
    this._buildRoadRibbon();
    this._buildKerbs();
    this._buildRunoffAndBarriers();
    this._buildTerrain();
    this._buildStartFinish();
    this._buildScenery();
  }

  _buildRoadRibbon() {
    const N = this.sampleCount;
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i <= N; i++) {
      const s = this.samples[i % N];
      const leftPt = s.pos.clone()
        .addScaledVector(s.right, -this.halfWidth)
        .addScaledVector(s.normal, 0.02);
      const rightPt = s.pos.clone()
        .addScaledVector(s.right, this.halfWidth)
        .addScaledVector(s.normal, 0.02);

      positions.push(leftPt.x, leftPt.y, leftPt.z);
      positions.push(rightPt.x, rightPt.y, rightPt.z);

      normals.push(s.normal.x, s.normal.y, s.normal.z);
      normals.push(s.normal.x, s.normal.y, s.normal.z);

      const v = (i / N) * (this.totalLength / 10);
      uvs.push(0, v);
      uvs.push(1, v);

      if (i < N) {
        const b = i * 2;
        indices.push(b, b + 1, b + 2);
        indices.push(b + 1, b + 3, b + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);

    const mat = new THREE.MeshStandardMaterial({
      map: createAsphaltTexture(),
      roughness: 0.78,
      metalness: 0.06,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  _buildKerbs() {
    const N = this.sampleCount;
    const theme = this.theme;
    const colA = new THREE.Color(theme.kerbColorA);
    const colB = new THREE.Color(theme.kerbColorB);

    const positions = [];
    const normals = [];
    const colors = [];
    const indices = [];
    let vertCount = 0;

    const buildKerbSide = (sideSign) => {
      let inKerb = false;
      for (let i = 0; i < N; i++) {
        const s = this.samples[i];
        // Put kerbs on apex side and exit side of significant corners
        const absCurv = Math.abs(s.curvature);
        const wantKerb = absCurv > 0.0065;

        if (wantKerb) {
          const sNext = this.samples[(i + 1) % N];
          const innerOff = sideSign * (this.halfWidth - 0.15);
          const outerOff = sideSign * (this.halfWidth + 1.15);

          const p0In = s.pos.clone()
            .addScaledVector(s.right, innerOff)
            .addScaledVector(s.normal, 0.035);
          const p0Out = s.pos.clone()
            .addScaledVector(s.right, outerOff)
            .addScaledVector(s.normal, 0.085);
          const p1In = sNext.pos.clone()
            .addScaledVector(sNext.right, innerOff)
            .addScaledVector(sNext.normal, 0.035);
          const p1Out = sNext.pos.clone()
            .addScaledVector(sNext.right, outerOff)
            .addScaledVector(sNext.normal, 0.085);

          const c = (Math.floor(i / 2) % 2 === 0) ? colA : colB;
          const pts = sideSign > 0 ? [p0In, p0Out, p1In, p1Out] : [p0Out, p0In, p1Out, p1In];
          for (const pt of pts) {
            positions.push(pt.x, pt.y, pt.z);
            normals.push(s.normal.x, s.normal.y, s.normal.z);
            colors.push(c.r, c.g, c.b);
          }

          indices.push(vertCount, vertCount + 1, vertCount + 2);
          indices.push(vertCount + 1, vertCount + 3, vertCount + 2);
          vertCount += 4;
          inKerb = true;
        } else {
          inKerb = false;
        }
      }
      return inKerb;
    };

    buildKerbSide(-1);
    buildKerbSide(1);

    if (positions.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geo.setIndex(indices);
      const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.6,
        metalness: 0.05,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }
  }

  _buildRunoffAndBarriers() {
    const N = this.sampleCount;

    // 1. Runoff apron + outer embankment skirt (prevents terrain ever clipping road)
    const rPos = [];
    const rNorm = [];
    const rIdx = [];
    let rVert = 0;

    for (const side of [-1, 1]) {
      const startRunoff = rVert;
      for (let i = 0; i <= N; i++) {
        const s = this.samples[i % N];
        const inner = s.pos.clone()
          .addScaledVector(s.right, side * (this.halfWidth - 0.12))
          .addScaledVector(s.normal, 0.005);
        const mid = s.pos.clone()
          .addScaledVector(s.right, side * (this.barrierOffset + 0.5))
          .addScaledVector(s.normal, -0.02);
        const outer = s.pos.clone()
          .addScaledVector(s.right, side * (this.barrierOffset + 5.5))
          .addScaledVector(s.normal, -1.45);

        if (side > 0) {
          rPos.push(
            inner.x, inner.y, inner.z,
            mid.x, mid.y, mid.z,
            outer.x, outer.y, outer.z
          );
        } else {
          rPos.push(
            outer.x, outer.y, outer.z,
            mid.x, mid.y, mid.z,
            inner.x, inner.y, inner.z
          );
        }
        rNorm.push(
          s.normal.x, s.normal.y, s.normal.z,
          s.normal.x, s.normal.y, s.normal.z,
          0, 1, 0
        );

        if (i < N) {
          const b = startRunoff + i * 3;
          rIdx.push(b, b + 1, b + 3, b + 1, b + 4, b + 3);
          rIdx.push(b + 1, b + 2, b + 4, b + 2, b + 5, b + 4);
        }
      }
      rVert += (N + 1) * 3;
    }

    const runoffGeo = new THREE.BufferGeometry();
    runoffGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
    runoffGeo.setAttribute('normal', new THREE.Float32BufferAttribute(rNorm, 3));
    runoffGeo.setIndex(rIdx);
    const runoffMat = new THREE.MeshStandardMaterial({
      color: this.theme.grassAltColor,
      roughness: 0.95,
      metalness: 0.0,
    });
    const runoffMesh = new THREE.Mesh(runoffGeo, runoffMat);
    runoffMesh.receiveShadow = true;
    this.group.add(runoffMesh);

    // 2. 3D Box-profile Corrugated Steel Armco Guardrails (front, top, back, bottom)
    const gPos = [];
    const gNorm = [];
    const gUv = [];
    const gCol = [];
    const gIdx = [];
    let gVert = 0;

    const railSilver = new THREE.Color('#e2e8f0');
    const railRed = new THREE.Color('#ef4444');
    const railWhite = new THREE.Color('#f8fafc');
    const railTopCol = new THREE.Color('#94a3b8');

    const railLow = 0.40;
    const railHigh = 0.92;
    const railThick = 0.24;

    for (const side of [-1, 1]) {
      const inward = -side;
      for (let i = 0; i < N; i++) {
        const s0 = this.samples[i];
        const s1 = this.samples[(i + 1) % N];

        const isCorner = Math.abs(s0.curvature) > 0.0085;
        const c = isCorner
          ? (Math.floor(i / 3) % 2 === 0 ? railRed : railWhite)
          : railSilver;

        const u0 = (i * (this.totalLength / N)) / 4.0;
        const u1 = ((i + 1) * (this.totalLength / N)) / 4.0;

        const makeQuad = (p00, p10, p01, p11, normVec, col) => {
          gPos.push(
            p00.x, p00.y, p00.z,
            p10.x, p10.y, p10.z,
            p01.x, p01.y, p01.z,
            p11.x, p11.y, p11.z
          );
          for (let k = 0; k < 4; k++) {
            gNorm.push(normVec.x, normVec.y, normVec.z);
            gCol.push(col.r, col.g, col.b);
          }
          gUv.push(u0, 0, u1, 0, u0, 1, u1, 1);
          gIdx.push(gVert, gVert + 1, gVert + 2, gVert + 1, gVert + 3, gVert + 2);
          gVert += 4;
        };

        const p0InLow = s0.pos.clone().addScaledVector(s0.right, side * this.barrierOffset).addScaledVector(s0.normal, railLow);
        const p0InHigh = s0.pos.clone().addScaledVector(s0.right, side * this.barrierOffset).addScaledVector(s0.normal, railHigh);
        const p1InLow = s1.pos.clone().addScaledVector(s1.right, side * this.barrierOffset).addScaledVector(s1.normal, railLow);
        const p1InHigh = s1.pos.clone().addScaledVector(s1.right, side * this.barrierOffset).addScaledVector(s1.normal, railHigh);

        const p0OutLow = p0InLow.clone().addScaledVector(s0.right, side * railThick);
        const p0OutHigh = p0InHigh.clone().addScaledVector(s0.right, side * railThick);
        const p1OutLow = p1InLow.clone().addScaledVector(s1.right, side * railThick);
        const p1OutHigh = p1InHigh.clone().addScaledVector(s1.right, side * railThick);

        const frontNorm = s0.right.clone().multiplyScalar(inward);
        const backNorm = s0.right.clone().multiplyScalar(side);

        // Front corrugated face (facing track)
        if (side > 0) {
          makeQuad(p0InLow, p1InLow, p0InHigh, p1InHigh, frontNorm, c);
          makeQuad(p0InHigh, p1InHigh, p0OutHigh, p1OutHigh, s0.normal, railTopCol);
          makeQuad(p1OutLow, p0OutLow, p1OutHigh, p0OutHigh, backNorm, railTopCol);
        } else {
          makeQuad(p1InLow, p0InLow, p1InHigh, p0InHigh, frontNorm, c);
          makeQuad(p0OutHigh, p1OutHigh, p0InHigh, p1InHigh, s0.normal, railTopCol);
          makeQuad(p0OutLow, p1OutLow, p0OutHigh, p1OutHigh, backNorm, railTopCol);
        }
      }
    }

    const railGeo = new THREE.BufferGeometry();
    railGeo.setAttribute('position', new THREE.Float32BufferAttribute(gPos, 3));
    railGeo.setAttribute('normal', new THREE.Float32BufferAttribute(gNorm, 3));
    railGeo.setAttribute('uv', new THREE.Float32BufferAttribute(gUv, 2));
    railGeo.setAttribute('color', new THREE.Float32BufferAttribute(gCol, 3));
    railGeo.setIndex(gIdx);

    const railMat = new THREE.MeshStandardMaterial({
      map: createGuardrailTexture(),
      vertexColors: true,
      roughness: 0.36,
      metalness: 0.65,
    });
    const railMesh = new THREE.Mesh(railGeo, railMat);
    railMesh.castShadow = true;
    railMesh.receiveShadow = true;
    this.group.add(railMesh);

    // 3. Galvanized Steel Support Posts along both sides (InstancedMesh)
    const stepSamples = Math.max(2, Math.round(N / (this.totalLength / 6.0)));
    const postPositions = [];
    for (const side of [-1, 1]) {
      for (let i = 0; i < N; i += stepSamples) {
        postPositions.push({ sample: this.samples[i], side });
      }
    }

    const postGeo = new THREE.BoxGeometry(0.14, 1.08, 0.14);
    const postMat = new THREE.MeshStandardMaterial({
      color: '#475569',
      metalness: 0.75,
      roughness: 0.42,
    });
    const postInst = new THREE.InstancedMesh(postGeo, postMat, postPositions.length);
    postInst.castShadow = true;

    const dummy = new THREE.Object3D();
    const basisMat = new THREE.Matrix4();
    postPositions.forEach(({ sample: s, side }, idx) => {
      const p = s.pos.clone()
        .addScaledVector(s.right, side * (this.barrierOffset + railThick * 0.65))
        .addScaledVector(s.normal, 0.42);
      dummy.position.copy(p);
      basisMat.makeBasis(s.right, s.normal, s.tangent);
      dummy.quaternion.setFromRotationMatrix(basisMat);
      dummy.updateMatrix();
      postInst.setMatrixAt(idx, dummy.matrix);
    });
    postInst.instanceMatrix.needsUpdate = true;
    this.group.add(postInst);

    // 4. Physical FIA Red/White Tire Barriers on outside of corners (solid + compressible on impact!)
    const tireEntries = [];
    for (let i = 0; i < N; i++) {
      const s = this.samples[i];
      if (Math.abs(s.curvature) > 0.0095) {
        // curvature < 0 turns toward +right (inside = +right, outside = -right = Math.sign(curvature))
        const outsideSide = Math.sign(s.curvature) || 1;
        tireEntries.push({
          sample: s,
          sampleIndex: i,
          side: outsideSide,
          isRed: Math.floor(i / 2) % 2 === 0,
        });
      }
    }

    if (tireEntries.length > 0) {
      const tireGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.90, 12);
      const tireMat = new THREE.MeshStandardMaterial({ roughness: 0.84, metalness: 0.05 });
      const tireInst = new THREE.InstancedMesh(tireGeo, tireMat, tireEntries.length);
      tireInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      tireInst.castShadow = true;
      tireInst.receiveShadow = true;

      const cRed = new THREE.Color('#dc2626');
      const cWhite = new THREE.Color('#f1f5f9');

      tireEntries.forEach((entry, idx) => {
        const s = entry.sample;
        const p = s.pos.clone()
          .addScaledVector(s.right, entry.side * (this.barrierOffset - 0.54))
          .addScaledVector(s.normal, 0.45);
        dummy.position.copy(p);
        basisMat.makeBasis(s.right, s.normal, s.tangent);
        dummy.quaternion.setFromRotationMatrix(basisMat);
        dummy.updateMatrix();
        tireInst.setMatrixAt(idx, dummy.matrix);
        tireInst.setColorAt(idx, entry.isRed ? cRed : cWhite);

        const tb = {
          idx,
          sampleIndex: entry.sampleIndex,
          side: entry.side,
          outDir: s.right.clone().multiplyScalar(entry.side),
          basePos: p.clone(),
          pos: p.clone(),
          radius: 0.48,
          quat: dummy.quaternion.clone(),
          disp: new THREE.Vector3(),
          vel: new THREE.Vector3(),
          active: false,
        };
        this.tireBarriers.push(tb);

        const bucketKey = Math.floor(entry.sampleIndex / 10);
        if (!this.tireBarrierBuckets.has(bucketKey)) {
          this.tireBarrierBuckets.set(bucketKey, []);
        }
        this.tireBarrierBuckets.get(bucketKey).push(tb);
      });
      tireInst.instanceMatrix.needsUpdate = true;
      if (tireInst.instanceColor) tireInst.instanceColor.needsUpdate = true;
      this.tireInst = tireInst;
      this.group.add(tireInst);
    }
  }

  getNearbyTireBarriers(sampleIndex) {
    if (this.tireBarriers.length === 0) return [];
    const numBuckets = Math.ceil(this.sampleCount / 10);
    const centerBucket = Math.floor(sampleIndex / 10);
    const result = [];
    for (let offset = -1; offset <= 1; offset++) {
      const b = ((centerBucket + offset) % numBuckets + numBuckets) % numBuckets;
      const list = this.tireBarrierBuckets.get(b);
      if (list) {
        for (let i = 0; i < list.length; i++) {
          result.push(list[i]);
        }
      }
    }
    return result;
  }

  hitTireBarrier(tb, pushX, pushZ, impactSpeed) {
    const strength = Math.min(4.8, impactSpeed * 0.24);
    tb.vel.x += pushX * strength;
    tb.vel.z += pushZ * strength;
    tb.active = true;

    // Ripple slight compression to immediate neighbors in the tire stack
    for (const delta of [-1, 1]) {
      const neighbor = this.tireBarriers[tb.idx + delta];
      if (neighbor && Math.abs(neighbor.sampleIndex - tb.sampleIndex) <= 2) {
        neighbor.vel.x += pushX * strength * 0.45;
        neighbor.vel.z += pushZ * strength * 0.45;
        neighbor.active = true;
      }
    }
  }

  updateTireBarriers(dt) {
    if (!this.tireInst || this.tireBarriers.length === 0) return;
    let dirty = false;
    const dummy = this._tireDummy;

    for (let i = 0; i < this.tireBarriers.length; i++) {
      const tb = this.tireBarriers[i];
      if (!tb.active) continue;

      // Damped spring back to base position
      const k = 42;
      const damp = 9.5;
      tb.vel.x += (-k * tb.disp.x - damp * tb.vel.x) * dt;
      tb.vel.z += (-k * tb.disp.z - damp * tb.vel.z) * dt;
      tb.disp.x += tb.vel.x * dt;
      tb.disp.z += tb.vel.z * dt;

      // Clamp displacement so tires compress toward guardrail without clipping through
      const maxDisp = 0.28;
      const dLen = Math.hypot(tb.disp.x, tb.disp.z);
      if (dLen > maxDisp) {
        const s = maxDisp / dLen;
        tb.disp.x *= s;
        tb.disp.z *= s;
      }

      tb.pos.copy(tb.basePos).add(tb.disp);

      if (dLen < 0.002 && Math.hypot(tb.vel.x, tb.vel.z) < 0.01) {
        tb.disp.set(0, 0, 0);
        tb.vel.set(0, 0, 0);
        tb.pos.copy(tb.basePos);
        tb.active = false;
      }

      dummy.position.copy(tb.pos);
      dummy.quaternion.copy(tb.quat);
      dummy.updateMatrix();
      this.tireInst.setMatrixAt(tb.idx, dummy.matrix);
      dirty = true;
    }

    if (dirty) {
      this.tireInst.instanceMatrix.needsUpdate = true;
    }
  }

  _buildTerrain() {
    const cx = (this.bounds.minX + this.bounds.maxX) * 0.5;
    const cz = (this.bounds.minZ + this.bounds.maxZ) * 0.5;
    const span = Math.max(
      this.bounds.maxX - this.bounds.minX,
      this.bounds.maxZ - this.bounds.minZ
    ) + 520;

    const geo = new THREE.PlaneGeometry(span, span, 110, 110);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const N = this.sampleCount;
    const avgY = (this.bounds.minY + this.bounds.maxY) * 0.5;

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + cx;
      const wz = pos.getZ(i) + cz;

      let bestDistSq = Infinity;
      let bestY = avgY;
      for (let k = 0; k < N; k += 4) {
        const sp = this.samples[k].pos;
        const dx = wx - sp.x;
        const dz = wz - sp.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestY = sp.y;
        }
      }

      const dist = Math.sqrt(bestDistSq);
      const blend = smoothstep(this.barrierOffset + 4.5, this.barrierOffset + 90, dist);
      const hill = (Math.sin(wx * 0.015) * Math.cos(wz * 0.015) * 10) +
                   (Math.sin(wx * 0.007 + wz * 0.009) * 14);
      const finalY = (bestY - 1.45) * (1 - blend) + (avgY - 2 + hill) * blend;

      pos.setXYZ(i, wx, finalY, wz);
    }

    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      map: createGrassTexture(this.theme.grassColor, this.theme.grassAltColor),
      roughness: 0.96,
      metalness: 0.0,
    });

    const terrain = new THREE.Mesh(geo, mat);
    terrain.receiveShadow = true;
    this.group.add(terrain);
  }

  _buildStartFinish() {
    const s0 = this.getSampleAtDistance(0);
    const gantry = new THREE.Group();
    gantry.position.copy(s0.pos);

    const basis = new THREE.Matrix4().makeBasis(s0.right, s0.normal, s0.tangent);
    gantry.quaternion.setFromRotationMatrix(basis);

    // Checkered finish strip on road
    const stripGeo = new THREE.PlaneGeometry(this.width - 0.8, 3.2);
    stripGeo.rotateX(-Math.PI / 2);
    const stripMat = new THREE.MeshStandardMaterial({
      map: createCheckerTexture(),
      roughness: 0.7,
    });
    const strip = new THREE.Mesh(stripGeo, stripMat);
    strip.position.y = 0.04;
    strip.receiveShadow = true;
    gantry.add(strip);

    // Overhead bridge pillars & crossbar
    const pillarMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.6, roughness: 0.4 });
    const pillarGeo = new THREE.BoxGeometry(0.9, 7.5, 1.2);
    const leftPillar = new THREE.Mesh(pillarGeo, pillarMat);
    leftPillar.position.set(-(this.halfWidth + 1.8), 3.75, 0);
    leftPillar.castShadow = true;
    const rightPillar = new THREE.Mesh(pillarGeo, pillarMat);
    rightPillar.position.set(this.halfWidth + 1.8, 3.75, 0);
    rightPillar.castShadow = true;

    const beamGeo = new THREE.BoxGeometry(this.width + 4.8, 1.4, 1.4);
    const beamMat = new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.5, roughness: 0.45 });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(0, 7.2, 0);
    beam.castShadow = true;

    // Banner stripe
    const bannerGeo = new THREE.BoxGeometry(this.width + 4.0, 0.25, 1.48);
    const bannerMat = new THREE.MeshStandardMaterial({ color: '#e11d48', emissive: '#9f1239', emissiveIntensity: 0.35 });
    const banner = new THREE.Mesh(bannerGeo, bannerMat);
    banner.position.set(0, 7.75, 0);

    gantry.add(leftPillar, rightPillar, beam, banner);

    // 5 Red Start Lights facing backward toward the grid (-tangent)
    const housingGeo = new THREE.BoxGeometry(5.2, 0.95, 0.4);
    const housingMat = new THREE.MeshStandardMaterial({ color: '#09090b', roughness: 0.3 });
    const housing = new THREE.Mesh(housingGeo, housingMat);
    housing.position.set(0, 6.2, -0.75);
    gantry.add(housing);

    const lightGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.16, 16);
    lightGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 5; i++) {
      const lMat = new THREE.MeshStandardMaterial({
        color: '#450a0a',
        emissive: '#ef4444',
        emissiveIntensity: 0.05,
        roughness: 0.2,
      });
      const light = new THREE.Mesh(lightGeo, lMat);
      light.position.set(-2.0 + i * 1.0, 6.2, -0.92);
      gantry.add(light);
      this.startLightMeshes.push(light);
    }

    this.group.add(gantry);
  }

  setStartLights(litCount) {
    for (let i = 0; i < this.startLightMeshes.length; i++) {
      const m = this.startLightMeshes[i].material;
      if (i < litCount) {
        m.emissive.set('#ff1e1e');
        m.emissiveIntensity = 3.2;
      } else {
        m.emissive.set('#ef4444');
        m.emissiveIntensity = 0.04;
      }
    }
  }

  _buildScenery() {
    this._buildGrandstands();
    this._buildBrakingMarkers();
    this._buildSpeedBollards();
    this._buildTrees();
    this._buildFloodlights();
  }

  _buildSpeedBollards() {
    // Periodic FIA red/white striped reflector bollards along both barriers for strong peripheral speed cues
    const N = this.sampleCount;
    const step = Math.max(6, Math.round(N / (this.totalLength / 22)));
    const entries = [];
    for (const side of [-1, 1]) {
      for (let i = 0; i < N; i += step) {
        entries.push({ sample: this.samples[i], side, idx: i });
      }
    }

    const postGeo = new THREE.BoxGeometry(0.16, 1.35, 0.16);
    const postMat = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.15 });
    const inst = new THREE.InstancedMesh(postGeo, postMat, entries.length);
    const dummy = new THREE.Object3D();
    const basisMat = new THREE.Matrix4();
    const cRed = new THREE.Color('#ef4444');
    const cWhite = new THREE.Color('#f8fafc');

    entries.forEach((e, idx) => {
      const s = e.sample;
      const p = s.pos.clone()
        .addScaledVector(s.right, e.side * (this.barrierOffset + 0.55))
        .addScaledVector(s.normal, 0.72);
      dummy.position.copy(p);
      basisMat.makeBasis(s.right, s.normal, s.tangent);
      dummy.quaternion.setFromRotationMatrix(basisMat);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
      inst.setColorAt(idx, idx % 2 === 0 ? cRed : cWhite);
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    this.group.add(inst);
  }

  _buildGrandstands() {
    const standOffsets = [this.totalLength * 0.96, this.totalLength * 0.04];
    const concreteMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85 });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.4, roughness: 0.5 });
    const seatColors = ['#e11d48', '#facc15', '#38bdf8', '#f8fafc'];

    standOffsets.forEach((sDist, idx) => {
      const s = this.getSampleAtDistance(sDist);
      const stand = new THREE.Group();
      const side = idx === 0 ? 1 : -1;
      const pos = s.pos.clone().addScaledVector(s.right, side * (this.barrierOffset + 12));
      stand.position.copy(pos);

      const basis = new THREE.Matrix4().makeBasis(s.right, s.normal, s.tangent);
      stand.quaternion.setFromRotationMatrix(basis);
      if (side < 0) stand.rotateY(Math.PI);

      // Stepped tiers
      for (let t = 0; t < 4; t++) {
        const tier = new THREE.Mesh(new THREE.BoxGeometry(11 - t * 1.6, 1.4, 34), concreteMat);
        tier.position.set(t * 0.9, 0.7 + t * 1.35, 0);
        tier.castShadow = true;
        tier.receiveShadow = true;
        stand.add(tier);

        const crowd = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 0.65, 32),
          new THREE.MeshStandardMaterial({ color: seatColors[t % seatColors.length], roughness: 0.7 })
        );
        crowd.position.set(-3.2 + t * 1.8, 1.65 + t * 1.35, 0);
        stand.add(crowd);
      }

      const roof = new THREE.Mesh(new THREE.BoxGeometry(12, 0.4, 35), roofMat);
      roof.position.set(1.5, 8.2, 0);
      roof.rotation.z = -0.15;
      roof.castShadow = true;
      stand.add(roof);

      this.group.add(stand);
    });
  }

  _buildBrakingMarkers() {
    // Detect entry to corners after faster sections
    const N = this.sampleCount;
    const postMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.5 });
    const tex150 = createBrakeSignTexture('150');
    const tex100 = createBrakeSignTexture('100');
    const tex50 = createBrakeSignTexture('50');

    let cooldown = 0;
    for (let i = 0; i < N; i++) {
      if (cooldown > 0) {
        cooldown--;
        continue;
      }
      const prevCurv = Math.abs(this.samples[(i - 25 + N) % N].curvature);
      const currCurv = Math.abs(this.samples[i].curvature);

      if (prevCurv < 0.004 && currCurv > 0.013) {
        const turnSign = Math.sign(this.samples[i].curvature);
        const side = turnSign || 1; // Outside of upcoming corner
        const dists = [
          { offset: -150, tex: tex150 },
          { offset: -100, tex: tex100 },
          { offset: -50, tex: tex50 },
        ];
        const baseS = this.samples[i].s;
        for (const d of dists) {
          const sp = this.getSampleAtDistance(baseS + d.offset);
          const signPos = sp.pos.clone().addScaledVector(sp.right, side * (this.barrierOffset + 1.4));
          const grp = new THREE.Group();
          grp.position.copy(signPos);
          const basis = new THREE.Matrix4().makeBasis(sp.right, sp.normal, sp.tangent);
          grp.quaternion.setFromRotationMatrix(basis);

          const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.0, 0.12), postMat);
          post.position.y = 1.0;
          const board = new THREE.Mesh(
            new THREE.BoxGeometry(1.7, 1.25, 0.1),
            new THREE.MeshStandardMaterial({ map: d.tex, roughness: 0.4 })
          );
          board.position.y = 2.0;
          grp.add(post, board);
          this.group.add(grp);
        }
        cooldown = 85;
      }
    }
  }

  _buildTrees() {
    const count = 340;
    const trunkGeo = new THREE.CylinderGeometry(0.32, 0.48, 3.2, 6);
    trunkGeo.translate(0, 1.6, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#452c1e', roughness: 0.9 });

    const foliageGeo = new THREE.ConeGeometry(2.6, 8.0, 7);
    foliageGeo.translate(0, 6.2, 0);
    const foliageMat = new THREE.MeshStandardMaterial({
      color: this.theme.nightMode ? '#14331c' : '#1b4d26',
      roughness: 0.85,
    });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
    const foliages = new THREE.InstancedMesh(foliageGeo, foliageMat, count);
    trunks.castShadow = true;
    foliages.castShadow = true;

    const dummy = new THREE.Object3D();
    let placed = 0;
    let attempts = 0;

    // Deterministic pseudo-random for consistent layout
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    while (placed < count && attempts < 2200) {
      attempts++;
      const idx = Math.floor(rand() * this.sampleCount);
      const sp = this.samples[idx];
      const side = rand() > 0.5 ? 1 : -1;
      const dist = this.barrierOffset + 10 + rand() * 75;
      const candidate = sp.pos.clone().addScaledVector(sp.right, side * dist);

      // Verify candidate is not too close to ANY track segment
      let clear = true;
      for (let k = 0; k < this.sampleCount; k += 12) {
        const tp = this.samples[k].pos;
        const dx = candidate.x - tp.x;
        const dz = candidate.z - tp.z;
        if (dx * dx + dz * dz < (this.barrierOffset + 7) ** 2) {
          clear = false;
          break;
        }
      }
      if (!clear) continue;

      const scale = 0.75 + rand() * 0.75;
      dummy.position.set(candidate.x, sp.pos.y - 0.3, candidate.z);
      dummy.rotation.y = rand() * Math.PI * 2;
      dummy.scale.set(scale, scale * (0.9 + rand() * 0.35), scale);
      dummy.updateMatrix();

      trunks.setMatrixAt(placed, dummy.matrix);
      foliages.setMatrixAt(placed, dummy.matrix);
      placed++;
    }

    trunks.count = placed;
    foliages.count = placed;
    trunks.instanceMatrix.needsUpdate = true;
    foliages.instanceMatrix.needsUpdate = true;
    this.group.add(trunks, foliages);
  }

  _buildFloodlights() {
    const isNight = Boolean(this.theme.nightMode);
    const poleMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.7, roughness: 0.4 });
    const armMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.75, roughness: 0.35 });
    const bulbMat = new THREE.MeshStandardMaterial({
      color: isNight ? '#fffbeb' : '#64748b',
      emissive: isNight ? '#fef3c7' : '#000000',
      emissiveIntensity: isNight ? 5.0 : 0.0,
    });

    const step = Math.max(8, Math.round(this.sampleCount / (this.totalLength / 32)));
    const entries = [];
    for (let i = 0, idx = 0; i < this.sampleCount; i += step, idx++) {
      entries.push({ sample: this.samples[i], side: idx % 2 === 0 ? 1 : -1 });
    }

    const poleGeo = new THREE.CylinderGeometry(0.14, 0.22, 10.5, 6);
    const armGeo = new THREE.BoxGeometry(3.2, 0.16, 0.24);
    const headGeo = new THREE.BoxGeometry(2.6, 0.42, 1.05);

    const poles = new THREE.InstancedMesh(poleGeo, poleMat, entries.length);
    const arms = new THREE.InstancedMesh(armGeo, armMat, entries.length);
    const heads = new THREE.InstancedMesh(headGeo, bulbMat, entries.length);

    const dummy = new THREE.Object3D();
    const basisMat = new THREE.Matrix4();

    entries.forEach(({ sample: s, side }, idx) => {
      basisMat.makeBasis(s.right, s.normal, s.tangent);
      dummy.quaternion.setFromRotationMatrix(basisMat);

      const basePos = s.pos.clone().addScaledVector(s.right, side * (this.barrierOffset + 1.8));
      dummy.position.copy(basePos).addScaledVector(s.normal, 5.25);
      dummy.updateMatrix();
      poles.setMatrixAt(idx, dummy.matrix);

      dummy.position.copy(basePos)
        .addScaledVector(s.right, -side * 1.45)
        .addScaledVector(s.normal, 10.4);
      dummy.updateMatrix();
      arms.setMatrixAt(idx, dummy.matrix);

      dummy.position.copy(basePos)
        .addScaledVector(s.right, -side * 2.15)
        .addScaledVector(s.normal, 10.15);
      dummy.updateMatrix();
      heads.setMatrixAt(idx, dummy.matrix);

      if (isNight) {
        // Store actual overhead illumination anchor slightly above the road lane
        const lightPos = s.pos.clone()
          .addScaledVector(s.right, side * (this.halfWidth * 0.55))
          .addScaledVector(s.normal, 9.2);
        this.floodlightPositions.push(lightPos);
      }
    });

    poles.instanceMatrix.needsUpdate = true;
    arms.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
    this.group.add(poles, arms, heads);
  }

  _buildRacingLine() {
    const N = this.sampleCount;
    const segLen = this.totalLength / N;
    const maxOffset = Math.max(1.5, this.halfWidth - 2.15);

    // 1. Minimum-Curvature Optimal Racing Line Optimizer (Out -> Apex -> Out, flat straights, smooth chicanes)
    // Subsample to M=150 macro nodes (~12-16m spacing), relax biharmonic curvature energy + tiny straightness term
    const M = 150;
    const step = N / M;
    const baseP = new Array(M);
    const baseR = new Array(M);
    for (let m = 0; m < M; m++) {
      const s = this.samples[Math.floor(m * step) % N];
      baseP[m] = s.pos;
      baseR[m] = s.right;
    }

    const alpha = new Float32Array(M);
    const qx = new Float32Array(M);
    const qz = new Float32Array(M);

    const syncQ = () => {
      for (let m = 0; m < M; m++) {
        qx[m] = baseP[m].x + baseR[m].x * alpha[m];
        qz[m] = baseP[m].z + baseR[m].z * alpha[m];
      }
    };
    syncQ();

    const wCurv = 0.985;
    const wLen = 0.015;
    const relax = 0.55;

    for (let iter = 0; iter < 650; iter++) {
      for (let m = 0; m < M; m++) {
        const m2p = (m - 2 + M) % M;
        const m1p = (m - 1 + M) % M;
        const m1n = (m + 1) % M;
        const m2n = (m + 2) % M;

        // Exact biharmonic minimizer of sum |Q_{i-1} - 2 Q_i + Q_{i+1}|^2
        const cx = (4 * (qx[m1p] + qx[m1n]) - (qx[m2p] + qx[m2n])) / 6;
        const cz = (4 * (qz[m1p] + qz[m1n]) - (qz[m2p] + qz[m2n])) / 6;

        // Shortest-path midpoint term keeps straights razor-straight
        const lx = 0.5 * (qx[m1p] + qx[m1n]);
        const lz = 0.5 * (qz[m1p] + qz[m1n]);

        const tx = wCurv * cx + wLen * lx;
        const tz = wCurv * cz + wLen * lz;

        const targetAlpha = (tx - baseP[m].x) * baseR[m].x + (tz - baseP[m].z) * baseR[m].z;
        const clamped = Math.max(-maxOffset, Math.min(maxOffset, targetAlpha));
        alpha[m] += (clamped - alpha[m]) * relax;

        qx[m] = baseP[m].x + baseR[m].x * alpha[m];
        qz[m] = baseP[m].z + baseR[m].z * alpha[m];
      }
    }

    // Cubic Catmull-Rom upsampling from M=240 nodes back to N=1200 samples
    const smoothLat = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const u = (i / N) * M;
      const m1 = Math.floor(u) % M;
      const t = u - Math.floor(u);
      const a0 = alpha[(m1 - 1 + M) % M];
      const a1 = alpha[m1];
      const a2 = alpha[(m1 + 1) % M];
      const a3 = alpha[(m1 + 2) % M];
      const t2 = t * t;
      const t3 = t2 * t;
      const val =
        0.5 *
        (2 * a1 +
          (-a0 + a2) * t +
          (2 * a0 - 5 * a1 + 4 * a2 - a3) * t2 +
          (-a0 + 3 * a1 - 3 * a2 + a3) * t3);
      smoothLat[i] = Math.max(-maxOffset, Math.min(maxOffset, val));
    }

    // 2. Build 3D racing line points & compute exact curvature along the optimal path
    const linePts = [];
    for (let i = 0; i < N; i++) {
      const s = this.samples[i];
      linePts.push(s.pos.clone().addScaledVector(s.right, smoothLat[i]));
    }

    const idealSpeed = new Float32Array(N);
    // Matched closely to our GT3 car's true asphalt grip + aero downforce (~20 m/s^2 low speed, ~25 m/s^2 high speed)
    const aLatBase = 19.8;
    const aLatAero = 0.00115; // downforce contribution per (m/s)^2
    const maxStraightSpeed = 90; // ~324 km/h
    const curvWin = 6;

    for (let i = 0; i < N; i++) {
      const pPrev = linePts[(i - curvWin + N) % N];
      const pCurr = linePts[i];
      const pNext = linePts[(i + curvWin) % N];
      const v1x = pCurr.x - pPrev.x;
      const v1z = pCurr.z - pPrev.z;
      const v2x = pNext.x - pCurr.x;
      const v2z = pNext.z - pCurr.z;
      const a1 = Math.atan2(v1x, v1z);
      const a2 = Math.atan2(v2x, v2z);
      let dA = a2 - a1;
      while (dA > Math.PI) dA -= Math.PI * 2;
      while (dA < -Math.PI) dA += Math.PI * 2;
      const ds = Math.max(0.5, (Math.hypot(v1x, v1z) + Math.hypot(v2x, v2z)) * 0.5);
      const lineCurv = Math.abs(dA) / ds;

      if (lineCurv > aLatAero + 0.0005) {
        const vCorner = Math.sqrt(aLatBase / (lineCurv - aLatAero));
        idealSpeed[i] = Math.min(maxStraightSpeed, Math.max(16, vCorner));
      } else {
        idealSpeed[i] = maxStraightSpeed;
      }
    }

    // Backward braking propagation around closed loop using true GT3 braking capacity (with ~10% reaction margin)
    for (let pass = 0; pass < 2; pass++) {
      for (let i = N - 1; i >= 0; i--) {
        const vNext = idealSpeed[(i + 1) % N];
        // Speed-dependent braking decel: carbon-ceramic brakes + aero drag/downforce
        const aBrake = 19.6 + 0.0012 * vNext * vNext;
        const vMaxEntry = Math.sqrt(vNext * vNext + 2 * aBrake * segLen);
        if (vMaxEntry < idealSpeed[i]) {
          idealSpeed[i] = vMaxEntry;
        }
      }
    }

    // Store ideal line data (targetSpeed = exact max safe speed at each point)
    this.idealLine = [];
    for (let i = 0; i < N; i++) {
      this.idealLine.push({
        lateral: smoothLat[i],
        targetSpeed: idealSpeed[i],
      });
    }

    // 3. Build continuous 3D ribbon mesh with dynamic vertex colors & chevron texture
    const ribbonHalfW = 0.85;
    const positions = new Float32Array((N + 1) * 2 * 3);
    const normals = new Float32Array((N + 1) * 2 * 3);
    const uvs = new Float32Array((N + 1) * 2 * 2);
    const colors = new Float32Array((N + 1) * 2 * 3);
    const indices = [];

    for (let i = 0; i <= N; i++) {
      const idx = i % N;
      const s = this.samples[idx];
      const lat = smoothLat[idx];
      const center = s.pos.clone()
        .addScaledVector(s.right, lat)
        .addScaledVector(s.normal, 0.065);
      const leftPt = center.clone().addScaledVector(s.right, -ribbonHalfW);
      const rightPt = center.clone().addScaledVector(s.right, ribbonHalfW);

      const vi = i * 2;
      positions[vi * 3] = leftPt.x;
      positions[vi * 3 + 1] = leftPt.y;
      positions[vi * 3 + 2] = leftPt.z;
      positions[(vi + 1) * 3] = rightPt.x;
      positions[(vi + 1) * 3 + 1] = rightPt.y;
      positions[(vi + 1) * 3 + 2] = rightPt.z;

      normals[vi * 3] = s.normal.x;
      normals[vi * 3 + 1] = s.normal.y;
      normals[vi * 3 + 2] = s.normal.z;
      normals[(vi + 1) * 3] = s.normal.x;
      normals[(vi + 1) * 3 + 1] = s.normal.y;
      normals[(vi + 1) * 3 + 2] = s.normal.z;

      const v = (i / N) * (this.totalLength / 6.5);
      uvs[vi * 2] = 0;
      uvs[vi * 2 + 1] = v;
      uvs[(vi + 1) * 2] = 1;
      uvs[(vi + 1) * 2 + 1] = v;

      // Baseline color (green until player speed exceeds targetSpeed ahead)
      const c = this._rlColorGreen;
      colors[vi * 3] = c.r;
      colors[vi * 3 + 1] = c.g;
      colors[vi * 3 + 2] = c.b;
      colors[(vi + 1) * 3] = c.r;
      colors[(vi + 1) * 3 + 1] = c.g;
      colors[(vi + 1) * 3 + 2] = c.b;

      if (i < N) {
        indices.push(vi, vi + 1, vi + 2);
        indices.push(vi + 1, vi + 3, vi + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    const colorAttr = new THREE.BufferAttribute(colors, 3);
    colorAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('color', colorAttr);
    geo.setIndex(indices);

    const mat = new THREE.MeshBasicMaterial({
      map: createRacingLineTexture(),
      vertexColors: true,
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    this.racingLineMesh = new THREE.Mesh(geo, mat);
    this.racingLineMesh.renderOrder = 3;
    this.racingLineMesh.visible = this.racingLineVisible;
    this.group.add(this.racingLineMesh);
  }

  _computeLineColor(lineNode, referenceSpeedMs) {
    const c = this._rlTmpColor;
    // Honest physics comparison: overspeed = how much faster player is than safe targetSpeed at this point
    const overspeed = referenceSpeedMs - lineNode.targetSpeed;

    if (overspeed <= -1.4) {
      // Safe to stay full throttle!
      c.copy(this._rlColorGreen);
    } else if (overspeed < 1.6) {
      // Approaching exact braking point -> smooth green to yellow warning
      const t = (overspeed + 1.4) / 3.0;
      c.copy(this._rlColorGreen).lerp(this._rlColorYellow, t);
    } else if (overspeed < 5.5) {
      // Braking point reached -> yellow to bright red!
      const t = (overspeed - 1.6) / 3.9;
      c.copy(this._rlColorYellow).lerp(this._rlColorRed, t);
    } else {
      c.copy(this._rlColorRed);
    }
    return c;
  }

  setRacingLineVisible(visible) {
    this.racingLineVisible = Boolean(visible);
    if (this.racingLineMesh) {
      this.racingLineMesh.visible = this.racingLineVisible;
    }
  }

  updateRacingLine(playerSpeedMs, playerSampleIdx) {
    if (!this.racingLineMesh || !this.racingLineVisible || this.idealLine.length === 0) return;

    const N = this.sampleCount;
    const colorAttr = this.racingLineMesh.geometry.attributes.color;
    const arr = colorAttr.array;

    // Update 240 samples ahead (~320m) dynamically based on player's real current speed
    const behind = 20;
    const ahead = 240;
    const refSpeed = Math.max(10, playerSpeedMs);

    for (let offset = -behind; offset <= ahead; offset++) {
      const idx = ((playerSampleIdx + offset) % N + N) % N;
      const node = this.idealLine[idx];
      const col = this._computeLineColor(node, refSpeed);

      const vi = idx * 2;
      arr[vi * 3] = col.r;
      arr[vi * 3 + 1] = col.g;
      arr[vi * 3 + 2] = col.b;
      arr[(vi + 1) * 3] = col.r;
      arr[(vi + 1) * 3 + 1] = col.g;
      arr[(vi + 1) * 3 + 2] = col.b;

      if (idx === 0) {
        const lastVi = N * 2;
        arr[lastVi * 3] = col.r;
        arr[lastVi * 3 + 1] = col.g;
        arr[lastVi * 3 + 2] = col.b;
        arr[(lastVi + 1) * 3] = col.r;
        arr[(lastVi + 1) * 3 + 1] = col.g;
        arr[(lastVi + 1) * 3 + 2] = col.b;
      }
    }

    colorAttr.needsUpdate = true;
  }
}
