'use strict';
const FACES = [
  { n: [1, 0, 0],  u: [0, 0, 1], vAxis: [0, 1, 0], v: [[1, 0, 0], [1, 0, 1], [1, 1, 1], [1, 1, 0]], uv: [[0, 0], [1, 0], [1, 1], [0, 1]], s: 0.76 },
  { n: [-1, 0, 0], u: [0, 0, 1], vAxis: [0, 1, 0], v: [[0, 0, 1], [0, 0, 0], [0, 1, 0], [0, 1, 1]], uv: [[1, 0], [0, 0], [0, 1], [1, 1]], s: 0.76 },
  { n: [0, 1, 0],  u: [1, 0, 0], vAxis: [0, 0, 1], v: [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]], uv: [[0, 0], [1, 0], [1, 1], [0, 1]], s: 1.0 },
  { n: [0, -1, 0], u: [1, 0, 0], vAxis: [0, 0, 1], v: [[0, 0, 1], [1, 0, 1], [1, 0, 0], [0, 0, 0]], uv: [[0, 0], [1, 0], [1, 1], [0, 1]], s: 0.52 },
  { n: [0, 0, 1],  u: [1, 0, 0], vAxis: [0, 1, 0], v: [[0, 0, 1], [0, 1, 1], [1, 1, 1], [1, 0, 1]], uv: [[0, 0], [0, 1], [1, 1], [1, 0]], s: 0.88 },
  { n: [0, 0, -1], u: [1, 0, 0], vAxis: [0, 1, 0], v: [[1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 0]], uv: [[1, 0], [1, 1], [0, 1], [0, 0]], s: 0.88 }
];
const STRIDE = 9;
const MAXQ = 28000;
const VO = new Float32Array(MAXQ * 4 * STRIDE), IO = new Uint32Array(MAXQ * 6);
const VT = new Float32Array(MAXQ * 4 * STRIDE), IT = new Uint32Array(MAXQ * 6);
const AO_TABLE = [1.0, 0.83, 0.68, 0.54];

function perspective(out, fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
  out.fill(0); out[0] = f / aspect; out[5] = f; out[10] = (far + near) * nf; out[11] = -1; out[14] = 2 * far * near * nf;
  return out;
}
function lookAt(out, ex, ey, ez, cx, cy, cz, ux, uy, uz) {
  let zx = ex - cx, zy = ey - cy, zz = ez - cz;
  let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
  let xx = uy * zz - uz * zy, xy = uz * zx - ux * zz, xz = ux * zy - uy * zx;
  l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
  out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
  out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
  out[12] = -(xx * ex + xy * ey + xz * ez);
  out[13] = -(yx * ex + yy * ey + yz * ez);
  out[14] = -(zx * ex + zy * ey + zz * ez);
  out[15] = 1;
  return out;
}
function mulMat(out, a, b) {
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return out;
}

const R = {
  gl: null, canvas: null, prog: null, lineProg: null, boxProg: null, tex: null,
  proj: new Float32Array(16), view: new Float32Array(16), mvp: new Float32Array(16),
  w: 1, h: 1, dpr: 1, drawDist: 4, smoothLight: true,
  sky: { fog: [0.55, 0.75, 0.95], tint: [1, 1, 1], ambient: 1.0 },
  selBuf: null, boxVBO: null, dynVBO: null, dynIBO: null, swing: 0,

  init(canvas) {
    this.canvas = canvas;
    const opts = { alpha: true, antialias: false, depth: true, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' };
    let gl = canvas.getContext('webgl2', opts);
    const isGL2 = !!gl;
    if (!gl) gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts);
    if (!gl) throw new Error('WebGL unavailable');
    this.gl = gl;
    if (!isGL2 && !gl.getExtension('OES_element_index_uint')) throw new Error('OES_element_index_uint unsupported');

    const vs = `precision highp float;
attribute vec3 aPos;attribute vec2 aUV;attribute float aShade;attribute float aAlpha;attribute vec2 aLight;
uniform mat4 uMVP;uniform vec3 uCam;varying vec2 vUV;varying float vShade;varying float vAlpha;varying vec2 vLight;varying float vDist;
void main(){gl_Position=uMVP*vec4(aPos,1.0);vUV=aUV;vShade=aShade;vAlpha=aAlpha;vLight=aLight;vDist=distance(aPos,uCam);}`;
    const fs = `precision mediump float;varying vec2 vUV;varying float vShade;varying float vAlpha;varying vec2 vLight;varying float vDist;
uniform sampler2D uTex;uniform vec3 uFog;uniform vec3 uTint;uniform float uAmbient;uniform float uNear;uniform float uFar;
void main(){
  vec4 c=texture2D(uTex,vUV);
  if(c.a<0.05)discard;
  float skyL=max(0.09,vLight.x*uAmbient);
  vec3 blkL=vec3(1.0,0.78,0.46)*vLight.y;
  vec3 lCol=max(uTint*skyL,blkL);
  vec3 col=c.rgb*vShade*lCol;
  float f=clamp((vDist-uNear)/(uFar-uNear),0.0,1.0);
  col=mix(col,uFog,f);
  gl_FragColor=vec4(col,c.a*vAlpha);
}`;
    this.prog = this.program(vs, fs);
    this.aPos = gl.getAttribLocation(this.prog, 'aPos');
    this.aUV = gl.getAttribLocation(this.prog, 'aUV');
    this.aShade = gl.getAttribLocation(this.prog, 'aShade');
    this.aAlpha = gl.getAttribLocation(this.prog, 'aAlpha');
    this.aLight = gl.getAttribLocation(this.prog, 'aLight');
    this.uMVP = gl.getUniformLocation(this.prog, 'uMVP');
    this.uCam = gl.getUniformLocation(this.prog, 'uCam');
    this.uTex = gl.getUniformLocation(this.prog, 'uTex');
    this.uFog = gl.getUniformLocation(this.prog, 'uFog');
    this.uTint = gl.getUniformLocation(this.prog, 'uTint');
    this.uAmbient = gl.getUniformLocation(this.prog, 'uAmbient');
    this.uNear = gl.getUniformLocation(this.prog, 'uNear');
    this.uFar = gl.getUniformLocation(this.prog, 'uFar');

    const lvs = `attribute vec3 aPos;uniform mat4 uMVP;void main(){gl_Position=uMVP*vec4(aPos,1.0);}`;
    const lfs = `precision mediump float;uniform vec4 uColor;void main(){gl_FragColor=uColor;}`;
    this.lineProg = this.program(lvs, lfs);
    this.lPos = gl.getAttribLocation(this.lineProg, 'aPos');
    this.lMVP = gl.getUniformLocation(this.lineProg, 'uMVP');
    this.lColor = gl.getUniformLocation(this.lineProg, 'uColor');
    this.selBuf = gl.createBuffer();

    const bvs = `attribute vec3 aPos;attribute float aShade;
uniform mat4 uMVP;uniform vec3 uCenter;uniform vec3 uScale;uniform float uYaw;
varying float vShade;
void main(){
  vec3 p=aPos*uScale;
  float c=cos(uYaw),s=sin(uYaw);
  vec3 rp=vec3(p.x*c-p.z*s,p.y,p.x*s+p.z*c)+uCenter;
  gl_Position=uMVP*vec4(rp,1.0);
  vShade=aShade;
}`;
    const bfs = `precision mediump float;varying float vShade;uniform vec4 uColor;
void main(){gl_FragColor=vec4(uColor.rgb*vShade,uColor.a);}`;
    this.boxProg = this.program(bvs, bfs);
    this.bPos = gl.getAttribLocation(this.boxProg, 'aPos');
    this.bShade = gl.getAttribLocation(this.boxProg, 'aShade');
    this.bMVP = gl.getUniformLocation(this.boxProg, 'uMVP');
    this.bCenter = gl.getUniformLocation(this.boxProg, 'uCenter');
    this.bScale = gl.getUniformLocation(this.boxProg, 'uScale');
    this.bYaw = gl.getUniformLocation(this.boxProg, 'uYaw');
    this.bColor = gl.getUniformLocation(this.boxProg, 'uColor');

    const bv = [];
    for (let f = 0; f < 6; f++) {
      const fc = FACES[f], p = fc.v;
      const idx = [0, 1, 2, 0, 2, 3];
      for (const k of idx) bv.push(p[k][0] - 0.5, p[k][1] - 0.5, p[k][2] - 0.5, fc.s);
    }
    this.boxVBO = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.boxVBO);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(bv), gl.STATIC_DRAW);

    this.dynVBO = gl.createBuffer();
    this.dynIBO = gl.createBuffer();

    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    this.resize();
  },

  program(vsSrc, fsSrc) {
    const gl = this.gl;
    const mk = (t, src) => {
      const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, mk(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  },

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    const w = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
    if (w === this.canvas.width && h === this.canvas.height) return;
    this.canvas.width = w; this.canvas.height = h;
    this.w = w; this.h = h; this.dpr = dpr;
    this.gl.viewport(0, 0, w, h);
  },

  clear() {
    const gl = this.gl;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  },

  tileUV(ti) {
    const tx = ti % AN, ty = Math.floor(ti / AN);
    const eps = 0.0012;
    return [tx / AN + eps, (tx + 1) / AN - eps, 1 - (ty + 1) / AN + eps, 1 - ty / AN - eps];
  },

  isOpaque(world, x, y, z) {
    const id = world.getBlock(x, y, z);
    const b = id ? BLOCKS[id] : null;
    return !!(b && b.opaque && !b.cloud);
  },

  vertexAO(world, wx, y, wz, fc, vx, vy, vz) {
    const sx = vx === 0 ? -1 : 1, sy = vy === 0 ? -1 : 1, sz = vz === 0 ? -1 : 1;
    const nx = fc.n[0], ny = fc.n[1], nz = fc.n[2];
    const ax = wx + nx, ay = y + ny, az = wz + nz;
    let s1 = 0, s2 = 0, cn = 0;
    if (nx !== 0) {
      s1 = this.isOpaque(world, ax, ay + sy, az) ? 1 : 0;
      s2 = this.isOpaque(world, ax, ay, az + sz) ? 1 : 0;
      cn = this.isOpaque(world, ax, ay + sy, az + sz) ? 1 : 0;
    } else if (ny !== 0) {
      s1 = this.isOpaque(world, ax + sx, ay, az) ? 1 : 0;
      s2 = this.isOpaque(world, ax, ay, az + sz) ? 1 : 0;
      cn = this.isOpaque(world, ax + sx, ay, az + sz) ? 1 : 0;
    } else {
      s1 = this.isOpaque(world, ax + sx, ay, az) ? 1 : 0;
      s2 = this.isOpaque(world, ax, ay + sy, az) ? 1 : 0;
      cn = this.isOpaque(world, ax + sx, ay + sy, az) ? 1 : 0;
    }
    return AO_TABLE[(s1 && s2) ? 3 : (s1 + s2 + cn)];
  },

  pushQuad(V, I, vc, ic, pts, u0, u1, v0, v1, uvs, shade, ao, alpha, skyL, blkL) {
    for (let k = 0; k < 4; k++) {
      const o = vc * STRIDE;
      V[o] = pts[k][0]; V[o + 1] = pts[k][1]; V[o + 2] = pts[k][2];
      V[o + 3] = u0 + uvs[k][0] * (u1 - u0);
      V[o + 4] = v0 + uvs[k][1] * (v1 - v0);
      V[o + 5] = shade * ao[k];
      V[o + 6] = alpha;
      V[o + 7] = skyL;
      V[o + 8] = blkL;
      vc++;
    }
    if (ao[0] + ao[2] > ao[1] + ao[3]) {
      I[ic++] = vc - 4; I[ic++] = vc - 3; I[ic++] = vc - 2;
      I[ic++] = vc - 4; I[ic++] = vc - 2; I[ic++] = vc - 1;
    } else {
      I[ic++] = vc - 3; I[ic++] = vc - 2; I[ic++] = vc - 1;
      I[ic++] = vc - 3; I[ic++] = vc - 1; I[ic++] = vc - 4;
    }
    return [vc, ic];
  },

  buildChunk(world, c) {
    if (c.lightDirty) world.computeLight(c);
    let vo = 0, io = 0, vt = 0, it = 0;
    const data = c.data;

    for (let x = 0; x < CX; x++) for (let z = 0; z < CZ; z++) {
      const base = (x * CZ + z) * WH;
      const wx = c.cx * CX + x, wz = c.cz * CZ + z;
      for (let y = 0; y < WH; y++) {
        const id = data[base + y];
        if (!id) continue;
        const b = BLOCKS[id];
        if (!b) continue;

        if (b.cross) {
          if (vt + 8 > MAXQ * 4) continue;
          const [u0, u1, v0, v1] = this.tileUV(b.top);
          const lt = world.getLight(wx, y, wz);
          const skyL = lt.sky / 15, blkL = lt.block / 15;
          const uvs = [[0, 0], [1, 0], [1, 1], [0, 1]], ao1 = [1, 1, 1, 1];
          let res = this.pushQuad(VT, IT, vt, it,
            [[wx + 0.15, y, wz + 0.15], [wx + 0.85, y, wz + 0.85], [wx + 0.85, y + 0.92, wz + 0.85], [wx + 0.15, y + 0.92, wz + 0.15]],
            u0, u1, v0, v1, uvs, 0.92, ao1, 1, skyL, blkL);
          vt = res[0]; it = res[1];
          res = this.pushQuad(VT, IT, vt, it,
            [[wx + 0.15, y, wz + 0.85], [wx + 0.85, y, wz + 0.15], [wx + 0.85, y + 0.92, wz + 0.15], [wx + 0.15, y + 0.92, wz + 0.85]],
            u0, u1, v0, v1, uvs, 0.92, ao1, 1, skyL, blkL);
          vt = res[0]; it = res[1];
          continue;
        }

        if (b.torch) {
          if (vt + 24 > MAXQ * 4) continue;
          const [u0, u1, v0, v1] = this.tileUV(b.top);
          const uvs = [[0.43, 0.02], [0.57, 0.02], [0.57, 0.86], [0.43, 0.86]], ao1 = [1, 1, 1, 1];
          const x0 = wx + 0.43, x1 = wx + 0.57, z0 = wz + 0.43, z1 = wz + 0.57, y1 = y + 0.72;
          const quads = [
            [[x1, y, z0], [x1, y, z1], [x1, y1, z1], [x1, y1, z0]],
            [[x0, y, z1], [x0, y, z0], [x0, y1, z0], [x0, y1, z1]],
            [[x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1]],
            [[x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0]]
          ];
          for (const q of quads) {
            const res = this.pushQuad(VT, IT, vt, it, q, u0, u1, v0, v1, uvs, 1.0, ao1, 1, 1, 1);
            vt = res[0]; it = res[1];
          }
          // Glowing torch tip top cap
          const resTop = this.pushQuad(VT, IT, vt, it,
            [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]],
            u0, u1, v0, v1, [[0.44, 0.75], [0.56, 0.75], [0.56, 0.87], [0.44, 0.87]], 1.0, ao1, 1, 1, 1);
          vt = resTop[0]; it = resTop[1];
          continue;
        }

        const trans = b.alpha < 1 || b.id === 11 || b.liquid || b.cloud;
        const V = trans ? VT : VO, I = trans ? IT : IO;
        let vc = trans ? vt : vo, ic = trans ? it : io;
        const inset = b.cactus ? 0.0625 : 0;
        const topH = b.bed ? 0.56 : (id === 7 && world.getBlock(wx, y + 1, wz) === 0 ? 0.88 : 1.0);

        for (let f = 0; f < 6; f++) {
          const fc = FACES[f];
          const nx = wx + fc.n[0], ny = y + fc.n[1], nz = wz + fc.n[2];
          const nb = world.getBlock(nx, ny, nz);
          if (nb) {
            const nbb = BLOCKS[nb];
            if (nbb && nbb.opaque && (!b.cactus || f === 3)) continue;
            if (nb === id && (trans || b.cactus)) continue;
          }
          if (vc + 4 > MAXQ * 4) break;
          const ti = f === 2 ? b.top : (f === 3 ? b.bottom : (f === 4 && b.front !== undefined ? b.front : b.side));
          const [u0, u1, v0, v1] = this.tileUV(ti);

          let skyL = 1, blkL = 0;
          if (b.light) { skyL = 1; blkL = b.light / 15; }
          else if (b.cloud) { skyL = 1; blkL = 0; }
          else {
            const lt = world.getLight(nx, ny, nz);
            skyL = lt.sky / 15; blkL = lt.block / 15;
          }

          const pts = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
          const ao = [1, 1, 1, 1];
          for (let k = 0; k < 4; k++) {
            const vv = fc.v[k];
            pts[k][0] = wx + (vv[0] === 0 ? inset : 1 - inset);
            pts[k][1] = y + (vv[1] === 0 ? 0 : topH);
            pts[k][2] = wz + (vv[2] === 0 ? inset : 1 - inset);
            if (this.smoothLight && !b.light && !b.cloud && !b.liquid) {
              ao[k] = this.vertexAO(world, wx, y, wz, fc, vv[0], vv[1], vv[2]);
            }
          }
          const res = this.pushQuad(V, I, vc, ic, pts, u0, u1, v0, v1, fc.uv, fc.s, ao, b.alpha, skyL, blkL);
          vc = res[0]; ic = res[1];
        }
        if (trans) { vt = vc; it = ic; } else { vo = vc; io = ic; }
      }
    }
    this.upload(c, 'mesh', VO, IO, vo, io);
    this.upload(c, 'trans', VT, IT, vt, it);
    c.dirty = false;
    c.empty = vo === 0 && vt === 0;
  },

  upload(c, prop, V, I, vc, ic) {
    const gl = this.gl;
    const old = c[prop];
    if (!vc) {
      if (old) { gl.deleteBuffer(old.vbo); gl.deleteBuffer(old.ibo); c[prop] = null; }
      return;
    }
    let m = old;
    if (!m) { m = c[prop] = { vbo: gl.createBuffer(), ibo: gl.createBuffer(), count: 0 }; }
    gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, V.subarray(0, vc * STRIDE), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I.subarray(0, ic), gl.STATIC_DRAW);
    m.count = ic;
  },

  setCamera(p) {
    const aspect = this.w / this.h;
    perspective(this.proj, (p.fovNow || p.fov) * Math.PI / 180, aspect, 0.06, 210);
    const cp = Math.cos(p.pitch), sp = Math.sin(p.pitch), cy = Math.cos(p.yaw), sy = Math.sin(p.yaw);
    const fx = sy * cp, fy = sp, fz = -cy * cp;
    const eyeOff = p.sneaking ? 1.38 : 1.62;
    const ex = p.x, ey = p.y + eyeOff + (p.bobY || 0), ez = p.z;
    lookAt(this.view, ex, ey, ez, ex + fx, ey + fy, ez + fz, 0, 1, 0);
    mulMat(this.mvp, this.proj, this.view);
    return { fx, fy, fz, ex, ey, ez };
  },

  drawWorld(world, p, dt, breakProg) {
    const gl = this.gl;
    if (this.swing > 0) this.swing = Math.max(0, this.swing - dt * 5.2);
    this.resize();
    this.clear();
    const cam = this.setCamera(p);

    gl.useProgram(this.prog);
    gl.uniformMatrix4fv(this.uMVP, false, this.mvp);
    gl.uniform3f(this.uCam, cam.ex, cam.ey, cam.ez);
    gl.uniform1i(this.uTex, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);

    const eyeBlock = world.getBlock(Math.floor(cam.ex), Math.floor(cam.ey), Math.floor(cam.ez));
    const inWater = eyeBlock === 7;
    const inLava = eyeBlock === 33;
    const f = inLava ? [0.75, 0.22, 0.05] : (inWater ? [0.06, 0.22, 0.46] : this.sky.fog);
    const t = inLava ? [1.1, 0.55, 0.35] : (inWater ? [this.sky.tint[0] * 0.62, this.sky.tint[1] * 0.82, this.sky.tint[2]] : this.sky.tint);
    const farDist = Math.max(42, this.drawDist * 16 + 4);
    gl.uniform3f(this.uFog, f[0], f[1], f[2]);
    gl.uniform3f(this.uTint, t[0], t[1], t[2]);
    gl.uniform1f(this.uAmbient, this.sky.ambient);
    gl.uniform1f(this.uNear, (inWater || inLava) ? 2 : farDist * 0.52);
    gl.uniform1f(this.uFar, (inWater || inLava) ? 18 : farDist);

    const list = [];
    const maxD = this.drawDist * 16;
    for (const c of world.chunks.values()) {
      const dx = c.cx * 16 + 8 - cam.ex, dz = c.cz * 16 + 8 - cam.ez;
      const dist = Math.hypot(dx, dz);
      if (dist > maxD + 16) continue;
      const dot = dx * cam.fx + dz * cam.fz;
      if (dot < -22 && dist > 22) continue;
      if (!c.mesh && !c.trans) continue;
      c._d = dist; list.push(c);
    }

    gl.disable(gl.BLEND);
    for (const c of list) if (c.mesh) this.drawMesh(c.mesh);

    this.drawEntities(world);

    gl.useProgram(this.prog);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniformMatrix4fv(this.uMVP, false, this.mvp);
    gl.uniform3f(this.uCam, cam.ex, cam.ey, cam.ez);
    gl.uniform3f(this.uFog, f[0], f[1], f[2]);
    gl.uniform3f(this.uTint, t[0], t[1], t[2]);
    gl.uniform1f(this.uAmbient, this.sky.ambient);
    gl.uniform1f(this.uNear, (inWater || inLava) ? 2 : farDist * 0.52);
    gl.uniform1f(this.uFar, (inWater || inLava) ? 18 : farDist);

    gl.enable(gl.BLEND);
    gl.depthMask(false);
    list.sort((a, b) => b._d - a._d);
    for (const c of list) if (c.trans) this.drawMesh(c.trans);
    gl.depthMask(true);

    if (p.target) {
      this.drawSelection(p.target);
      if (breakProg > 0.02) this.drawBreakOverlay(p.target, breakProg);
    }
    this.drawHand(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  },

  drawMesh(m) {
    const gl = this.gl;
    const b = STRIDE * 4;
    gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ibo);
    gl.enableVertexAttribArray(this.aPos);
    gl.vertexAttribPointer(this.aPos, 3, gl.FLOAT, false, b, 0);
    gl.enableVertexAttribArray(this.aUV);
    gl.vertexAttribPointer(this.aUV, 2, gl.FLOAT, false, b, 12);
    gl.enableVertexAttribArray(this.aShade);
    gl.vertexAttribPointer(this.aShade, 1, gl.FLOAT, false, b, 20);
    gl.enableVertexAttribArray(this.aAlpha);
    gl.vertexAttribPointer(this.aAlpha, 1, gl.FLOAT, false, b, 24);
    gl.enableVertexAttribArray(this.aLight);
    gl.vertexAttribPointer(this.aLight, 2, gl.FLOAT, false, b, 28);
    gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
  },

  drawBox(cx, cy, cz, sx, sy, sz, yaw, r, g, b, a) {
    const gl = this.gl;
    gl.uniform3f(this.bCenter, cx, cy, cz);
    gl.uniform3f(this.bScale, sx, sy, sz);
    gl.uniform1f(this.bYaw, yaw);
    gl.uniform4f(this.bColor, r, g, b, a === undefined ? 1 : a);
    gl.drawArrays(gl.TRIANGLES, 0, 36);
  },

  drawEntities(world) {
    if (typeof Mobs === 'undefined') return;
    if (!Mobs.list.length && !Mobs.tnts.length && !Mobs.parts.length && !Mobs.proj.length) return;
    const gl = this.gl;
    gl.useProgram(this.boxProg);
    gl.uniformMatrix4fv(this.bMVP, false, this.mvp);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.boxVBO);
    gl.enableVertexAttribArray(this.bPos);
    gl.vertexAttribPointer(this.bPos, 3, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(this.bShade);
    gl.vertexAttribPointer(this.bShade, 1, gl.FLOAT, false, 16, 12);

    const amb = Math.max(0.28, this.sky.ambient);

    for (const m of Mobs.list) {
      const sp = MOB_SPECS[m.kind];
      const lt = world.getLight(Math.floor(m.x), Math.floor(m.y + 0.8), Math.floor(m.z));
      const lit = Math.max(lt.sky / 15 * amb, lt.block / 15, 0.25);
      const hurt = m.hurtT > 0;
      const fuseFlash = m.fuse > 0 && ((Math.floor(m.fuse * 14) & 1) === 0);
      const tint = (c) => hurt ? [1, 0.28, 0.28] : (fuseFlash ? [1, 1, 1] : [c[0] * lit, c[1] * lit, c[2] * lit]);
      const bc = tint(sp.body), hc = tint(sp.head), lc = tint(sp.leg);
      const legA = Math.sin(m.walkPhase) * 0.16;
      const cy = Math.cos(m.yaw), sy = Math.sin(m.yaw);

      if (m.kind === 'dragon') {
        const wing = Math.sin(m.walkPhase) * 0.55;
        this.drawBox(m.x, m.y, m.z, 1.1, 0.9, 2.8, m.yaw, bc[0], bc[1], bc[2], 1);
        this.drawBox(m.x + sy * 1.9, m.y + 0.35, m.z - cy * 1.9, 0.85, 0.75, 1.1, m.yaw, hc[0], hc[1], hc[2], 1);
        this.drawBox(m.x - sy * 2.2, m.y + 0.1, m.z + cy * 2.2, 0.38, 0.36, 2.0, m.yaw, lc[0], lc[1], lc[2], 1);
        this.drawBox(m.x - cy * 2.3, m.y + 0.3 + wing, m.z - sy * 2.3, 3.6, 0.14, 1.5, m.yaw, lc[0], lc[1], lc[2], 1);
        this.drawBox(m.x + cy * 2.3, m.y + 0.3 + wing, m.z + sy * 2.3, 3.6, 0.14, 1.5, m.yaw, lc[0], lc[1], lc[2], 1);
        this.drawBox(m.x + sy * 2.46 - cy * 0.22, m.y + 0.45, m.z - cy * 2.46 - sy * 0.22, 0.18, 0.14, 0.06, m.yaw, 0.85, 0.25, 1.0, 1);
        this.drawBox(m.x + sy * 2.46 + cy * 0.22, m.y + 0.45, m.z - cy * 2.46 + sy * 0.22, 0.18, 0.14, 0.06, m.yaw, 0.85, 0.25, 1.0, 1);
        continue;
      }

      if (m.kind === 'blaze') {
        this.drawBox(m.x, m.y + 1.2, m.z, 0.46, 0.46, 0.46, m.yaw, hc[0], hc[1], hc[2], 1);
        for (let r = 0; r < 4; r++) {
          const a = m.walkPhase * 0.5 + (r * Math.PI / 2);
          this.drawBox(m.x + Math.cos(a) * 0.42, m.y + 0.75 + Math.sin(a * 2) * 0.12, m.z + Math.sin(a) * 0.42, 0.12, 0.55, 0.12, m.yaw, bc[0], bc[1], bc[2], 1);
        }
        continue;
      }

      if (m.kind === 'enderman') {
        this.drawBox(m.x - cy * 0.12, m.y + 0.72, m.z - sy * 0.12 + legA * 0.2, 0.14, 1.44, 0.14, m.yaw, lc[0], lc[1], lc[2], 1);
        this.drawBox(m.x + cy * 0.12, m.y + 0.72, m.z + sy * 0.12 - legA * 0.2, 0.14, 1.44, 0.14, m.yaw, lc[0], lc[1], lc[2], 1);
        this.drawBox(m.x, m.y + 1.82, m.z, 0.44, 0.76, 0.24, m.yaw, bc[0], bc[1], bc[2], 1);
        this.drawBox(m.x, m.y + 2.44, m.z, 0.42, 0.42, 0.42, m.yaw, hc[0], hc[1], hc[2], 1);
        this.drawBox(m.x + sy * 0.22 - cy * 0.10, m.y + 2.46, m.z - cy * 0.22 - sy * 0.10, 0.10, 0.06, 0.04, m.yaw, 0.88, 0.32, 1.0, 1);
        this.drawBox(m.x + sy * 0.22 + cy * 0.10, m.y + 2.46, m.z - cy * 0.22 + sy * 0.10, 0.10, 0.06, 0.04, m.yaw, 0.88, 0.32, 1.0, 1);
        continue;
      }

      if (m.kind === 'zombie' || m.kind === 'creeper' || m.kind === 'skeleton' || m.kind === 'piglin') {
        const swell = m.fuse > 0 ? 1 + (1.35 - m.fuse) * 0.14 : 1;
        this.drawBox(m.x - cy * 0.12, m.y + 0.34, m.z - sy * 0.12 + legA * 0.2, 0.20, 0.68, 0.22, m.yaw, lc[0], lc[1], lc[2], 1);
        this.drawBox(m.x + cy * 0.12, m.y + 0.34, m.z + sy * 0.12 - legA * 0.2, 0.20, 0.68, 0.22, m.yaw, lc[0], lc[1], lc[2], 1);
        this.drawBox(m.x, m.y + 1.02, m.z, 0.48 * swell, 0.72 * swell, 0.26 * swell, m.yaw, bc[0], bc[1], bc[2], 1);
        this.drawBox(m.x, m.y + 1.60, m.z, 0.44 * swell, 0.44 * swell, 0.44 * swell, m.yaw, hc[0], hc[1], hc[2], 1);
        const fz = 0.225 * swell;
        this.drawBox(m.x + sy * fz - cy * 0.10 * swell, m.y + 1.64, m.z - cy * fz - sy * 0.10 * swell, 0.08 * swell, 0.08 * swell, 0.03, m.yaw, 0.05, 0.05, 0.05, 1);
        this.drawBox(m.x + sy * fz + cy * 0.10 * swell, m.y + 1.64, m.z - cy * fz + sy * 0.10 * swell, 0.08 * swell, 0.08 * swell, 0.03, m.yaw, 0.05, 0.05, 0.05, 1);
        if (m.kind === 'creeper') {
          this.drawBox(m.x + sy * fz, m.y + 1.53, m.z - cy * fz, 0.14 * swell, 0.10 * swell, 0.03, m.yaw, 0.05, 0.05, 0.05, 1);
        } else {
          this.drawBox(m.x + sy * 0.28 - cy * 0.32, m.y + 1.18, m.z - cy * 0.28 - sy * 0.32, 0.16, 0.18, 0.50, m.yaw, hc[0], hc[1], hc[2], 1);
          this.drawBox(m.x + sy * 0.28 + cy * 0.32, m.y + 1.18, m.z - cy * 0.28 + sy * 0.32, 0.16, 0.18, 0.50, m.yaw, hc[0], hc[1], hc[2], 1);
        }
      } else if (m.kind === 'chicken') {
        this.drawBox(m.x, m.y + 0.42, m.z, 0.36, 0.32, 0.44, m.yaw, bc[0], bc[1], bc[2], 1);
        this.drawBox(m.x + sy * 0.22, m.y + 0.65, m.z - cy * 0.22, 0.22, 0.24, 0.22, m.yaw, hc[0], hc[1], hc[2], 1);
        this.drawBox(m.x + sy * 0.36, m.y + 0.62, m.z - cy * 0.36, 0.14, 0.08, 0.12, m.yaw, 0.96, 0.68, 0.18, 1);
        this.drawBox(m.x - cy * 0.10, m.y + 0.15, m.z - sy * 0.10, 0.08, 0.30, 0.08, m.yaw, lc[0], lc[1], lc[2], 1);
        this.drawBox(m.x + cy * 0.10, m.y + 0.15, m.z + sy * 0.10, 0.08, 0.30, 0.08, m.yaw, lc[0], lc[1], lc[2], 1);
      } else {
        const bh = 0.68;
        const hx = m.x + sy * 0.46, hy = m.y + bh + 0.22, hz = m.z - cy * 0.46;
        this.drawBox(m.x, m.y + bh, m.z, 0.55, 0.48, 0.85, m.yaw, bc[0], bc[1], bc[2], 1);
        this.drawBox(hx, hy, hz, 0.40, 0.38, 0.40, m.yaw, hc[0], hc[1], hc[2], 1);
        this.drawBox(hx + sy * 0.205 - cy * 0.10, hy + 0.05, hz - cy * 0.205 - sy * 0.10, 0.07, 0.06, 0.03, m.yaw, 0.08, 0.08, 0.08, 1);
        this.drawBox(hx + sy * 0.205 + cy * 0.10, hy + 0.05, hz - cy * 0.205 + sy * 0.10, 0.07, 0.06, 0.03, m.yaw, 0.08, 0.08, 0.08, 1);
        if (m.kind === 'pig') this.drawBox(hx + sy * 0.22, hy - 0.05, hz - cy * 0.22, 0.18, 0.12, 0.06, m.yaw, 0.98 * lit, 0.72 * lit, 0.74 * lit, 1);
        for (const ox of [-0.18, 0.18]) for (const oz of [-0.26, 0.26]) {
          const swing = (ox * oz > 0 ? legA : -legA) * 0.4;
          this.drawBox(m.x + cy * ox - sy * (oz + swing), m.y + 0.24, m.z + sy * ox + cy * (oz + swing), 0.16, 0.48, 0.16, m.yaw, lc[0], lc[1], lc[2], 1);
        }
      }
    }

    for (const pr of Mobs.proj) {
      if (pr.kind === 'pearl') this.drawBox(pr.x, pr.y, pr.z, 0.22, 0.22, 0.22, 0, 0.16, 0.72, 0.62, 1);
      else this.drawBox(pr.x, pr.y, pr.z, 0.10, 0.10, 0.45, Math.atan2(pr.vx, -pr.vz), 0.72, 0.56, 0.34, 1);
    }

    for (const t of Mobs.tnts) {
      const flash = (Math.floor(t.fuse * 10) & 1) === 0;
      const sc = 0.98 + (flash ? 0.05 : 0);
      this.drawBox(t.x, t.y + 0.48, t.z, sc, sc, sc, 0, flash ? 1 : 0.85, flash ? 1 : 0.22, flash ? 1 : 0.18, 1);
    }

    for (const pt of Mobs.parts) {
      this.drawBox(pt.x, pt.y, pt.z, pt.size, pt.size, pt.size, 0, pt.col[0], pt.col[1], pt.col[2], 1);
    }
  },

  drawTexturedDyn(V, I, vc, ic, mvp, lightMul) {
    const gl = this.gl;
    gl.useProgram(this.prog);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniformMatrix4fv(this.uMVP, false, mvp);
    gl.uniform3f(this.uCam, 0, 0, 0);
    gl.uniform3f(this.uFog, 0, 0, 0);
    gl.uniform3f(this.uTint, lightMul, lightMul, lightMul);
    gl.uniform1f(this.uAmbient, 1.0);
    gl.uniform1f(this.uNear, 999);
    gl.uniform1f(this.uFar, 1000);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.dynVBO);
    gl.bufferData(gl.ARRAY_BUFFER, V.subarray(0, vc * STRIDE), gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.dynIBO);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I.subarray(0, ic), gl.DYNAMIC_DRAW);

    const b = STRIDE * 4;
    gl.enableVertexAttribArray(this.aPos);
    gl.vertexAttribPointer(this.aPos, 3, gl.FLOAT, false, b, 0);
    gl.enableVertexAttribArray(this.aUV);
    gl.vertexAttribPointer(this.aUV, 2, gl.FLOAT, false, b, 12);
    gl.enableVertexAttribArray(this.aShade);
    gl.vertexAttribPointer(this.aShade, 1, gl.FLOAT, false, b, 20);
    gl.enableVertexAttribArray(this.aAlpha);
    gl.vertexAttribPointer(this.aAlpha, 1, gl.FLOAT, false, b, 24);
    gl.enableVertexAttribArray(this.aLight);
    gl.vertexAttribPointer(this.aLight, 2, gl.FLOAT, false, b, 28);
    gl.drawElements(gl.TRIANGLES, ic, gl.UNSIGNED_INT, 0);
  },

  drawHand(p) {
    const gl = this.gl;
    const id = p.selectedBlock();
    const b = id ? BLOCKS[id] : null;
    const hasItem = b && (p.mode === 'creative' || p.count(id) > 0);
    gl.clear(gl.DEPTH_BUFFER_BIT);

    const proj = new Float32Array(16);
    perspective(proj, 60 * Math.PI / 180, this.w / this.h, 0.05, 10);
    const sw = Math.sin(this.swing * Math.PI);
    const bx = 0.56 - sw * 0.22;
    const by = -0.44 + (p.bobY || 0) * 1.1 - sw * 0.12;
    const bz = -0.95 - sw * 0.18;

    if (!hasItem) {
      gl.useProgram(this.boxProg);
      gl.uniformMatrix4fv(this.bMVP, false, proj);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.boxVBO);
      gl.enableVertexAttribArray(this.bPos);
      gl.vertexAttribPointer(this.bPos, 3, gl.FLOAT, false, 16, 0);
      gl.enableVertexAttribArray(this.bShade);
      gl.vertexAttribPointer(this.bShade, 1, gl.FLOAT, false, 16, 12);
      this.drawBox(bx + 0.06, by - 0.08, bz, 0.18, 0.18, 0.55, 0.35 + sw * 0.6, 0.84, 0.64, 0.50, 1);
      return;
    }

    const V = VT, I = IT;
    let vc = 0, ic = 0;
    const ao1 = [1, 1, 1, 1];
    gl.enable(gl.BLEND);

    if (b.item || b.cross || b.torch) {
      // Render real textured sprite quad from atlas!
      const ti = b.item ? b.tile : b.top;
      const [u0, u1, v0, v1] = this.tileUV(ti);
      const s = 0.28;
      const a = -0.45 - sw * 0.7;
      const ca = Math.cos(a), sa = Math.sin(a);
      const rot = (x, y, z) => [bx + x * ca - z * sa, by + y, bz + x * sa + z * ca];
      const pts = [rot(-s, -s, 0), rot(s, -s, 0), rot(s, s, 0), rot(-s, s, 0)];
      const res = this.pushQuad(V, I, vc, ic, pts, u0, u1, v0, v1, [[0, 0], [1, 0], [1, 1], [0, 1]], 1.0, ao1, 1, 1, 1);
      vc = res[0]; ic = res[1];
    } else {
      // Render real textured 3D cube from atlas!
      const sc = 0.28;
      const ang = 0.58 + sw * 0.7;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const txPt = (vx, vy, vz) => {
        const px = (vx - 0.5) * sc, py = (vy - 0.5) * sc, pz = (vz - 0.5) * sc;
        return [bx + px * ca - pz * sa, by + py, bz + px * sa + pz * ca];
      };
      for (let f = 0; f < 6; f++) {
        const fc = FACES[f];
        const ti = f === 2 ? b.top : (f === 3 ? b.bottom : (f === 4 && b.front !== undefined ? b.front : b.side));
        const [u0, u1, v0, v1] = this.tileUV(ti);
        const pts = fc.v.map(v => txPt(v[0], v[1], v[2]));
        const res = this.pushQuad(V, I, vc, ic, pts, u0, u1, v0, v1, fc.uv, fc.s, ao1, b.alpha || 1, 1, 1);
        vc = res[0]; ic = res[1];
      }
    }
    this.drawTexturedDyn(V, I, vc, ic, proj, 1.0);
  },

  drawSelection(t) {
    const gl = this.gl;
    const e = 0.004;
    const x0 = t.x - e, y0 = t.y - e, z0 = t.z - e, x1 = t.x + 1 + e, y1 = t.y + 1 + e, z1 = t.z + 1 + e;
    const P = [
      x0, y0, z0, x1, y0, z0, x1, y0, z0, x1, y0, z1, x1, y0, z1, x0, y0, z1, x0, y0, z1, x0, y0, z0,
      x0, y1, z0, x1, y1, z0, x1, y1, z0, x1, y1, z1, x1, y1, z1, x0, y1, z1, x0, y1, z1, x0, y1, z0,
      x0, y0, z0, x0, y1, z0, x1, y0, z0, x1, y1, z0, x1, y0, z1, x1, y1, z1, x0, y0, z1, x0, y1, z1
    ];
    gl.useProgram(this.lineProg);
    gl.uniformMatrix4fv(this.lMVP, false, this.mvp);
    gl.uniform4f(this.lColor, 0.02, 0.03, 0.05, 0.85);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.selBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(P), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(this.lPos);
    gl.vertexAttribPointer(this.lPos, 3, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.LINES, 0, 24);
  },

  drawBreakOverlay(t, prog) {
    const stage = Math.max(0, Math.min(9, Math.floor(prog * 10)));
    const [u0, u1, v0, v1] = this.tileUV(80 + stage);
    const V = VT, I = IT;
    let vc = 0, ic = 0;
    const e = 0.005, ao1 = [1, 1, 1, 1];
    for (let f = 0; f < 6; f++) {
      const fc = FACES[f];
      const pts = fc.v.map(v => [t.x + (v[0] ? 1 + e : -e), t.y + (v[1] ? 1 + e : -e), t.z + (v[2] ? 1 + e : -e)]);
      const res = this.pushQuad(V, I, vc, ic, pts, u0, u1, v0, v1, fc.uv, 1.0, ao1, 1.0, 1, 1);
      vc = res[0]; ic = res[1];
    }
    this.gl.enable(this.gl.BLEND);
    this.drawTexturedDyn(V, I, vc, ic, this.mvp, 1.0);
  }
};
