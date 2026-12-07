import * as THREE from 'three';

let sharedBeamTex = null;
const textureCache = new Map();

function clamp01(x) {
  return Math.max(0, Math.min(1, x));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(e0, e1, x) {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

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

function getCachedTexture(key, width, height, drawFn) {
  if (textureCache.has(key)) return textureCache.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  textureCache.set(key, tex);
  return tex;
}

function getTireSidewallTexture(brand = 'goodyear') {
  return getCachedTexture(`tire_v3_${brand}`, 256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    ctx.clearRect(0, 0, w, h);

    ctx.beginPath();
    ctx.arc(cx, cy, 125, 0, Math.PI * 2);
    ctx.arc(cx, cy, 80, 0, Math.PI * 2, true);
    ctx.fillStyle = '#14171d';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, 102, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 2;
    ctx.stroke();

    const drawArcText = (text, radius, startAngle, color, fontSize = 18) => {
      ctx.save();
      ctx.fillStyle = color;
      ctx.font = `900 ${fontSize}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const step = 0.155;
      const total = step * (text.length - 1);
      for (let i = 0; i < text.length; i++) {
        const a = startAngle - total / 2 + i * step;
        ctx.save();
        ctx.translate(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
        ctx.rotate(a + Math.PI / 2);
        ctx.fillText(text[i], 0, 0);
        ctx.restore();
      }
      ctx.restore();
    };

    if (brand === 'goodyear') {
      drawArcText('GOODYEAR', 103, -Math.PI / 2, '#facc15', 18);
      drawArcText('EAGLE', 103, Math.PI / 2, '#facc15', 18);
    } else {
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#2563eb';
      ctx.beginPath();
      ctx.arc(cx, cy, 114, -Math.PI * 0.72, -Math.PI * 0.28);
      ctx.stroke();
      ctx.strokeStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(cx, cy, 114, Math.PI * 0.28, Math.PI * 0.72);
      ctx.stroke();
      drawArcText('MICHELIN', 100, -Math.PI / 2, '#f8fafc', 16);
      drawArcText('MICHELIN', 100, Math.PI / 2, '#f8fafc', 16);
    }
  });
}

function getSunstripTexture(style) {
  return getCachedTexture(`sunstrip_v3_${style}`, 512, 96, (ctx, w, h) => {
    if (style === 'ford-mustang-gt3') {
      ctx.fillStyle = '#0c1018';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('FORD RACING', w / 2, h / 2 + 2);
    } else if (style === 'mercedes-amg-gt3') {
      ctx.fillStyle = '#0d1015';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#d4f524';
      ctx.font = '900 36px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('IRON   LYNX', w / 2, h / 2 + 2);
    } else if (style === 'porsche-911-gt3-r') {
      ctx.fillStyle = '#101218';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('P O R S C H E', w / 2, h / 2 + 2);
    } else {
      ctx.fillStyle = '#0b0d12';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(0, h - 10, w, 10);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'italic 900 38px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('inception', w / 2, h / 2 - 2);
    }
  });
}

function getDoorDecalTexture(style) {
  return getCachedTexture(`door_v3_${style}`, 512, 224, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    if (style === 'ford-mustang-gt3') {
      // Dynamic white Ford Racing swoosh + white/green #77 WEC race plate + FORD RACING lower banner
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(0, 140);
      ctx.quadraticCurveTo(180, 30, 440, 58);
      ctx.lineTo(512, 185);
      ctx.lineTo(0, 210);
      ctx.closePath();
      ctx.fill();
      // Blue negative swoosh cutouts for sleek racing lines
      ctx.fillStyle = '#1248d4';
      ctx.beginPath();
      ctx.moveTo(35, 160);
      ctx.quadraticCurveTo(185, 72, 345, 92);
      ctx.lineTo(310, 130);
      ctx.quadraticCurveTo(175, 110, 65, 182);
      ctx.closePath();
      ctx.fill();

      // White/green #77 WEC plate
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(305, 16, 114, 128);
      ctx.fillStyle = '#15803d';
      ctx.fillRect(305, 42, 114, 82);
      ctx.fillStyle = '#0f172a';
      ctx.font = '800 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('WEC LMGT3', 362, 34);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 62px sans-serif';
      ctx.fillText('77', 362, 105);

      ctx.fillStyle = '#0f172a';
      ctx.font = 'italic 900 22px sans-serif';
      ctx.fillText('FORD RACING', 220, 198);
      ctx.fillText('GOODYEAR', 92, 198);
    } else if (style === 'mercedes-amg-gt3') {
      // Iron Lynx #61 green LMGT3 + DHL + bright lime lower slash
      ctx.fillStyle = '#d4f524';
      ctx.beginPath();
      ctx.moveTo(0, 178);
      ctx.lineTo(512, 162);
      ctx.lineTo(512, 206);
      ctx.lineTo(0, 212);
      ctx.closePath();
      ctx.fill();

      // Yellow DHL header + green #61 plate
      ctx.fillStyle = '#facc15';
      ctx.fillRect(218, 20, 110, 28);
      ctx.fillStyle = '#dc2626';
      ctx.font = 'italic 900 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('DHL', 273, 41);

      ctx.fillStyle = '#16a34a';
      ctx.fillRect(218, 48, 110, 96);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 66px sans-serif';
      ctx.fillText('61', 273, 120);

      // Green 1st LMGT3 badge next to number
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(156, 62, 54, 72);
      ctx.fillStyle = '#16a34a';
      ctx.font = '900 20px sans-serif';
      ctx.fillText('LM', 183, 92);
      ctx.fillText('GT3', 183, 118);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '800 22px sans-serif';
      ctx.fillText('IRON LYNX', 415, 110);
    } else if (style === 'porsche-911-gt3-r') {
      // Manthey EMA #91 orange/white + DHL + E-TECK + black tropical frond silhouette transitioning to black rear!
      ctx.fillStyle = '#111318';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(132, 0);
      ctx.lineTo(92, 60);
      ctx.lineTo(160, 95);
      ctx.lineTo(105, 145);
      ctx.lineTo(170, 224);
      ctx.lineTo(0, 224);
      ctx.closePath();
      ctx.fill();

      // Yellow DHL + Orange #91 race plate
      ctx.fillStyle = '#facc15';
      ctx.fillRect(298, 22, 112, 28);
      ctx.fillStyle = '#dc2626';
      ctx.font = 'italic 900 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('DHL', 354, 43);

      ctx.fillStyle = '#ea580c';
      ctx.fillRect(298, 50, 112, 96);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 66px sans-serif';
      ctx.fillText('91', 354, 122);

      // White LM GT3 badge
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(418, 72, 48, 70);
      ctx.fillStyle = '#ea580c';
      ctx.font = '900 18px sans-serif';
      ctx.fillText('LM', 442, 100);
      ctx.fillText('GT3', 442, 124);

      ctx.fillStyle = '#111318';
      ctx.font = '900 34px sans-serif';
      ctx.fillText('E·TECK', 216, 102);
      ctx.font = '700 13px sans-serif';
      ctx.fillText('ELECTRICAL TECHNOLOGIES', 216, 124);
    } else {
      // Ferrari 296 GT3: bold white inception + gold rocker stripe + green #70 plate + yellow Scuderia shield
      ctx.fillStyle = '#eab308';
      ctx.fillRect(10, 174, 492, 28);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'italic 900 68px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('inception', 284, 122);

      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(24, 24, 96, 108);
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(24, 48, 96, 84);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 58px sans-serif';
      ctx.fillText('70', 72, 112);

      // Yellow Scuderia Ferrari shield
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(444, 44);
      ctx.lineTo(486, 44);
      ctx.lineTo(482, 82);
      ctx.lineTo(465, 102);
      ctx.lineTo(448, 82);
      ctx.closePath();
      ctx.fill();
    }
  });
}

function getEndplateTexture(style) {
  return getCachedTexture(`endplate_v3_${style}`, 128, 96, (ctx, w, h) => {
    if (style === 'ford-mustang-gt3') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#1248d4';
      ctx.beginPath();
      ctx.ellipse(w / 2, h * 0.42, 42, 19, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'italic 900 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Ford', w / 2, h * 0.42);
      ctx.fillStyle = '#1248d4';
      ctx.font = '900 18px sans-serif';
      ctx.fillText('RACING', w / 2, h * 0.78);
    } else if (style === 'mercedes-amg-gt3') {
      ctx.fillStyle = '#12151b';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#d4f524';
      ctx.fillRect(0, h - 14, w, 14);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'italic 900 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('///AMG', w / 2, h * 0.44);
    } else if (style === 'porsche-911-gt3-r') {
      ctx.fillStyle = '#111318';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(0, h - 14, w, 14);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '900 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('EMA', w / 2, h * 0.44);
    } else {
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#111318';
      ctx.fillRect(0, 0, w, 18);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '900 32px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('296', w / 2, h * 0.58);
    }
  });
}

function getWingTopTexture(style) {
  return getCachedTexture(`wingtop_v3_${style}`, 512, 96, (ctx, w, h) => {
    ctx.fillStyle = '#161a21';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label =
      style === 'ford-mustang-gt3'
        ? 'M U S T A N G'
        : style === 'porsche-911-gt3-r'
        ? 'P O R S C H E'
        : style === 'mercedes-amg-gt3'
        ? 'M E R C E D E S - A M G'
        : 'F E R R A R I';
    ctx.fillText(label, w / 2, h / 2);
  });
}

/**
 * Builds a crisp, taut automotive surface panel from a grid of (z, y, x) stations.
 * Because each major panel (hood, side flanks, rear deck, front bumper) is a separate mesh,
 * automotive character creases stay razor-sharp while curved panels shade smoothly!
 */
function buildSurfaceMesh(rows, cols, evalPointFn, mat, flipWinding = false) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= rows; i++) {
    const v = i / rows;
    for (let j = 0; j <= cols; j++) {
      const u = j / cols;
      const pt = evalPointFn(u, v);
      positions.push(pt.x, pt.y, pt.z);
      uvs.push(u, v);
    }
  }

  const stride = cols + 1;
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = i * stride + (j + 1);
      const d = (i + 1) * stride + (j + 1);
      if (!flipWinding) {
        indices.push(a, b, c, b, d, c);
      } else {
        indices.push(a, c, b, b, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Rounded-shoulder GT3 racing slick tire via LatheGeometry
 */
let sharedTireLatheGeo = null;
function getRoundedTireGeometry() {
  if (sharedTireLatheGeo) return sharedTireLatheGeo;
  const pts = [
    new THREE.Vector2(0.215, -0.155),
    new THREE.Vector2(0.288, -0.158),
    new THREE.Vector2(0.328, -0.146),
    new THREE.Vector2(0.342, -0.116),
    new THREE.Vector2(0.344, -0.058),
    new THREE.Vector2(0.344, 0.058),
    new THREE.Vector2(0.342, 0.116),
    new THREE.Vector2(0.328, 0.146),
    new THREE.Vector2(0.288, 0.158),
    new THREE.Vector2(0.215, 0.155),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  sharedTireLatheGeo = geo;
  return geo;
}

/**
 * True cambered GT3 airfoil rear wing blade + curved swan-neck struts
 */
function buildAirfoilWingGeometry(span, chord) {
  const shape = new THREE.Shape();
  shape.moveTo(0.5 * chord, 0.008);
  shape.quadraticCurveTo(0.15 * chord, 0.052, -0.5 * chord, 0.040);
  shape.lineTo(-0.5 * chord, 0.015);
  shape.quadraticCurveTo(0.10 * chord, -0.020, 0.5 * chord, 0.008);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: span,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.translate(0, 0, -span * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function buildSwanNeckPylonGeometry(height, sweepBack = 0.20) {
  const shape = new THREE.Shape();
  shape.moveTo(0.08, 0);
  shape.lineTo(-sweepBack * 0.55, height * 0.85);
  shape.quadraticCurveTo(-sweepBack * 0.85, height + 0.08, -sweepBack - 0.14, height + 0.01);
  shape.lineTo(-sweepBack - 0.08, height - 0.01);
  shape.quadraticCurveTo(-sweepBack * 0.72, height + 0.02, -sweepBack * 0.58, height - 0.03);
  shape.lineTo(-0.02, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -0.016);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function buildCurvedSplitterGeometry(halfW, zBack, zFront, cornerCut = 0.22, thickness = 0.030) {
  const shape = new THREE.Shape();
  shape.moveTo(-halfW, zBack);
  shape.lineTo(-halfW, zFront - cornerCut);
  shape.quadraticCurveTo(-halfW * 0.94, zFront, -halfW * 0.60, zFront + 0.03);
  shape.lineTo(halfW * 0.60, zFront + 0.03);
  shape.quadraticCurveTo(halfW * 0.94, zFront, halfW, zFront - cornerCut);
  shape.lineTo(halfW, zBack);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 12,
  });
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Exact automotive proportions & crisp creased silhouette specs derived directly from the 4 real GT3 cars:
 *   - Ford Mustang GT3 (tall bold flat nose, horizontal muscular hood, coupe notch fastback, short trunk)
 *   - Porsche 911 GT3 R (low wedged sloping hood between raised fenders, continuous sweeping 911 fastback arc)
 *   - Ferrari 296 GT3 (ultra-low wedge nose, forward compact fighter-jet canopy, flat mid-engine deck + high haunches)
 *   - Mercedes-AMG GT3 (extra-long straight low V8 hood, cab pushed way back, huge vertical Panamericana nose)
 */
const CAR_SPECS = {
  'ford-mustang-gt3': {
    zRear: -2.22,
    zFront: 2.26,
    noseWidthFrac: 0.91, // Wide bold flat Mustang front face!
    noseCornerLen: 0.16,
    // Beltline / upper fender height along Z
    beltY: (z) => {
      if (z > 1.75) return lerp(0.75, 0.67, smoothstep(1.75, 2.26, z)); // Tall aggressive Mustang nose brow!
      if (z > 0.60) return lerp(0.79, 0.75, smoothstep(0.60, 1.75, z)); // Long flat muscular hood
      if (z > -0.80) return 0.79;
      if (z > -1.75) return lerp(0.79, 0.82, smoothstep(-0.80, -1.75, z)); // Classic Mustang rear hip kick-up
      return lerp(0.82, 0.78, smoothstep(-1.75, -2.22, z));
    },
    hoodCenterY: (z) => {
      if (z > 1.75) return lerp(0.78, 0.69, smoothstep(1.75, 2.26, z));
      if (z > 0.55) return lerp(0.81, 0.78, smoothstep(0.55, 1.75, z)); // Subtle muscular power dome
      if (z > -1.55) return 0.80;
      return lerp(0.80, 0.78, smoothstep(-1.55, -2.22, z));
    },
    halfW: (z) => {
      let w = 0.94;
      // Widebody front & rear GT3 fender blisters with taut door waist
      const fBulge = Math.exp(-Math.pow((z - 1.32) / 0.48, 2)) * 0.085;
      const rBulge = Math.exp(-Math.pow((z + 1.40) / 0.52, 2)) * 0.105;
      const waist = Math.exp(-Math.pow((z - 0.0) / 0.42, 2)) * 0.035;
      w = w + fBulge + rBulge - waist;
      if (z > 2.08) {
        const p = clamp01((z - 2.08) / 0.18);
        w *= 1 - 0.12 * p * p;
      }
      if (z < -2.02) {
        const p = clamp01((-2.02 - z) / 0.20);
        w *= 1 - 0.08 * p * p;
      }
      return w;
    },
    // Framed greenhouse keypoints (Z, Y, halfWidth)
    cab: {
      windshieldBottomZ: 0.84,
      windshieldTopZ: 0.16,
      roofRearZ: -0.62,
      rearGlassBottomZ: -1.62,
      roofY: 1.23,
      roofHalfW: 0.56,
      baseHalfW: 0.76,
    },
  },

  'porsche-911-gt3-r': {
    zRear: -2.20,
    zFront: 2.24,
    noseWidthFrac: 0.86,
    noseCornerLen: 0.22,
    beltY: (z) => {
      // Iconic 911: low nose rising steeply over front fender pods, smooth waist, muscular rear hips
      if (z > 1.70) return lerp(0.70, 0.46, smoothstep(1.70, 2.24, z));
      if (z > 0.72) return lerp(0.74, 0.70, smoothstep(0.72, 1.70, z)) + 0.045 * Math.exp(-Math.pow((z - 1.38) / 0.36, 2));
      if (z > -0.75) return 0.74;
      if (z > -1.75) return lerp(0.74, 0.80, smoothstep(-0.75, -1.75, z));
      return lerp(0.80, 0.73, smoothstep(-1.75, -2.20, z));
    },
    hoodCenterY: (z) => {
      // Sunken sloping 911 center bonnet sitting LOWER than the raised tubular front fenders!
      if (z > 0.72) return lerp(0.73, 0.41, Math.pow(clamp01((z - 0.72) / 1.52), 1.12));
      if (z > -1.45) return 0.75;
      return lerp(0.75, 0.72, smoothstep(-1.45, -2.20, z));
    },
    halfW: (z) => {
      let w = 0.91;
      const fBulge = Math.exp(-Math.pow((z - 1.32) / 0.46, 2)) * 0.105;
      const rBulge = Math.exp(-Math.pow((z + 1.40) / 0.54, 2)) * 0.135; // Wide 911 GT3 R rear hips!
      const waist = Math.exp(-Math.pow((z - 0.05) / 0.44, 2)) * 0.035;
      w = w + fBulge + rBulge - waist;
      if (z > 1.98) {
        const p = clamp01((z - 1.98) / 0.26);
        w *= 1 - 0.16 * p * p;
      }
      if (z < -2.00) {
        const p = clamp01((-2.00 - z) / 0.20);
        w *= 1 - 0.10 * p * p;
      }
      return w;
    },
    cab: {
      windshieldBottomZ: 0.86,
      windshieldTopZ: 0.14,
      roofRearZ: -0.32, // Short peak right over driver, then ONE long continuous 911 fastback slope to rear tail!
      rearGlassBottomZ: -1.96,
      roofY: 1.22,
      roofHalfW: 0.52,
      baseHalfW: 0.74,
      fastback911: true,
    },
  },

  'ferrari-296-gt3': {
    zRear: -2.22,
    zFront: 2.26,
    noseWidthFrac: 0.88,
    noseCornerLen: 0.22,
    beltY: (z) => {
      // Ultra-low Italian wedge nose + low door waist + sleek muscular mid-engine rear haunches
      if (z > 1.50) return lerp(0.67, 0.40, smoothstep(1.50, 2.26, z));
      if (z > 0.55) return lerp(0.71, 0.67, smoothstep(0.55, 1.50, z));
      if (z > -0.45) return 0.71;
      if (z > -1.55) return lerp(0.71, 0.79, smoothstep(-0.45, -1.55, z));
      return lerp(0.79, 0.73, smoothstep(-1.55, -2.22, z));
    },
    hoodCenterY: (z) => {
      if (z > 0.70) return lerp(0.70, 0.37, Math.pow(clamp01((z - 0.70) / 1.56), 1.15));
      if (z > -0.90) return 0.72;
      return lerp(0.75, 0.72, smoothstep(-0.90, -2.22, z));
    },
    halfW: (z) => {
      let w = 0.92;
      const fBulge = Math.exp(-Math.pow((z - 1.32) / 0.48, 2)) * 0.10;
      const rBulge = Math.exp(-Math.pow((z + 1.36) / 0.55, 2)) * 0.135;
      const waist = Math.exp(-Math.pow((z - 0.12) / 0.40, 2)) * 0.050;
      w = w + fBulge + rBulge - waist;
      if (z > 2.02) {
        const p = clamp01((z - 2.02) / 0.24);
        w *= 1 - 0.15 * p * p;
      }
      if (z < -2.04) {
        const p = clamp01((-2.04 - z) / 0.18);
        w *= 1 - 0.06 * p * p;
      }
      return w;
    },
    cab: {
      windshieldBottomZ: 1.02,
      windshieldTopZ: 0.18,
      roofRearZ: -0.34,
      rearGlassBottomZ: -1.78, // Long sleek Italian fastback slope & flying buttresses (no pickup drop!)
      roofY: 1.15,
      roofHalfW: 0.52,
      baseHalfW: 0.74,
      fastbackFerrari: true,
    },
  },

  'mercedes-amg-gt3': {
    zRear: -2.22,
    zFront: 2.32,
    noseWidthFrac: 0.90, // Huge wide flat vertical Panamericana grille face!
    noseCornerLen: 0.18,
    beltY: (z) => {
      // Extra-long straight low-sloped V8 hood ending in bold vertical AMG grille
      if (z > 1.85) return lerp(0.72, 0.62, smoothstep(1.85, 2.32, z));
      if (z > 0.35) return lerp(0.77, 0.72, smoothstep(0.35, 1.85, z));
      if (z > -0.95) return 0.77;
      if (z > -1.80) return lerp(0.77, 0.79, smoothstep(-0.95, -1.80, z));
      return lerp(0.79, 0.73, smoothstep(-1.80, -2.22, z));
    },
    hoodCenterY: (z) => {
      if (z > 1.85) return lerp(0.75, 0.64, smoothstep(1.85, 2.32, z));
      if (z > 0.35) return lerp(0.80, 0.75, smoothstep(0.35, 1.85, z));
      if (z > -1.65) return 0.78;
      return lerp(0.78, 0.72, smoothstep(-1.65, -2.22, z));
    },
    halfW: (z) => {
      let w = 0.94;
      const fBulge = Math.exp(-Math.pow((z - 1.32) / 0.50, 2)) * 0.095;
      const rBulge = Math.exp(-Math.pow((z + 1.40) / 0.52, 2)) * 0.115;
      const waist = Math.exp(-Math.pow((z + 0.05) / 0.44, 2)) * 0.030;
      w = w + fBulge + rBulge - waist;
      if (z > 2.12) {
        const p = clamp01((z - 2.12) / 0.20);
        w *= 1 - 0.13 * p * p;
      }
      if (z < -2.02) {
        const p = clamp01((-2.02 - z) / 0.20);
        w *= 1 - 0.09 * p * p;
      }
      return w;
    },
    cab: {
      windshieldBottomZ: 0.48, // Iconic cab-backward AMG GT3 stance (hood is almost half the car!)
      windshieldTopZ: -0.18,
      roofRearZ: -0.86,
      rearGlassBottomZ: -1.82,
      roofY: 1.19,
      roofHalfW: 0.53,
      baseHalfW: 0.74,
    },
  },
};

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

  _buildCrispBodyPanels(spec, paintMat, rearPaintMat, carbonMat, glossBlackMat, style, isHero) {
    const zRear = spec.zRear;
    const zFront = spec.zFront;
    const lowerY = 0.21;

    // 1. UPPER HOOD / FENDER DECK PANEL (crisp horizontal crease at outer fender edge!)
    // For Porsche 911 hero, split front yellow & rear black cleanly at z = -0.68!
    const buildTopDeck = (zStart, zEnd, mat) => {
      const deck = buildSurfaceMesh(24, 16, (u, v) => {
        const z = lerp(zStart, zEnd, v);
        const a = (u - 0.5) * 2; // -1..+1
        const w = spec.halfW(z) * 0.94;
        const x = a * w;
        const edgeY = spec.beltY(z);
        const ctrY = spec.hoodCenterY(z);
        const r = Math.abs(a);
        // Subtle taut automotive hood camber (NOT ballooned!)
        let y = lerp(ctrY, edgeY, Math.pow(r, 1.35));
        // On Porsche 911, distinct raised cylindrical front fender shoulders flanking sunken hood
        if (style === 'porsche-911-gt3-r' && z > 0.72) {
          const fenderZone = smoothstep(0.42, 0.78, r) * (1 - smoothstep(0.86, 1.0, r) * 0.25);
          const zFade = smoothstep(0.72, 1.15, z) * (1 - smoothstep(1.92, 2.24, z) * 0.5);
          y += 0.085 * fenderZone * zFade;
        }
        return { x, y, z };
      }, mat, false);
      this.bodyGroup.add(deck);
    };

    if (style === 'porsche-911-gt3-r' && isHero) {
      buildTopDeck(zRear, -0.58, glossBlackMat);
      buildTopDeck(-0.58, zFront, paintMat);
    } else {
      buildTopDeck(zRear, zFront, paintMat);
    }

    // 2. LEFT & RIGHT SCULPTED SIDE BODY FLANKS WITH TRUE CIRCULAR WHEEL-ARCH CUTOUTS!
    // Crisp crease along top beltline + crisp subtle flare over wheels + flat taut doors
    for (const side of [-1, 1]) {
      const buildFlank = (zStart, zEnd, mat) => {
        const flank = buildSurfaceMesh(32, 10, (u, v) => {
          const z = lerp(zStart, zEnd, v);
          const topY = spec.beltY(z);
          const wOuter = spec.halfW(z);

          // Circular wheel-arch cutout over front (1.32) and rear (-1.40) tires
          let botY = lowerY;
          let archLipOut = 0;
          for (const [axZ, axR] of [[1.32, 0.395], [-1.40, 0.405]]) {
            const dz = Math.abs(z - axZ);
            if (dz < axR) {
              const archH = 0.34 + Math.sqrt(axR * axR - dz * dz) * 0.96;
              if (archH > botY) botY = archH;
            }
            if (dz < axR + 0.12) {
              const f = Math.cos((dz / (axR + 0.12)) * Math.PI * 0.5);
              archLipOut = Math.max(archLipOut, f * f * 0.032);
            }
          }

          // u=0 is top shoulder edge (matching deck), u=1 is lower rocker sill / arch edge
          const y = lerp(topY, botY, u);
          // Crisp automotive body side profile: sharp bevel at top shoulder, taut door surface, slight tuck at rocker
          const sideWidthFactor =
            u < 0.18
              ? lerp(0.94, 1.0, u / 0.18)
              : u < 0.78
              ? 1.0 + 0.015 * Math.sin(((u - 0.18) / 0.60) * Math.PI)
              : lerp(1.0, 0.92, (u - 0.78) / 0.22);

          const x = side * (wOuter * sideWidthFactor + archLipOut * (1 - u * 0.25));
          return { x, y, z };
        }, mat, side < 0);
        this.bodyGroup.add(flank);
      };

      if (style === 'porsche-911-gt3-r' && isHero) {
        buildFlank(zRear, -0.58, glossBlackMat);
        buildFlank(-0.58, zFront, paintMat);
      } else {
        buildFlank(zRear, zFront, paintMat);
      }

      // Dark carbon GT3 lower rocker skirt + vertical aero exit vent slit right behind front wheel!
      this._addBox(0.11, 0.11, 2.02, carbonMat, side * 0.92, 0.20, -0.04);
      // Signature GT3 dark vertical front-fender air-exit cutout right behind front tire (z = 0.84)
      this._addBox(0.06, 0.36, 0.16, glossBlackMat, side * (spec.halfW(0.84) + 0.005), 0.42, 0.84, 0, side * 0.08, 0, false);
    }

    // 3. WIDE CRISP FRONT BUMPER FACE (recessed dark grille mouth + painted bumper wrap!)
    const noseMat = style === 'mercedes-amg-gt3' && isHero ? paintMat : paintMat;
    const frontCap = buildSurfaceMesh(8, 18, (u, v) => {
      // u: -1..+1 across width, v: 0 = top brow, 1 = bottom splitter edge
      const a = (u - 0.5) * 2;
      const wTop = spec.halfW(zFront) * 0.94;
      const wBot = spec.halfW(zFront - 0.04) * 0.96;
      const x = a * lerp(wTop, wBot, v);
      const browY = lerp(spec.hoodCenterY(zFront), spec.beltY(zFront), Math.pow(Math.abs(a), 1.35));
      const y = lerp(browY, lowerY, v);
      // Slight realistic plan-view curve across nose (crisp, NOT pointy!)
      const zCurve = zFront + 0.05 * (1 - a * a) - 0.03 * v;
      return { x, y, z: zCurve };
    }, noseMat, false);
    this.bodyGroup.add(frontCap);

    // 4. CRISP RECESSED REAR KAMMACK TRANSOM FASCIA (dark carbon rear panel framed by body!)
    const rearCap = buildSurfaceMesh(6, 16, (u, v) => {
      const a = (u - 0.5) * 2;
      const w = spec.halfW(zRear) * 0.94;
      const x = a * w;
      const topY = lerp(spec.hoodCenterY(zRear), spec.beltY(zRear), Math.pow(Math.abs(a), 1.35));
      const y = lerp(topY, 0.36, v); // Bottom opens into rear diffuser & exposed rear tires!
      const zCurve = zRear - 0.03 * (1 - a * a);
      return { x, y, z: zCurve };
    }, glossBlackMat, true);
    this.bodyGroup.add(rearCap);

    // Painted rear upper bumper lip framing the recessed rear panel
    this._addBox(spec.halfW(zRear) * 1.88, 0.08, 0.14, rearPaintMat, 0, spec.beltY(zRear) - 0.02, zRear + 0.02);

    // Dark inner chassis floor + wheel-well liners behind the carved arches
    this._addBox(1.58, 0.05, 4.18, carbonMat, 0, 0.19, 0.0);
    const wellGeo = new THREE.CylinderGeometry(0.385, 0.385, 0.34, 18);
    wellGeo.rotateZ(Math.PI / 2);
    for (const [wx, wz] of [[0.78, 1.32], [-0.78, 1.32], [0.80, -1.40], [-0.80, -1.40]]) {
      const well = new THREE.Mesh(wellGeo, glossBlackMat);
      well.position.set(wx, 0.35, wz);
      this.bodyGroup.add(well);
    }
  }

  /**
   * Builds a realistic framed GT3 cockpit greenhouse:
   * - Dark tinted glossy windshield, side glass & fastback rear glass
   * - Visible interior cockpit tub + tubular GT3 rollcage bars + racing bucket seat
   * - Separate sculpted painted roof skin + crisp 3D A-pillars, B-pillars & C-pillars
   * - Single center GT3 windshield wiper blade + crisp windshield sunstrip banner
   */
  _buildFramedGreenhouse(spec, roofMat, pillarMat, glassMat, carbonMat, style, isHero) {
    const c = spec.cab;
    const zF = c.windshieldBottomZ;
    const zFT = c.windshieldTopZ;
    const zRT = c.roofRearZ;
    const zR = c.rearGlassBottomZ;
    const yRoof = c.roofY;
    const rW = c.roofHalfW;
    const bW = c.baseHalfW;
    const yBaseF = spec.beltY(zF) - 0.02;
    const yBaseR = spec.beltY(zR) - 0.02;

    // 1. Interior dark cockpit tub + tubular GT3 rollcage + racing bucket seat (visible through tinted glass!)
    const cageMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.7, roughness: 0.35 });
    const seatMat = new THREE.MeshStandardMaterial({ color: '#14171d', roughness: 0.85 });
    const dashZ = (zF + zFT) * 0.5;
    this._addBox(1.22, 0.24, 0.42, seatMat, 0, yBaseF + 0.05, dashZ, 0, 0, 0, false); // Dashboard
    this._addBox(0.42, 0.38, 0.26, seatMat, 0.26, yBaseF + 0.16, (zFT + zRT) * 0.5 - 0.10, -0.14, 0, 0, false); // Driver seat

    // Rollcage A-pillar bars + main hoop + rear diagonal braces
    const barGeo = new THREE.CylinderGeometry(0.022, 0.022, 1, 8);
    const addBar = (p1, p2) => {
      const v1 = new THREE.Vector3(...p1);
      const v2 = new THREE.Vector3(...p2);
      const mid = v1.clone().add(v2).multiplyScalar(0.5);
      const len = v1.distanceTo(v2);
      const bar = new THREE.Mesh(barGeo, cageMat);
      bar.position.copy(mid);
      bar.scale.set(1, len, 1);
      bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v2.clone().sub(v1).normalize());
      this.bodyGroup.add(bar);
    };
    const hoopZ = zRT + 0.06;
    addBar([-rW + 0.08, yRoof - 0.06, hoopZ], [rW - 0.08, yRoof - 0.06, hoopZ]); // Main hoop top
    addBar([-rW + 0.08, yRoof - 0.06, hoopZ], [-bW + 0.14, yBaseF, hoopZ]);      // Left hoop leg
    addBar([rW - 0.08, yRoof - 0.06, hoopZ], [bW - 0.14, yBaseF, hoopZ]);        // Right hoop leg
    addBar([-rW + 0.08, yRoof - 0.06, hoopZ], [bW - 0.18, yBaseF, hoopZ]);       // Diagonal X-brace
    addBar([-rW + 0.08, yRoof - 0.06, hoopZ], [-rW + 0.10, yBaseR + 0.02, zR + 0.35]); // Rear stay L
    addBar([rW - 0.08, yRoof - 0.06, hoopZ], [rW - 0.10, yBaseR + 0.02, zR + 0.35]);   // Rear stay R

    // 2. Crisp raked curved FRONT WINDSHIELD glass
    const windshield = buildSurfaceMesh(8, 12, (u, v) => {
      const a = (u - 0.5) * 2;
      const w = lerp(bW, rW, v);
      const x = a * w;
      const z = lerp(zF, zFT, v) + 0.055 * (1 - a * a) * (1 - v * 0.35);
      const y = lerp(yBaseF, yRoof, v) + 0.02 * (1 - a * a);
      return { x, y, z };
    }, glassMat, true);
    windshield.castShadow = false;
    this.bodyGroup.add(windshield);

    // Flush windshield sunstrip banner across top 22% of windshield!
    if (isHero) {
      const sunMat = new THREE.MeshStandardMaterial({
        map: getSunstripTexture(style),
        roughness: 0.25,
        metalness: 0.15,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      });
      const sunstrip = buildSurfaceMesh(3, 12, (u, v) => {
        const vv = lerp(0.75, 0.99, v);
        const a = (u - 0.5) * 2;
        const w = lerp(bW, rW, vv) * 0.985;
        const x = a * w;
        const z = lerp(zF, zFT, vv) + 0.058 * (1 - a * a) * (1 - vv * 0.35) + 0.008;
        const y = lerp(yBaseF, yRoof, vv) + 0.02 * (1 - a * a) + 0.006;
        return { x, y, z };
      }, sunMat, true);
      sunstrip.castShadow = false;
      this.bodyGroup.add(sunstrip);
    }

    // Single black GT3 center windshield wiper blade (huge realism detail!)
    const wiperLen = Math.hypot(zF - zFT, yRoof - yBaseF) * 0.68;
    const wiperTilt = Math.atan2(zF - zFT, yRoof - yBaseF);
    this._addBox(0.022, wiperLen, 0.018, carbonMat, 0.02, lerp(yBaseF, yRoof, 0.38) + 0.02, lerp(zF, zFT, 0.38) + 0.06, wiperTilt, 0, -0.08, false);

    // 3. Sculpted PAINTED ROOF PANEL (crisp roof dome!)
    const roofPanel = buildSurfaceMesh(10, 12, (u, v) => {
      const a = (u - 0.5) * 2;
      const z = lerp(zRT, zFT, v);
      const x = a * rW;
      const archY = c.fastback911 ? 0.025 * Math.sin(v * Math.PI) : 0.015 * Math.sin(v * Math.PI);
      const y = yRoof + 0.028 * (1 - a * a) + archY;
      return { x, y, z };
    }, roofMat, false);
    this.bodyGroup.add(roofPanel);

    // 4. FASTBACK REAR GLASS (smooth taut slope from roofRearZ to rearGlassBottomZ)
    const rearGlass = buildSurfaceMesh(12, 12, (u, v) => {
      const a = (u - 0.5) * 2;
      const z = lerp(zR, zRT, v);
      const w = lerp(c.fastbackFerrari ? bW * 0.76 : bW * 0.92, rW, v);
      const x = a * w;
      const curveT = c.fastback911
        ? Math.pow(v, 0.80)
        : c.fastbackFerrari
        ? Math.pow(v, 1.35) // Sleek concave Italian mid-engine fastback scoop!
        : v;
      const y = lerp(yBaseR, yRoof, curveT) + 0.022 * (1 - a * a);
      return { x, y, z };
    }, glassMat, false);
    rearGlass.castShadow = false;
    this.bodyGroup.add(rearGlass);

    // 5. SLOPED INWARD SIDE WINDOWS + CRISP 3D PAINTED A-PILLARS, B-PILLARS & C-PILLARS!
    for (const side of [-1, 1]) {
      // Side window glass sheet (taut inward tumblehome!)
      const sideGlass = buildSurfaceMesh(14, 4, (u, v) => {
        // v: 0 = rear bottom, 1 = front bottom; u: 0 = top roof rail, 1 = bottom door beltline
        const zTop = lerp(zRT, zFT, v);
        const zBot = lerp(c.fastbackFerrari ? zRT - 0.38 : zR + 0.16, zF - 0.04, v);
        const z = lerp(zTop, zBot, u);
        const yTop = c.fastback911
          ? lerp(yRoof - 0.03, yRoof, smoothstep(0, 0.35, v))
          : yRoof;
        const yBot = spec.beltY(z) - 0.01;
        const y = lerp(yTop, yBot, u);
        const x = side * lerp(rW - 0.01, bW, u);
        return { x, y, z };
      }, glassMat, side < 0);
      sideGlass.castShadow = false;
      this.bodyGroup.add(sideGlass);

      // 3D Sculpted A-pillar framing windshield edge
      const aLen = Math.hypot(zF - zFT, yRoof - yBaseF);
      const aMidZ = (zF + zFT) * 0.5;
      const aMidY = (yRoof + yBaseF) * 0.5;
      const aMidX = side * ((bW + rW) * 0.5);
      const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.065, aLen + 0.04, 0.075), pillarMat);
      aPillar.position.set(aMidX, aMidY, aMidZ);
      aPillar.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(side * (rW - bW), yRoof - yBaseF, zFT - zF).normalize()
      );
      aPillar.castShadow = true;
      this.bodyGroup.add(aPillar);

      // Crisp B-pillar divider bar
      const bZ = (zFT + zRT) * 0.5 - 0.16;
      const bYBot = spec.beltY(bZ);
      const bLen = Math.hypot(bW - rW, yRoof - bYBot);
      const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.055, bLen, 0.085), carbonMat);
      bPillar.position.set(side * ((bW + rW) * 0.5), (yRoof + bYBot) * 0.5, bZ);
      bPillar.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(side * (rW - bW), yRoof - bYBot, 0).normalize()
      );
      this.bodyGroup.add(bPillar);

      // Crisp 3D Painted C-pillar / Sweeping Flying Buttress!
      const cButtress = buildSurfaceMesh(12, 5, (u, v) => {
        const z = lerp(zR, zRT, v);
        const curveT = c.fastback911
          ? Math.pow(v, 0.80)
          : c.fastbackFerrari
          ? Math.pow(v, 1.05) // Smooth flowing red Ferrari 296 flying buttress blending into rear haunches!
          : v;
        const yEdge = lerp(yBaseR, yRoof, curveT);
        const wEdge = lerp(c.fastbackFerrari ? bW * 1.04 : bW * 0.96, rW, v);
        const buttressThick = c.fastbackFerrari ? 0.18 : 0.12;
        const x = side * lerp(wEdge - buttressThick, wEdge + 0.04, u);
        const y = lerp(yEdge + 0.025, c.fastbackFerrari ? spec.beltY(z) - 0.02 : yEdge - 0.03 * (1 - v), u);
        return { x, y, z };
      }, c.fastbackFerrari ? this._ferrariButtressMat || pillarMat : pillarMat, side < 0);
      this.bodyGroup.add(cButtress);
    }
  }

  _addDoorDecals(style, spec, zCenter, widthSpan, heightSpan, yCenter) {
    const tex = getDoorDecalTexture(style);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      roughness: 0.34,
      metalness: 0.12,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const geo = new THREE.PlaneGeometry(widthSpan, heightSpan);
    const xPos = spec.halfW(zCenter) + 0.022;

    const left = new THREE.Mesh(geo, mat);
    left.position.set(xPos, yCenter, zCenter);
    left.rotation.y = Math.PI / 2;
    this.bodyGroup.add(left);

    const right = new THREE.Mesh(geo, mat);
    right.position.set(-xPos, yCenter, zCenter);
    right.rotation.y = -Math.PI / 2;
    this.bodyGroup.add(right);
  }

  _addMirrors(mat, carbonMat, x, y, z) {
    const podGeo = new THREE.SphereGeometry(0.082, 12, 10);
    podGeo.scale(1.22, 0.58, 0.95);
    for (const sx of [-x, x]) {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.15, 8), carbonMat);
      stalk.position.set(sx * 0.90, y - 0.045, z);
      stalk.rotation.z = sx > 0 ? -0.68 : 0.68;
      this.bodyGroup.add(stalk);

      const pod = new THREE.Mesh(podGeo, mat);
      pod.position.set(sx, y, z);
      pod.rotation.y = sx > 0 ? -0.15 : 0.15;
      pod.castShadow = true;
      this.bodyGroup.add(pod);
    }
  }

  _addWing(width, y, z, chord, pylonSpacing, endplateMat, carbonMat, style, isHero = true, redUnderside = false) {
    const wingBlade = new THREE.Mesh(buildAirfoilWingGeometry(width, chord), carbonMat);
    wingBlade.position.set(0, y, z);
    wingBlade.castShadow = true;
    this.bodyGroup.add(wingBlade);

    // Branded top wing lettering strip (MUSTANG / PORSCHE / FERRARI / MERCEDES-AMG)
    if (isHero) {
      const topStrip = new THREE.Mesh(
        new THREE.PlaneGeometry(width * 0.88, chord * 0.72),
        new THREE.MeshStandardMaterial({
          map: getWingTopTexture(style),
          roughness: 0.35,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        })
      );
      topStrip.rotation.x = -Math.PI / 2 - 0.06;
      topStrip.position.set(0, y + 0.046, z);
      this.bodyGroup.add(topStrip);
    }

    if (redUnderside) {
      this._addBox(
        width - 0.08,
        0.014,
        chord * 0.75,
        new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.35 }),
        0,
        y - 0.018,
        z,
        -0.06,
        0,
        0,
        false
      );
    }

    // Contoured GT3 endplates
    const epShape = new THREE.Shape();
    epShape.moveTo(-chord * 0.64, -0.18);
    epShape.lineTo(chord * 0.64, -0.12);
    epShape.lineTo(chord * 0.62, 0.14);
    epShape.lineTo(-chord * 0.56, 0.16);
    epShape.closePath();
    const epGeo = new THREE.ExtrudeGeometry(epShape, {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelSegments: 2,
    });
    epGeo.translate(0, 0, -0.016);
    epGeo.rotateY(-Math.PI / 2);

    const epTexMat = isHero
      ? new THREE.MeshStandardMaterial({ map: getEndplateTexture(style), roughness: 0.34, metalness: 0.15 })
      : endplateMat;
    for (const sx of [-width * 0.5, width * 0.5]) {
      const ep = new THREE.Mesh(epGeo, epTexMat);
      ep.position.set(sx, y - 0.01, z);
      ep.castShadow = true;
      this.bodyGroup.add(ep);
    }

    // Tall curved swan-neck GT3 pylons
    const pylonH = Math.max(0.36, y - 0.74);
    const pylonGeo = buildSwanNeckPylonGeometry(pylonH, 0.22);
    for (const sx of [-pylonSpacing, pylonSpacing]) {
      const pylon = new THREE.Mesh(pylonGeo, carbonMat);
      pylon.position.set(sx, 0.74, z + 0.24);
      pylon.castShadow = true;
      this.bodyGroup.add(pylon);
    }
  }

  _addRearDiffuser(zRear, carbonMat, finCount = 6, width = 1.44, height = 0.24) {
    // Deep recessed diffuser ceiling tunnel
    this._addBox(width, 0.04, 0.52, carbonMat, 0, 0.36, zRear + 0.16, 0.20, 0, 0, false);
    // Tall thin vertical GT3 diffuser blades
    for (let i = 0; i < finCount; i++) {
      const f = -width * 0.46 + (i / (finCount - 1)) * width * 0.92;
      this._addBox(0.026, height, 0.44, carbonMat, f, 0.24, zRear + 0.08, 0.08, 0, 0, false);
    }
  }

  _addExhausts(xOffsets, y, z, radius, exhaustMat, flameMat) {
    const outerGeo = new THREE.CylinderGeometry(radius, radius * 1.05, 0.22, 16);
    outerGeo.rotateX(Math.PI / 2);
    const innerGeo = new THREE.CylinderGeometry(radius * 0.76, radius * 0.76, 0.06, 12);
    innerGeo.rotateX(Math.PI / 2);
    const innerMat = new THREE.MeshBasicMaterial({ color: '#07090c' });

    for (const sx of xOffsets) {
      const pipe = new THREE.Mesh(outerGeo, exhaustMat);
      pipe.position.set(sx, y, z);
      this.bodyGroup.add(pipe);

      const bore = new THREE.Mesh(innerGeo, innerMat);
      bore.position.set(sx, y, z - 0.10);
      this.bodyGroup.add(bore);

      const flame = new THREE.Mesh(new THREE.ConeGeometry(radius * 1.4, 0.44, 10), flameMat);
      flame.rotation.x = -Math.PI / 2;
      flame.position.set(sx, y, z - 0.22);
      this.bodyGroup.add(flame);
      this.backfireMeshes.push(flame);
    }
  }

  _addTaillightMesh(geo, x, y, z, rx = 0, ry = 0) {
    const tlMat = new THREE.MeshStandardMaterial({
      color: '#7f1d1d',
      emissive: '#ff1e2d',
      emissiveIntensity: 0.90,
      roughness: 0.14,
    });
    const tl = new THREE.Mesh(geo, tlMat);
    tl.position.set(x, y, z);
    tl.rotation.set(rx, ry, 0);
    this.bodyGroup.add(tl);
    this.brakeLights.push(tlMat);
    return tl;
  }

  _buildCar(colors, options) {
    const style = CAR_SPECS[options.bodyStyle] ? options.bodyStyle : 'ferrari-296-gt3';
    const spec = CAR_SPECS[style];
    const isHero = Boolean(options.isHeroLivery);
    const primary = colors.primary || '#d91628';
    const accent = colors.accent || '#eab308';
    const caliper = colors.caliper || '#facc15';
    const isAmgHero = style === 'mercedes-amg-gt3' && isHero;

    // Realistic automotive clearcoat PBR materials (satin matte carbon-black on AMG Iron Lynx hero!)
    const paintMat = new THREE.MeshPhysicalMaterial({
      color: isAmgHero ? '#1c2027' : style === 'ford-mustang-gt3' && isHero ? '#1248d4' : primary,
      metalness: isAmgHero ? 0.30 : 0.56,
      roughness: isAmgHero ? 0.44 : 0.20,
      clearcoat: isAmgHero ? 0.22 : 1.0,
      clearcoatRoughness: isAmgHero ? 0.42 : 0.06,
      reflectivity: 0.92,
    });
    const accentMat = new THREE.MeshPhysicalMaterial({
      color: isAmgHero ? '#d4f524' : accent,
      metalness: 0.30,
      roughness: 0.24,
      clearcoat: 0.85,
    });
    const glossBlackMat = new THREE.MeshPhysicalMaterial({
      color: '#0c0f15',
      metalness: 0.44,
      roughness: 0.16,
      clearcoat: 0.92,
    });
    const carbonMat = new THREE.MeshPhysicalMaterial({
      color: '#171b22',
      metalness: 0.32,
      roughness: 0.40,
      clearcoat: 0.35,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      metalness: 0.96,
      roughness: 0.10,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#070b14',
      metalness: 0.20,
      roughness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      transparent: true,
      opacity: 0.78,
    });

    const hlColor = style === 'porsche-911-gt3-r' ? '#fde047' : '#ffffff';
    const hlEmissive = style === 'porsche-911-gt3-r' ? '#facc15' : '#e0f2fe';
    const hlMat = new THREE.MeshStandardMaterial({
      color: hlColor,
      emissive: hlEmissive,
      emissiveIntensity: options.nightMode ? 4.4 : 1.75,
      roughness: 0.10,
    });
    const fogMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#dbeafe',
      emissiveIntensity: options.nightMode ? 4.6 : 2.0,
    });
    const exhaustMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.94, roughness: 0.18 });
    const flameMat = new THREE.MeshBasicMaterial({ color: '#fb923c', transparent: true, opacity: 0 });

    const rearPaintMat = style === 'porsche-911-gt3-r' && isHero ? glossBlackMat : paintMat;
    const roofMat = style === 'ferrari-296-gt3' && isHero ? glossBlackMat : paintMat;
    const pillarMat = style === 'ferrari-296-gt3' && isHero ? glossBlackMat : style === 'porsche-911-gt3-r' && isHero ? glossBlackMat : paintMat;
    // Ferrari 296 GT3 has iconic body-colored (red) sweeping flying buttresses flanking the dark engine glass!
    this._ferrariButtressMat = paintMat;

    // 1. CRISP MULTI-PANEL AUTOMOTIVE BODY & FRAMED COCKPIT WITH ROLLCAGE
    this._buildCrispBodyPanels(spec, paintMat, rearPaintMat, carbonMat, glossBlackMat, style, isHero);
    this._buildFramedGreenhouse(spec, roofMat, pillarMat, glassMat, carbonMat, style, isHero);

    // 2. CURVED CARBON FRONT SPLITTER + ENDPLATES
    const splitterMesh = new THREE.Mesh(
      buildCurvedSplitterGeometry(1.01, 1.50, spec.zFront + 0.09, spec.noseCornerLen, 0.032),
      carbonMat
    );
    splitterMesh.position.set(0, 0.19, 0);
    splitterMesh.castShadow = true;
    this.bodyGroup.add(splitterMesh);

    let tireBrand = 'goodyear';

    // 3. EXACT MODEL-SPECIFIC 3D FEATURES MATCHING THE 11 REFERENCE PHOTOS!
    if (style === 'ford-mustang-gt3') {
      // =========================================================================
      // FORD MUSTANG GT3 (Photos 1, 2, 3 — Bold wide flat nose, tri-bar rear, fastback)
      // =========================================================================
      tireBrand = 'goodyear';
      const whiteMat = new THREE.MeshPhysicalMaterial({ color: '#f8fafc', metalness: 0.2, roughness: 0.25, clearcoat: 0.9 });

      // Wide trapezoidal black upper Mustang grille + bold arched carbon lower mouth (Photo 2!)
      this._addBox(1.18, 0.16, 0.10, glossBlackMat, 0, 0.56, spec.zFront + 0.02);
      this._addBox(1.52, 0.26, 0.12, carbonMat, 0, 0.32, spec.zFront + 0.03);
      // Iconic slim angry horizontal Mustang LED headlights (3 blocks per side!)
      for (const sx of [-0.68, 0.68]) {
        this._addBox(0.36, 0.10, 0.09, glossBlackMat, sx, 0.59, spec.zFront + 0.01, 0, sx > 0 ? -0.10 : 0.10, 0, false);
        for (const dx of [-0.10, 0, 0.10]) {
          this._addBox(0.07, 0.055, 0.05, hlMat, sx + dx, 0.59, spec.zFront + 0.04, 0, sx > 0 ? -0.10 : 0.10, 0, false);
        }
        // Front carbon corner dive planes
        this._addBox(0.16, 0.024, 0.34, carbonMat, sx * 1.44, 0.33, 2.04, 0.10, 0, sx > 0 ? -0.16 : 0.16);
      }

      // Dual deep recessed black carbon hood extractor scoops (Photo 2!)
      for (const sx of [-0.46, 0.46]) {
        this._addBox(0.36, 0.04, 0.58, glossBlackMat, sx, 0.785, 1.32, 0.03, 0, 0, false);
        for (let lz = 1.12; lz <= 1.52; lz += 0.13) {
          this._addBox(0.32, 0.035, 0.04, carbonMat, sx, 0.80, lz, 0.22, 0, 0, false);
        }
      }

      // Crisp short trunk upturned ducktail lip (Photo 1 & 3!)
      this._addBox(1.74, 0.06, 0.14, paintMat, 0, 0.80, spec.zRear + 0.06, -0.18, 0, 0);

      // Iconic Mustang Tri-Bar vertical angled red LED taillights inside wide black rear deck panel (Photo 3!)
      this._addBox(1.66, 0.24, 0.08, glossBlackMat, 0, 0.60, spec.zRear - 0.01);
      for (const side of [-1, 1]) {
        for (const bar of [-0.13, 0, 0.13]) {
          this._addTaillightMesh(
            new THREE.BoxGeometry(0.062, 0.165, 0.05),
            side * 0.58 + bar,
            0.60,
            spec.zRear - 0.04,
            0,
            0
          );
        }
      }

      // Side-exit exhaust pipe along lower carbon rocker + white/blue mirrors + roof antenna
      for (const sx of [-0.97, 0.97]) {
        this._addBox(0.06, 0.08, 0.45, exhaustMat, sx, 0.22, -0.20, 0, 0, 0, false);
      }
      this._addMirrors(isHero ? whiteMat : paintMat, carbonMat, 0.99, 0.87, 0.40);
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.32, 6), carbonMat);
      ant.position.set(0, 1.38, -0.35);
      this.bodyGroup.add(ant);

      if (isHero) {
        this._addDoorDecals(style, spec, -0.02, 1.98, 0.54, 0.50);
      }

      this._addRearDiffuser(spec.zRear, carbonMat, 5, 1.48, 0.24);
      this._addWing(2.06, 1.24, -2.14, 0.36, 0.46, whiteMat, carbonMat, style, isHero);
      this._addExhausts([-0.52, 0.52], 0.24, spec.zRear - 0.02, 0.052, exhaustMat, flameMat);

    } else if (style === 'porsche-911-gt3-r') {
      // =========================================================================
      // PORSCHE 911 GT3 R (#91 Manthey EMA — Photos 4, 5, 6!)
      // =========================================================================
      tireBrand = 'goodyear';
      const purpleMat = new THREE.MeshPhysicalMaterial({ color: '#9333ea', metalness: 0.42, roughness: 0.22, clearcoat: 0.9 });

      // Wide low black rectangular EMA front radiator grille + corner ducts + double carbon dive canards (Photo 6!)
      this._addBox(1.22, 0.24, 0.12, glossBlackMat, 0, 0.32, spec.zFront + 0.02);
      // Deep gloss-black sculpted center hood radiator recess (Photo 6!)
      this._addBox(0.86, 0.05, 1.05, glossBlackMat, 0, 0.59, 1.34, 0.21, 0, 0, false);

      // Iconic sloped OVAL YELLOW Porsche 911 endurance headlights embedded smoothly into the raised front fenders!
      const hlRingGeo = new THREE.SphereGeometry(0.155, 16, 12);
      hlRingGeo.scale(0.86, 0.50, 1.40);
      const hlLensGeo = new THREE.SphereGeometry(0.138, 16, 12);
      hlLensGeo.scale(0.84, 0.48, 1.36);
      for (const sx of [-0.67, 0.67]) {
        const ring = new THREE.Mesh(hlRingGeo, glossBlackMat);
        ring.position.set(sx, 0.59, 1.88);
        ring.rotation.set(0.36, sx > 0 ? -0.14 : 0.14, 0);
        this.bodyGroup.add(ring);

        const hl = new THREE.Mesh(hlLensGeo, hlMat);
        hl.position.set(sx, 0.598, 1.90);
        hl.rotation.set(0.36, sx > 0 ? -0.14 : 0.14, 0);
        this.bodyGroup.add(hl);

        // Double carbon front dive-plane canards (Photo 6!)
        this._addBox(0.16, 0.022, 0.34, carbonMat, sx * 1.44, 0.31, 1.92, 0.12, 0, sx > 0 ? -0.18 : 0.18);
        this._addBox(0.14, 0.022, 0.28, carbonMat, sx * 1.44, 0.41, 1.86, 0.14, 0, sx > 0 ? -0.18 : 0.18);

        // Black rear-quarter NACA air intake scoop right ahead of rear wheel (Photo 5!)
        this._addBox(0.06, 0.22, 0.28, glossBlackMat, sx * 1.43, 0.56, -0.78, 0, 0, 0, false);
      }

      // Iconic KW Purple side mirrors (Photos 4, 5, 6!)
      this._addMirrors(isHero ? purpleMat : paintMat, carbonMat, 0.96, 0.84, 0.38);

      // Subtle rear ducktail lip + RAZOR-THIN FULL-WIDTH CONTINUOUS RED PORSCHE 911 LED BAR (Photo 4!)
      this._addBox(1.68, 0.05, 0.14, glossBlackMat, 0, 0.74, spec.zRear + 0.04, -0.14, 0, 0);
      const barCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.80, 0.64, spec.zRear + 0.02),
        new THREE.Vector3(-0.42, 0.65, spec.zRear - 0.03),
        new THREE.Vector3(0.0, 0.65, spec.zRear - 0.04),
        new THREE.Vector3(0.42, 0.65, spec.zRear - 0.03),
        new THREE.Vector3(0.80, 0.64, spec.zRear + 0.02),
      ]);
      this._addTaillightMesh(new THREE.TubeGeometry(barCurve, 26, 0.026, 8, false), 0, 0, 0);

      if (isHero) {
        this._addDoorDecals(style, spec, -0.08, 1.92, 0.52, 0.48);
      }

      this._addRearDiffuser(spec.zRear, carbonMat, 5, 1.40, 0.22);
      // Towering far-rear GT3 R swan-neck wing with red underside accent (Photos 4, 5, 6!)
      this._addWing(2.10, 1.25, -2.14, 0.38, 0.48, glossBlackMat, carbonMat, style, isHero, isHero);
      // Closely-spaced twin center titanium exhausts (Photo 4!)
      this._addExhausts([-0.12, 0.12], 0.28, spec.zRear - 0.02, 0.064, exhaustMat, flameMat);

    } else if (style === 'mercedes-amg-gt3') {
      // =========================================================================
      // MERCEDES-AMG GT3 (#61 Iron Lynx — Photos 9, 10, 11!)
      // =========================================================================
      tireBrand = 'goodyear';
      const limeMat = new THREE.MeshPhysicalMaterial({ color: '#d4f524', metalness: 0.22, roughness: 0.26, clearcoat: 0.85 });

      // HUGE WIDE VERTICAL PANAMERICANA GRILLE with 15 crisp vertical slats + iconic 3-pointed Mercedes Star (Photo 10!)
      this._addBox(1.34, 0.34, 0.10, glossBlackMat, 0, 0.40, spec.zFront + 0.02);
      for (let gx = -0.60; gx <= 0.60; gx += 0.086) {
        this._addBox(0.020, 0.31, 0.09, chromeMat, gx, 0.40, spec.zFront + 0.05, 0, 0, 0, false);
      }
      // Large 3-pointed Mercedes Star centered in thick circular chrome ring!
      const starRing = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.018, 10, 26), chromeMat);
      starRing.position.set(0, 0.41, spec.zFront + 0.09);
      this.bodyGroup.add(starRing);
      for (let a = 0; a < 3; a++) {
        const ang = (a * Math.PI * 2) / 3;
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.11, 0.018), chromeMat);
        spoke.position.set(Math.sin(ang) * 0.05, 0.41 + Math.cos(ang) * 0.05, spec.zFront + 0.09);
        spoke.rotation.z = -ang;
        this.bodyGroup.add(spoke);
      }

      // Bright acid-lime lower front splitter edge & side rocker stripe (Photo 10!)
      if (isHero) {
        this._addBox(1.88, 0.045, 0.14, limeMat, 0, 0.22, spec.zFront + 0.06, 0, 0, 0, false);
        for (const sx of [-0.96, 0.96]) {
          this._addBox(0.05, 0.05, 2.02, limeMat, sx, 0.24, -0.04, 0, 0, 0, false);
        }
      }

      // Aggressive angular triangular AMG LED headlights + stacked blue-white endurance fog pods (Photo 10!)
      for (const sx of [-0.70, 0.70]) {
        this._addBox(0.34, 0.12, 0.10, glossBlackMat, sx, 0.58, spec.zFront - 0.05, 0.16, sx > 0 ? -0.22 : 0.22, 0, false);
        this._addBox(0.30, 0.042, 0.08, hlMat, sx, 0.61, spec.zFront - 0.02, 0.16, sx > 0 ? -0.22 : 0.22, 0, false);
        this._addBox(0.14, 0.14, 0.06, fogMat, sx * 1.06, 0.36, spec.zFront - 0.02, 0, sx > 0 ? -0.22 : 0.22, 0, false);
        // Front carbon dive canard + fender louvers
        this._addBox(0.18, 0.024, 0.36, carbonMat, sx * 1.44, 0.33, 2.04, 0.10, 0, sx > 0 ? -0.18 : 0.18);
        for (let vz = 1.18; vz <= 1.56; vz += 0.12) {
          this._addBox(0.24, 0.03, 0.045, glossBlackMat, sx * 1.05, 0.75, vz, 0.08, 0, 0, false);
        }
      }

      // Deep wide central V8 hood extractor scoop (Photo 10!)
      this._addBox(0.84, 0.05, 0.76, glossBlackMat, 0, 0.76, 1.12, 0.04, 0, 0, false);

      // Cab-backward mirrors + exposed side-exit exhaust pipe in carbon sill (Photos 10 & 11!)
      this._addMirrors(isHero ? glossBlackMat : paintMat, carbonMat, 1.00, 0.85, 0.14);
      for (const sx of [-0.98, 0.98]) {
        this._addBox(0.06, 0.09, 0.50, exhaustMat, sx, 0.24, 0.10, 0, 0, 0, false);
      }

      if (isHero) {
        this._addDoorDecals(style, spec, -0.16, 1.98, 0.54, 0.49);
      }

      // Sleek slim horizontal red AMG taillights + rear Mercedes Star emblem + MASSIVE tall 6-fin vertical diffuser (Photo 9!)
      for (const side of [-1, 1]) {
        this._addTaillightMesh(
          new THREE.BoxGeometry(0.52, 0.062, 0.05),
          side * 0.56,
          0.62,
          spec.zRear - 0.03,
          0,
          side * 0.14
        );
      }
      const rearStar = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.01, 8, 18), chromeMat);
      rearStar.position.set(0, 0.62, spec.zRear - 0.03);
      this.bodyGroup.add(rearStar);

      this._addRearDiffuser(spec.zRear, carbonMat, 6, 1.52, 0.28);
      this._addWing(2.06, 1.20, -2.08, 0.35, 0.46, limeMat, carbonMat, style, isHero);
      this._addExhausts([-0.66, 0.66], 0.26, spec.zRear - 0.02, 0.058, exhaustMat, flameMat);

    } else {
      // =========================================================================
      // FERRARI 296 GT3 (#70 Inception — Photos 7, 8 + original Rosso Corsa photo!)
      // =========================================================================
      tireBrand = 'michelin';
      const goldMat = new THREE.MeshPhysicalMaterial({ color: '#eab308', metalness: 0.42, roughness: 0.25, clearcoat: 0.9 });

      // Wide low Ferrari front radiator mouth + bold gold lower splitter accent!
      this._addBox(1.52, 0.20, 0.10, glossBlackMat, 0, 0.28, spec.zFront + 0.02);
      if (isHero) {
        this._addBox(1.80, 0.038, 0.12, goldMat, 0, 0.21, spec.zFront + 0.06, 0, 0, 0, false);
        for (const sx of [-0.95, 0.95]) {
          this._addBox(0.05, 0.06, 2.02, goldMat, sx, 0.24, -0.02, 0, 0, 0, false);
        }
      }

      // Deep central black hood extractor channel (Photo 7 & 8!)
      this._addBox(0.78, 0.05, 0.78, glossBlackMat, 0, 0.56, 1.32, 0.20, 0, 0, false);

      // Sharp recessed horizontal Ferrari 296 blade headlights + yellow inner corner flash + 4 prominent front fender louvers (Photos 7 & 8!)
      for (const sx of [-0.66, 0.66]) {
        this._addBox(0.38, 0.08, 0.10, glossBlackMat, sx, 0.48, 2.06, 0.20, sx > 0 ? -0.22 : 0.22, 0, false);
        this._addBox(0.28, 0.048, 0.08, hlMat, sx * 1.03, 0.49, 2.09, 0.20, sx > 0 ? -0.22 : 0.22, 0, false);
        if (isHero) {
          this._addBox(0.13, 0.045, 0.08, goldMat, sx * 0.72, 0.47, 2.13, 0.20, sx > 0 ? -0.18 : 0.18, 0, false);
        }
        // 4 prominent black carbon louver slats perched on top of BOTH front fenders (Photo 7 & 8!)
        for (let lz = 1.12; lz <= 1.54; lz += 0.135) {
          this._addBox(0.28, 0.045, 0.055, glossBlackMat, sx * 1.12, 0.68, lz, 0.22, 0, 0, false);
        }
        // Front carbon dive canard
        this._addBox(0.16, 0.022, 0.34, carbonMat, sx * 1.48, 0.31, 1.96, 0.12, 0, sx > 0 ? -0.18 : 0.18);
        // Deep mid-engine side radiator intake behind the door (Photo 8!)
        this._addBox(0.14, 0.34, 0.64, glossBlackMat, sx * 1.42, 0.54, -0.62);
      }

      // Twin thin roof telemetry antennas + sleek red mirrors
      const antGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.30, 6);
      for (const [ax, az] of [[0.14, -0.06], [-0.12, -0.32]]) {
        const ant = new THREE.Mesh(antGeo, carbonMat);
        ant.position.set(ax, 1.32, az);
        this.bodyGroup.add(ant);
      }
      this._addMirrors(paintMat, carbonMat, 0.97, 0.83, 0.52);

      // Louvered rear engine vents nestled cleanly inside the sloped Ferrari 296 engine deck
      for (let ez = -1.10; ez >= -1.72; ez -= 0.15) {
        const ventY = lerp(0.77, 0.88, clamp01((ez + 1.78) / 1.44));
        this._addBox(0.76, 0.025, 0.045, carbonMat, 0, ventY, ez, -0.22, 0, 0, false);
      }

      if (isHero) {
        this._addDoorDecals(style, spec, -0.04, 1.98, 0.54, 0.48);
      }

      // Iconic Ferrari 296 REAR (Photo 8 bottom!): wide dark carbon fascia + twin razor-thin wide horizontal taillights + high twin center exhausts + massive 6-fin diffuser!
      for (const side of [-1, 1]) {
        this._addTaillightMesh(
          new THREE.BoxGeometry(0.46, 0.058, 0.05),
          side * 0.58,
          0.66,
          spec.zRear - 0.03,
          0,
          side * 0.12
        );
      }
      this._addRearDiffuser(spec.zRear, carbonMat, 6, 1.54, 0.26);
      this._addWing(2.04, 1.20, -2.06, 0.35, 0.44, paintMat, carbonMat, style, isHero);
      this._addExhausts([-0.24, 0.24], 0.48, spec.zRear - 0.02, 0.062, exhaustMat, flameMat);
    }

    // Night race headlights
    if (options.nightMode) {
      if (!options.isPlayer) {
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

    // 4. ROUNDED-SHOULDER GT3 RACING WHEELS
    this._buildWheels(caliper, tireBrand);
  }

  _buildWheels(caliper, tireBrand) {
    const tireGeo = getRoundedTireGeometry();
    const tireMat = new THREE.MeshStandardMaterial({ color: '#14171d', roughness: 0.84, metalness: 0.05 });

    const rimBarrelGeo = new THREE.CylinderGeometry(0.228, 0.228, 0.295, 22);
    rimBarrelGeo.rotateZ(Math.PI / 2);
    const rimInnerGeo = new THREE.CylinderGeometry(0.198, 0.198, 0.305, 18);
    rimInnerGeo.rotateZ(Math.PI / 2);
    const rimMat = new THREE.MeshStandardMaterial({ color: '#1e242e', metalness: 0.82, roughness: 0.24 });
    const hubMat = new THREE.MeshStandardMaterial({ color: '#0b0e14', metalness: 0.5, roughness: 0.42 });
    const rotorMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.90, roughness: 0.30 });
    const lockNutMat = new THREE.MeshStandardMaterial({ color: caliper, metalness: 0.72, roughness: 0.22 });

    const spokeGeo = new THREE.BoxGeometry(0.305, 0.41, 0.022);
    const rotorGeo = new THREE.CylinderGeometry(0.175, 0.175, 0.045, 18);
    rotorGeo.rotateZ(Math.PI / 2);
    const nutGeo = new THREE.CylinderGeometry(0.040, 0.040, 0.320, 10);
    nutGeo.rotateZ(Math.PI / 2);

    const sidewallGeo = new THREE.CircleGeometry(0.336, 26);
    const sidewallMat = new THREE.MeshStandardMaterial({
      map: getTireSidewallTexture(tireBrand),
      transparent: true,
      roughness: 0.84,
      metalness: 0.04,
    });
    const calMat = new THREE.MeshPhysicalMaterial({ color: caliper, roughness: 0.26, metalness: 0.35, clearcoat: 0.8 });

    const wheelCoords = [
      { x: 0.87, y: 0.34, z: 1.32, front: true },
      { x: -0.87, y: 0.34, z: 1.32, front: true },
      { x: 0.89, y: 0.34, z: -1.40, front: false },
      { x: -0.89, y: 0.34, z: -1.40, front: false },
    ];

    for (const wc of wheelCoords) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(wc.x, wc.y, wc.z);
      this.root.add(steerPivot);

      const spinGroup = new THREE.Group();
      steerPivot.add(spinGroup);

      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.castShadow = true;
      const rim = new THREE.Mesh(rimBarrelGeo, rimMat);
      const hub = new THREE.Mesh(rimInnerGeo, hubMat);
      const rotor = new THREE.Mesh(rotorGeo, rotorMat);
      rotor.position.x = wc.x > 0 ? -0.04 : 0.04;
      const lockNut = new THREE.Mesh(nutGeo, lockNutMat);

      spinGroup.add(tire, rim, hub, rotor, lockNut);

      for (let k = 0; k < 5; k++) {
        const sp = new THREE.Mesh(spokeGeo, rimMat);
        sp.rotation.x = (k * Math.PI) / 5;
        spinGroup.add(sp);
      }

      const sideFace = new THREE.Mesh(sidewallGeo, sidewallMat);
      if (wc.x > 0) {
        sideFace.position.x = 0.158;
        sideFace.rotation.y = Math.PI / 2;
      } else {
        sideFace.position.x = -0.158;
        sideFace.rotation.y = -Math.PI / 2;
      }
      spinGroup.add(sideFace);

      const cal = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.15, 0.12), calMat);
      cal.position.set(wc.x > 0 ? -0.04 : 0.04, 0.05, -0.13);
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

    const brakeIntensity = physics.isBraking ? 4.6 : 0.75;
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
