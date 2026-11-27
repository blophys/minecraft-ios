'use strict';
const Sky = {
  canvas: null, ctx: null, w: 1, h: 1, lastDraw: -1, lastT: -1, lastDim: '',
  dim: 'overworld',
  tint: [1, 1, 1], fog: [0.55, 0.75, 0.95], ambient: 1.0,
  stars: [],
  init(canvas) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d');
    let s = 991;
    const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < 180; i++) this.stars.push([rnd(), rnd() * 0.85, rnd() < 0.2 ? 2 : 1, 0.3 + rnd() * 0.7]);
    this.resize();
  },
  resize() {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.floor(innerWidth * dpr)), h = Math.max(1, Math.floor(innerHeight * dpr));
    if (w === this.canvas.width && h === this.canvas.height) return;
    this.canvas.width = w; this.canvas.height = h; this.w = w; this.h = h;
    this.lastDraw = -1;
    if (typeof Main !== 'undefined' && Main.state === 'menu') this.drawMenu();
    else if (typeof Main !== 'undefined' && Main.state !== 'menu') this.draw(Main.worldTime || 0);
  },
  palette(t) {
    if (this.dim === 'nether') {
      return { top: [48, 8, 8], bot: [96, 18, 14], tint: [1.0, 0.72, 0.68], amb: 0.56 };
    }
    if (this.dim === 'end') {
      return { top: [6, 4, 14], bot: [18, 10, 34], tint: [0.88, 0.82, 1.0], amb: 0.65 };
    }
    const keys = [
      [0.00, [24, 36, 72], [255, 148, 94], [1.10, 0.86, 0.72], 0.68],
      [0.08, [50, 102, 178], [255, 192, 142], [1.08, 0.95, 0.86], 0.88],
      [0.20, [54, 126, 218], [172, 216, 255], [1, 1, 1], 1.0],
      [0.34, [44, 110, 208], [158, 204, 248], [1, 1, 1], 1.0],
      [0.44, [60, 94, 176], [255, 202, 150], [1.06, 0.92, 0.80], 0.85],
      [0.50, [40, 46, 100], [255, 118, 78], [1.08, 0.78, 0.62], 0.64],
      [0.57, [17, 22, 54], [74, 62, 112], [0.70, 0.62, 0.72], 0.40],
      [0.70, [6, 9, 24], [16, 24, 52], [0.42, 0.48, 0.68], 0.25],
      [0.86, [5, 8, 20], [12, 18, 40], [0.40, 0.46, 0.66], 0.24],
      [0.94, [22, 28, 56], [78, 68, 108], [0.64, 0.60, 0.72], 0.44],
      [1.00, [24, 36, 72], [255, 148, 94], [1.10, 0.86, 0.72], 0.68]
    ];
    t = ((t % 1) + 1) % 1;
    let a = keys[0], b = keys[keys.length - 1];
    for (let i = 0; i < keys.length - 1; i++) if (t >= keys[i][0] && t <= keys[i + 1][0]) { a = keys[i]; b = keys[i + 1]; break; }
    const f = (t - a[0]) / Math.max(0.0001, b[0] - a[0]);
    const lerp3 = (p, q) => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f];
    const top = lerp3(a[1], b[1]), bot = lerp3(a[2], b[2]), tint = lerp3(a[3], b[3]);
    const amb = a[4] + (b[4] - a[4]) * f;
    return { top, bot, tint, amb };
  },
  isNight(t) {
    if (this.dim === 'end') return true;
    if (this.dim === 'nether') return false;
    t = ((t % 1) + 1) % 1;
    return t > 0.54 && t < 0.94;
  },
  update(t) {
    const p = this.palette(t);
    this.tint = p.tint;
    this.ambient = p.amb;
    this.fog = [p.bot[0] / 255 * 0.92, p.bot[1] / 255 * 0.92, p.bot[2] / 255 * 0.92];
    R.sky.tint = this.tint; R.sky.fog = this.fog; R.sky.ambient = this.ambient;
    const now = performance.now();
    if (this.lastDim !== this.dim || Math.abs(t - this.lastT) > 0.001 || now - this.lastDraw > 700) {
      this.lastT = t;
      this.lastDim = this.dim;
      this.draw(t);
    }
  },
  draw(t) {
    if (!this.ctx) return;
    this.lastDraw = performance.now();
    const w = this.w, h = this.h, c = this.ctx;
    const p = this.palette(t);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, `rgb(${p.top[0] | 0},${p.top[1] | 0},${p.top[2] | 0})`);
    g.addColorStop(0.62, `rgb(${(p.bot[0] * 0.85 + p.top[0] * 0.15) | 0},${(p.bot[1] * 0.85 + p.top[1] * 0.15) | 0},${(p.bot[2] * 0.85 + p.top[2] * 0.15) | 0})`);
    g.addColorStop(1, `rgb(${p.bot[0] | 0},${p.bot[1] | 0},${p.bot[2] | 0})`);
    c.fillStyle = g; c.fillRect(0, 0, w, h);

    if (this.dim === 'nether') return;

    if (this.dim === 'end') {
      for (const s of this.stars) {
        c.fillStyle = `rgba(205,175,255,${s[3] * 0.72})`;
        c.fillRect(s[0] * w, s[1] * h, s[2] * (w / 800 + 1), s[2] * (w / 800 + 1));
      }
      return;
    }

    const elev = Math.sin(t * Math.PI * 2);
    const night = Math.max(0, Math.min(1, -elev * 1.6 + 0.1));
    if (night > 0.02) {
      for (const s of this.stars) {
        if (s[1] > 0.62) continue;
        c.fillStyle = `rgba(235,245,255,${night * s[3] * 0.9})`;
        c.fillRect(s[0] * w, s[1] * h, s[2] * (w / 800 + 1), s[2] * (w / 800 + 1));
      }
    }
    const horizon = h * 0.64;
    const drawOrb = (tt, sun) => {
      const e = Math.sin(tt * Math.PI * 2);
      if (e < -0.18) return;
      const x = w * (0.5 - 0.42 * Math.cos(tt * Math.PI * 2));
      const y = horizon - e * h * 0.46;
      const sz = Math.max(18, h * 0.075);
      const glow = c.createRadialGradient(x, y, 0, x, y, sz * 2.6);
      glow.addColorStop(0, sun ? 'rgba(255,238,150,.55)' : 'rgba(210,225,255,.4)');
      glow.addColorStop(1, 'rgba(255,240,180,0)');
      c.fillStyle = glow; c.fillRect(x - sz * 3, y - sz * 3, sz * 6, sz * 6);
      c.fillStyle = sun ? '#fff3a8' : '#e8eeff';
      c.fillRect(x - sz / 2, y - sz / 2, sz, sz);
      if (!sun) {
        c.fillStyle = 'rgba(160,175,205,.55)';
        c.fillRect(x - sz * 0.25, y - sz * 0.2, sz * 0.28, sz * 0.28);
        c.fillRect(x + sz * 0.05, y + sz * 0.1, sz * 0.2, sz * 0.2);
      }
    };
    drawOrb(t, true);
    drawOrb((t + 0.5) % 1, false);
  },
  drawMenu() {
    if (!this.ctx) return;
    const w = this.w, h = this.h, c = this.ctx;
    this.lastDraw = performance.now();
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#3d82d6'); g.addColorStop(0.55, '#8fc4ef'); g.addColorStop(1, '#d9ecf7');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const sx = w * 0.78, sy = h * 0.2, ss = h * 0.11;
    const glow = c.createRadialGradient(sx, sy, 0, sx, sy, ss * 3);
    glow.addColorStop(0, 'rgba(255,246,180,.85)'); glow.addColorStop(1, 'rgba(255,246,180,0)');
    c.fillStyle = glow; c.fillRect(sx - ss * 3, sy - ss * 3, ss * 6, ss * 6);
    c.fillStyle = '#fff6b4'; c.fillRect(sx - ss / 2, sy - ss / 2, ss, ss);
    const cloud = (x, y, s, a) => {
      c.fillStyle = `rgba(255,255,255,${a})`;
      const u = s / 4;
      c.fillRect(x, y, u * 7, u * 2); c.fillRect(x + u, y - u, u * 4, u * 2); c.fillRect(x + u * 4, y - u * 2, u * 2, u * 2);
    };
    cloud(w * 0.08, h * 0.16, h * 0.12, 0.85);
    cloud(w * 0.46, h * 0.09, h * 0.09, 0.6);
    cloud(w * 0.62, h * 0.26, h * 0.07, 0.5);
    const hill = (base, color, step) => {
      c.fillStyle = color; c.beginPath(); c.moveTo(0, h);
      let x = 0, y = base;
      while (x <= w) {
        c.lineTo(x, y); x += step; y += (Math.sin(x * 0.013) + Math.sin(x * 0.031 + 2)) * step * 0.09;
      }
      c.lineTo(w, h); c.closePath(); c.fill();
    };
    hill(h * 0.58, '#6f9d86', w * 0.045);
    hill(h * 0.68, '#4f8156', w * 0.035);
    hill(h * 0.79, '#3d6b40', w * 0.05);
    const tree = (x, gy, s) => {
      c.fillStyle = '#5b3f27'; c.fillRect(x - s * 0.09, gy - s, s * 0.18, s);
      c.fillStyle = '#2f5c2c'; c.fillRect(x - s * 0.42, gy - s * 1.5, s * 0.84, s * 0.5);
      c.fillRect(x - s * 0.3, gy - s * 1.9, s * 0.6, s * 0.45);
      c.fillStyle = '#3c7236'; c.fillRect(x - s * 0.42, gy - s * 1.5, s * 0.84, s * 0.14);
    };
    tree(w * 0.14, h * 0.9, h * 0.2);
    tree(w * 0.31, h * 0.95, h * 0.15);
    tree(w * 0.86, h * 0.92, h * 0.22);
    const gg = c.createLinearGradient(0, h * 0.82, 0, h);
    gg.addColorStop(0, '#4f8a45'); gg.addColorStop(1, '#2c5528');
    c.fillStyle = gg; c.fillRect(0, h * 0.84, w, h * 0.16);
    const v = c.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, h * 0.95);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,10,.55)');
    c.fillStyle = v; c.fillRect(0, 0, w, h);
  }
};

const SFX = {
  ctx: null, muted: false, noiseBuf: null, unlocked: false,
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const len = Math.floor(this.ctx.sampleRate * 0.6);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    } catch (e) { this.ctx = null; }
  },
  unlockIOS() {
    this.ensure();
    if (!this.ctx || this.unlocked) return;
    try {
      const b = this.ctx.createBuffer(1, 1, 22050);
      const s = this.ctx.createBufferSource();
      s.buffer = b; s.connect(this.ctx.destination);
      s.start(0);
      this.unlocked = true;
    } catch (e) {}
  },
  tone(f0, f1, dur, type, vol) {
    if (this.muted || !this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.08, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
  },
  noise(dur, vol, freq, q) {
    if (this.muted || !this.ctx || !this.noiseBuf) return;
    const c = this.ctx, t = c.currentTime;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq || 900; f.Q.value = q || 0.7;
    const g = c.createGain(); g.gain.setValueAtTime(vol || 0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(c.destination); s.start(t); s.stop(t + dur + 0.02);
  },
  click() { this.ensure(); this.tone(760, 620, 0.05, 'square', 0.045); },
  step(mat) {
    this.ensure();
    const freq = mat === 'stone' ? 880 : (mat === 'wood' ? 560 : (mat === 'sand' ? 1400 : 420));
    this.noise(0.065, 0.022, freq + Math.random() * 140);
  },
  jump() { this.ensure(); this.tone(240, 380, 0.08, 'square', 0.04); },
  bounce() { this.ensure(); this.tone(180, 520, 0.14, 'sine', 0.07); },
  place() { this.ensure(); this.tone(320, 190, 0.09, 'square', 0.055); this.noise(0.05, 0.03, 1100); },
  breakBlock(id) {
    this.ensure();
    const b = BLOCKS[id];
    const f = b && b.mat === 'stone' ? 680 : (b && b.mat === 'wood' ? 950 : 1250);
    this.noise(0.16, 0.09, f);
    this.tone(150, 85, 0.12, 'triangle', 0.045);
  },
  hurt() { this.ensure(); this.tone(190, 85, 0.22, 'sawtooth', 0.085); },
  splash() { this.ensure(); this.noise(0.25, 0.07, 520); },
  hit() { this.ensure(); this.tone(260, 110, 0.12, 'triangle', 0.07); this.noise(0.08, 0.05, 900); },
  eat() { this.ensure(); this.noise(0.11, 0.06, 1600); this.tone(360, 520, 0.09, 'triangle', 0.04); },
  craft() { this.ensure(); this.tone(520, 780, 0.11, 'square', 0.045); },
  bow() { this.ensure(); this.tone(440, 160, 0.12, 'triangle', 0.06); this.noise(0.06, 0.04, 1800); },
  pearl() { this.ensure(); this.tone(620, 280, 0.16, 'sine', 0.06); },
  portal() { this.ensure(); this.tone(220, 660, 0.45, 'sawtooth', 0.06); this.noise(0.4, 0.06, 800); },
  dragon() { this.ensure(); this.tone(140, 52, 0.65, 'sawtooth', 0.12); this.noise(0.45, 0.10, 420); },
  fuse() { this.ensure(); this.noise(0.45, 0.08, 2800, 1.5); },
  boom() { this.ensure(); this.noise(0.55, 0.24, 340, 0.5); this.tone(95, 28, 0.45, 'sawtooth', 0.16); },
  mob(kind) {
    this.ensure();
    if (kind === 'pig') this.tone(320, 240, 0.14, 'sawtooth', 0.035);
    else if (kind === 'cow') this.tone(130, 105, 0.3, 'sawtooth', 0.04);
    else if (kind === 'sheep') this.tone(420, 350, 0.22, 'triangle', 0.035);
    else if (kind === 'enderman') this.tone(520, 190, 0.28, 'sawtooth', 0.04);
    else if (kind === 'blaze') this.noise(0.22, 0.04, 1900);
    else this.tone(125, 78, 0.34, 'sawtooth', 0.04);
  },
  toggle() {
    this.muted = !this.muted;
    if (!this.muted) { this.ensure(); this.click(); }
    return this.muted;
  }
};
