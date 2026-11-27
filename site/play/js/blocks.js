'use strict';
// ---- 16x16 texture atlas (16 px per tile = 256x256) ----
const TILE = 16, AN = 16, ASIZE = TILE * AN;
const atlas = document.createElement('canvas');
atlas.width = atlas.height = ASIZE;
const actx = atlas.getContext('2d');
actx.imageSmoothingEnabled = false;

function makeTile(idx, painter) {
  const ox = (idx % AN) * TILE, oy = Math.floor(idx / AN) * TILE;
  actx.clearRect(ox, oy, TILE, TILE);
  let s = (idx * 7919 + 17) >>> 0;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const set = (x, y, r, g, b, a) => {
    if (x < 0 || y < 0 || x >= TILE || y >= TILE) return;
    actx.fillStyle = a === undefined ? `rgb(${r | 0},${g | 0},${b | 0})` : `rgba(${r | 0},${g | 0},${b | 0},${a})`;
    actx.fillRect(ox + x, oy + y, 1, 1);
  };
  const hex = (x, y, c, w, h) => {
    actx.fillStyle = c;
    actx.fillRect(ox + x, oy + y, w || 1, h || 1);
  };
  const fill = (r, g, b) => { actx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`; actx.fillRect(ox, oy, TILE, TILE); };
  const speck = (r, g, b, n, spread) => {
    for (let i = 0; i < n; i++) {
      const d = (rnd() - 0.5) * (spread || 26);
      set(Math.floor(rnd() * TILE), Math.floor(rnd() * TILE), r + d, g + d, b + d);
    }
  };
  painter({ set, hex, fill, speck, rnd });
}

// 0..33 Overworld core
makeTile(0, t => { t.fill(92, 156, 52); t.speck(92, 156, 52, 130, 34); for (let i = 0; i < 8; i++) t.set(Math.floor(t.rnd() * 16), Math.floor(t.rnd() * 16), 118, 184, 66); });
makeTile(1, t => {
  t.fill(132, 95, 66); t.speck(132, 95, 66, 110, 28);
  for (let x = 0; x < 16; x++) {
    const d = 3 + Math.floor(t.rnd() * 3);
    for (let y = 0; y < d; y++) t.set(x, y, 86 + t.rnd() * 22, 148 + t.rnd() * 24, 46 + t.rnd() * 16);
  }
  for (let i = 0; i < 5; i++) { const x = Math.floor(t.rnd() * 16); t.set(x, 3 + Math.floor(t.rnd() * 2), 74, 132, 40); }
});
makeTile(2, t => { t.fill(134, 96, 67); t.speck(134, 96, 67, 140, 34); for (let i = 0; i < 8; i++) t.set(Math.floor(t.rnd() * 16), Math.floor(t.rnd() * 16), 112, 80, 56); });
makeTile(3, t => {
  t.fill(126, 126, 126); t.speck(126, 126, 126, 150, 26);
  for (let i = 0; i < 5; i++) { const x = Math.floor(t.rnd() * 13), y = Math.floor(t.rnd() * 13); t.set(x, y, 96, 96, 96); t.set(x + 1, y, 96, 96, 96); t.set(x + 1, y + 1, 96, 96, 96); t.set(x, y + 1, 104, 104, 104); }
});
makeTile(4, t => { t.fill(219, 205, 158); t.speck(219, 205, 158, 150, 20); });
makeTile(5, t => {
  t.fill(110, 81, 51);
  for (let x = 0; x < 16; x += 4) { for (let y = 0; y < 16; y++) t.set(x, y, 88, 62, 38); t.set(x + 1, 0, 124, 93, 59); }
  for (let i = 0; i < 9; i++) t.set(Math.floor(t.rnd() * 16), Math.floor(t.rnd() * 16), 74, 51, 31);
});
makeTile(6, t => {
  t.fill(177, 143, 88);
  for (let r = 7; r >= 1; r -= 2) {
    for (let x = 8 - r; x <= 8 + r; x++) { t.set(x, 8 - r, 128, 100, 60); t.set(x, 8 + r, 128, 100, 60); }
    for (let y = 8 - r; y <= 8 + r; y++) { t.set(8 - r, y, 128, 100, 60); t.set(8 + r, y, 128, 100, 60); }
  }
  t.set(8, 8, 120, 92, 55);
});
makeTile(7, t => {
  t.fill(57, 106, 39); t.speck(57, 106, 39, 160, 32);
  for (let i = 0; i < 24; i++) t.set(Math.floor(t.rnd() * 16), Math.floor(t.rnd() * 16), 34, 74, 26);
  for (let i = 0; i < 18; i++) t.set(Math.floor(t.rnd() * 16), Math.floor(t.rnd() * 16), 86, 140, 52);
});
makeTile(8, t => {
  t.fill(49, 104, 186);
  for (let y = 0; y < 16; y += 4) for (let x = 0; x < 16; x++) if ((x + y) % 7 < 3) t.set(x, y + 1, 74, 137, 219);
  for (let i = 0; i < 30; i++) t.set(Math.floor(t.rnd() * 16), Math.floor(t.rnd() * 16), 36, 84, 160);
});
makeTile(9, t => {
  t.fill(161, 124, 78);
  for (let y = 0; y < 16; y += 4) for (let x = 0; x < 16; x++) t.set(x, y, 120, 89, 54);
  for (let x = 3; x < 16; x += 8) for (let y = 0; y < 16; y++) if (y % 4 !== 0) t.set(x, y, 140, 106, 66);
  t.speck(161, 124, 78, 60, 22);
});
makeTile(10, t => {
  t.fill(108, 108, 108);
  const cells = [[0, 0, 7, 7], [8, 0, 7, 6], [0, 8, 6, 7], [7, 7, 8, 8]];
  for (const c of cells) {
    const shade = 82 + Math.floor(t.rnd() * 50);
    for (let y = c[1] + 1; y < c[1] + c[3]; y++) for (let x = c[0] + 1; x < c[0] + c[2]; x++) t.set(x, y, shade, shade, shade);
    for (let x = c[0] + 1; x < c[0] + c[2]; x++) { t.set(x, c[1], 60, 60, 60); t.set(x, c[1] + c[3] - 1, 140, 140, 140); }
    for (let y = c[1] + 1; y < c[1] + c[3]; y++) { t.set(c[0], y, 60, 60, 60); t.set(c[0] + c[2] - 1, y, 140, 140, 140); }
  }
});
makeTile(11, t => {
  t.fill(174, 164, 151);
  for (let row = 0; row < 4; row++) {
    const off = row % 2 ? -4 : 0;
    for (let bx = -8; bx < 16; bx += 8) {
      for (let y = row * 4 + 1; y < row * 4 + 4; y++) for (let x = bx + off + 1; x < bx + off + 7; x++) t.set(x, y, 150 + t.rnd() * 18, 70 + t.rnd() * 12, 56 + t.rnd() * 10);
    }
  }
});
makeTile(12, t => {
  for (let i = 0; i < 16; i++) { t.set(i, 0, 205, 232, 240, 0.9); t.set(i, 15, 205, 232, 240, 0.9); t.set(0, i, 205, 232, 240, 0.9); t.set(15, i, 205, 232, 240, 0.9); }
  for (let i = 0; i < 16; i++) { t.set(i, 1, 180, 215, 228, 0.35); t.set(1, i, 180, 215, 228, 0.35); }
  for (let i = 0; i < 6; i++) { t.set(3 + i, 11 - i, 240, 255, 255, 0.55); t.set(4 + i, 11 - i, 220, 245, 255, 0.3); }
  t.set(11, 4, 255, 255, 255, 0.7); t.set(12, 4, 255, 255, 255, 0.4);
});
makeTile(13, t => { t.fill(52, 50, 56); t.speck(52, 50, 56, 170, 40); for (let i = 0; i < 12; i++) t.set(Math.floor(t.rnd() * 16), Math.floor(t.rnd() * 16), 24, 22, 28); });
makeTile(14, t => {
  t.fill(126, 126, 126); t.speck(126, 126, 126, 100, 22);
  for (let i = 0; i < 5; i++) { const x = 2 + Math.floor(t.rnd() * 11), y = 2 + Math.floor(t.rnd() * 11); for (let k = 0; k < 3; k++) { t.set(x + k, y, 34, 34, 38); t.set(x + 2 - k, y + 1, 30, 30, 34); } }
});
makeTile(15, t => {
  t.fill(126, 126, 126); t.speck(126, 126, 126, 90, 22);
  for (let i = 0; i < 6; i++) { const x = 2 + Math.floor(t.rnd() * 10), y = 2 + Math.floor(t.rnd() * 10); t.set(x, y, 201, 166, 122); t.set(x + 1, y, 184, 146, 102); t.set(x, y + 1, 170, 132, 92); }
});
makeTile(16, t => { t.fill(121, 116, 111); for (let i = 0; i < 70; i++) { const x = Math.floor(t.rnd() * 14), y = Math.floor(t.rnd() * 14), s = 70 + t.rnd() * 70; t.set(x, y, s, s - 4, s - 8); t.set(x + 1, y + 1, s - 20, s - 24, s - 28); } });
makeTile(17, t => { t.fill(239, 247, 253); t.speck(239, 247, 253, 90, 12); for (let i = 0; i < 12; i++) t.set(Math.floor(t.rnd() * 16), Math.floor(t.rnd() * 16), 214, 230, 245); });
makeTile(18, t => { t.fill(24, 18, 38); t.speck(24, 18, 38, 100, 18); for (let i = 0; i < 14; i++) t.set(Math.floor(t.rnd() * 16), Math.floor(t.rnd() * 16), 66 + t.rnd() * 40, 36, 96 + t.rnd() * 40); });
makeTile(19, t => { t.fill(226, 178, 78); t.speck(226, 178, 78, 60, 30); for (let i = 0; i < 20; i++) { const x = Math.floor(t.rnd() * 15), y = Math.floor(t.rnd() * 15); t.set(x, y, 255, 244, 170); t.set(x + 1, y, 255, 220, 120); } });
function wool(r, g, b) { return t => { t.fill(r, g, b); t.speck(r, g, b, 120, 26); for (let i = 0; i < 16; i++) t.set(Math.floor(t.rnd() * 16), Math.floor(t.rnd() * 16), r + 18, g + 18, b + 18); }; }
makeTile(20, wool(172, 54, 54));
makeTile(21, wool(56, 88, 172));
makeTile(22, wool(222, 198, 72));
makeTile(23, wool(68, 146, 64));
makeTile(24, t => { t.fill(221, 209, 164); t.speck(221, 209, 164, 80, 16); for (let y = 2; y < 16; y += 5) for (let x = 0; x < 16; x++) t.set(x, y, 196, 182, 136); });
makeTile(25, t => {
  t.fill(178, 52, 46);
  for (let x = 0; x < 16; x++) { t.set(x, 5, 238, 232, 220); t.set(x, 10, 238, 232, 220); }
  for (let y = 5; y <= 10; y++) { t.set(0, y, 238, 232, 220); t.set(15, y, 238, 232, 220); }
  const L = [[3, 6], [3, 7], [3, 8], [3, 9], [4, 6], [5, 6], [6, 7], [7, 8], [6, 9], [5, 9]];
  for (const p of L) t.set(p[0] + 1, p[1], 30, 28, 28);
  for (const p of [[8, 6], [9, 6], [10, 6], [11, 6], [9, 7], [9, 8], [9, 9], [8, 9], [10, 9], [11, 9]]) t.set(p[0] + 1, p[1], 30, 28, 28);
  t.set(13, 7, 30, 28, 28); t.set(13, 9, 30, 28, 28);
});
makeTile(26, t => {
  t.fill(126, 126, 126); t.speck(126, 126, 126, 80, 20);
  for (let i = 0; i < 5; i++) { const x = 2 + Math.floor(t.rnd() * 10), y = 2 + Math.floor(t.rnd() * 10); t.set(x, y, 110, 236, 230); t.set(x + 1, y, 70, 210, 205); t.set(x, y + 1, 70, 200, 196); }
});
makeTile(27, t => {
  t.fill(126, 126, 126); t.speck(126, 126, 126, 80, 20);
  for (let i = 0; i < 6; i++) { const x = 2 + Math.floor(t.rnd() * 10), y = 2 + Math.floor(t.rnd() * 10); t.set(x, y, 250, 216, 90); t.set(x + 1, y, 230, 188, 60); t.set(x, y + 1, 210, 170, 50); }
});
makeTile(28, t => {
  t.fill(140, 104, 66);
  for (let y = 1; y < 15; y += 7) for (let x = 1; x < 15; x++) t.set(x, y, 92, 66, 40);
  const cols = [[214, 70, 60], [70, 110, 190], [210, 190, 80], [90, 160, 90], [170, 90, 180]];
  for (let shelf = 0; shelf < 2; shelf++) for (let b = 0; b < 5; b++) {
    const c = cols[(b + shelf) % 5]; for (let x = 1 + b * 3; x < 3 + b * 3; x++) for (let y = shelf * 7 + 2; y < shelf * 7 + 6; y++) t.set(x, y, c[0], c[1], c[2]);
  }
});
makeTile(29, t => {
  t.fill(104, 104, 104);
  for (let i = 0; i < 30; i++) { const x = Math.floor(t.rnd() * 14), y = Math.floor(t.rnd() * 14); t.set(x, y, 64 + t.rnd() * 30, 100 + t.rnd() * 40, 52 + t.rnd() * 20); t.set(x + 1, y + 1, 52, 88, 44); }
  for (let i = 0; i < 40; i++) t.set(Math.floor(t.rnd() * 16), Math.floor(t.rnd() * 16), 120, 120, 120);
});
makeTile(30, t => {
  t.fill(224, 132, 40);
  for (let x = 2; x < 16; x += 4) for (let y = 0; y < 16; y++) t.set(x, y, 196, 108, 30);
  for (let i = 0; i < 20; i++) t.set(Math.floor(t.rnd() * 16), Math.floor(t.rnd() * 16), 238, 154, 54);
});
makeTile(31, t => { // Crafting table top 3x3 grid
  t.fill(146, 108, 68);
  t.hex(0, 0, '#5a3f26', 16, 1); t.hex(0, 15, '#5a3f26', 16, 1); t.hex(0, 0, '#5a3f26', 1, 16); t.hex(15, 0, '#5a3f26', 1, 16);
  for (let g = 5; g <= 10; g += 5) { t.hex(1, g, '#6d4c2c', 14, 1); t.hex(g, 1, '#6d4c2c', 1, 14); }
  t.hex(2, 2, '#b88b52', 3, 3); t.hex(7, 7, '#b88b52', 3, 3);
});
makeTile(32, t => { t.fill(255, 255, 255); t.speck(255, 255, 255, 50, 8); for (let i = 0; i < 10; i++) t.set(Math.floor(t.rnd() * 16), Math.floor(t.rnd() * 16), 232, 238, 245); });
makeTile(33, t => { t.fill(245, 250, 255); t.speck(245, 250, 255, 30, 6); });
makeTile(34, t => {
  t.fill(230, 226, 218); t.speck(230, 226, 218, 80, 16);
  for (let i = 0; i < 11; i++) { const x = Math.floor(t.rnd() * 12), y = Math.floor(t.rnd() * 15), w = 2 + Math.floor(t.rnd() * 4); for (let dx = 0; dx < w; dx++) t.set(x + dx, y, 52, 50, 48); }
});
makeTile(35, t => {
  t.fill(202, 180, 128);
  for (let r = 6; r >= 2; r -= 2) {
    for (let x = 8 - r; x <= 8 + r; x++) { t.set(x, 8 - r, 158, 134, 88); t.set(x, 8 + r, 158, 134, 88); }
    for (let y = 8 - r; y <= 8 + r; y++) { t.set(8 - r, y, 158, 134, 88); t.set(8 + r, y, 158, 134, 88); }
  }
});
makeTile(36, t => { t.fill(38, 76, 44); t.speck(38, 76, 44, 150, 24); for (let i = 0; i < 25; i++) t.set(Math.floor(t.rnd() * 16), Math.floor(t.rnd() * 16), 24, 52, 30); });
makeTile(37, t => { t.fill(134, 192, 248); t.speck(148, 206, 255, 60, 18); for (let i = 0; i < 6; i++) { t.set(2 + i, 12 - i, 210, 240, 255); t.set(7 + i, 10 - i, 210, 240, 255); } });
makeTile(38, t => {
  t.fill(236, 98, 20); t.speck(242, 124, 24, 140, 46);
  for (let i = 0; i < 24; i++) { const x = Math.floor(t.rnd() * 15), y = Math.floor(t.rnd() * 15); t.set(x, y, 255, 224, 72); t.set(x + 1, y, 255, 190, 48); }
  for (let i = 0; i < 14; i++) t.set(Math.floor(t.rnd() * 16), Math.floor(t.rnd() * 16), 170, 42, 12);
});
makeTile(39, t => {
  t.fill(58, 128, 48); t.speck(58, 128, 48, 80, 20);
  for (let x = 2; x < 16; x += 4) for (let y = 0; y < 16; y++) t.set(x, y, 42, 98, 36);
  for (let y = 2; y < 15; y += 4) for (let x = 1; x < 15; x += 4) t.set(x, y, 212, 228, 176);
});
makeTile(40, t => { t.fill(70, 144, 58); t.speck(70, 144, 58, 90, 22); });
makeTile(41, t => {
  const blades = [[3,15,4,8],[4,15,5,6],[7,15,7,5],[8,15,9,7],[11,15,10,6],[13,15,12,9]];
  for (const b of blades) for (let y = b[3]; y <= b[1]; y++) {
    const f = (b[1] - y) / Math.max(1, b[1] - b[3]);
    t.set(Math.round(b[0] + (b[2] - b[0]) * f), y, 78 + f * 38, 150 + f * 40, 46 + f * 18);
  }
});
makeTile(42, t => {
  for (let y = 8; y < 16; y++) t.set(8, y, 58, 128, 44);
  t.set(7, 12, 74, 148, 52); t.set(9, 11, 74, 148, 52);
  for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 1; dy++) if (!(Math.abs(dx) === 2 && dy === -2)) t.set(8 + dx, 6 + dy, 218, 42, 42);
  t.set(8, 6, 44, 24, 24); t.set(7, 5, 246, 92, 82);
});
makeTile(43, t => {
  for (let y = 9; y < 16; y++) t.set(7, y, 62, 134, 46);
  t.set(6, 12, 78, 152, 54);
  for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 1; dy++) if (!(Math.abs(dx) === 2 && Math.abs(dy) === 2)) t.set(7 + dx, 7 + dy, 248, 218, 54);
  t.set(7, 7, 255, 244, 132);
});
makeTile(44, t => {
  for (let y = 6; y < 16; y++) { t.set(7, y, 126, 86, 48); t.set(8, y, 102, 68, 36); }
  for (let y = 3; y <= 6; y++) { t.set(7, y, 255, 190 + (6 - y) * 18, 48); t.set(8, y, 255, 165 + (6 - y) * 18, 36); }
  t.set(7, 2, 255, 250, 180); t.set(8, 2, 255, 240, 140);
});
makeTile(45, t => {
  t.fill(188, 44, 44); t.speck(188, 44, 44, 60, 20);
  for (let y = 0; y < 5; y++) for (let x = 1; x < 15; x++) t.set(x, y, 236, 238, 244);
  for (let x = 0; x < 16; x++) { t.set(x, 0, 118, 82, 48); t.set(x, 15, 118, 82, 48); }
});
makeTile(46, t => {
  t.fill(116, 116, 116); t.speck(116, 116, 116, 120, 26);
  for (let y = 3; y <= 6; y++) for (let x = 4; x <= 11; x++) t.set(x, y, 36, 36, 38);
  for (let y = 10; y <= 14; y++) for (let x = 4; x <= 11; x++) t.set(x, y, y > 11 ? 245 : 44, y > 11 ? 128 : 40, y > 11 ? 32 : 40);
});
makeTile(47, t => {
  for (let y = 9; y < 16; y++) t.set(8, y, 112, 76, 44);
  for (let dx = -3; dx <= 3; dx++) for (let dy = -3; dy <= 1; dy++) if (dx * dx + dy * dy <= 9) t.set(8 + dx, 6 + dy, 66 + ((dx + dy) & 1) * 20, 148, 48);
});
makeTile(48, t => {
  t.fill(178, 52, 46);
  t.hex(4, 4, '#222', 8, 8); t.hex(5, 5, '#444', 6, 6); t.hex(7, 7, '#ddd', 2, 2);
});
makeTile(49, t => { t.fill(92, 224, 218); t.speck(110, 238, 234, 70, 24); for (let i = 0; i < 16; i++) { t.set(i, 0, 160, 252, 248); t.set(0, i, 160, 252, 248); t.set(i, 15, 48, 166, 162); t.set(15, i, 48, 166, 162); } });
makeTile(50, t => { t.fill(242, 202, 54); t.speck(248, 216, 74, 70, 24); for (let i = 0; i < 16; i++) { t.set(i, 0, 255, 240, 140); t.set(0, i, 255, 240, 140); t.set(i, 15, 186, 140, 24); t.set(15, i, 186, 140, 24); } });
makeTile(51, t => { t.fill(212, 214, 218); t.speck(220, 222, 226, 60, 18); for (let i = 0; i < 16; i++) { t.set(i, 0, 242, 244, 248); t.set(0, i, 242, 244, 248); t.set(i, 15, 152, 156, 162); t.set(15, i, 152, 156, 162); } });

// 52..78 Nether, End, Enhanced Sides & Specials
makeTile(52, t => { t.fill(106, 44, 42); t.speck(106, 44, 42, 140, 38); for (let i = 0; i < 16; i++) t.set(Math.floor(t.rnd() * 16), Math.floor(t.rnd() * 16), 72, 26, 26); }); // Netherrack
makeTile(53, t => { t.fill(82, 62, 50); t.speck(82, 62, 50, 140, 28); for (let i = 0; i < 14; i++) t.set(Math.floor(t.rnd() * 16), Math.floor(t.rnd() * 16), 54, 40, 32); }); // Soul Sand
makeTile(54, t => {
  t.fill(42, 20, 26);
  for (let row = 0; row < 4; row++) {
    const off = row % 2 ? -4 : 0;
    for (let bx = -8; bx < 16; bx += 8) for (let y = row * 4 + 1; y < row * 4 + 4; y++) for (let x = bx + off + 1; x < bx + off + 7; x++) t.set(x, y, 56 + t.rnd() * 14, 28 + t.rnd() * 8, 34 + t.rnd() * 8);
  }
}); // Nether Bricks
makeTile(55, t => {
  t.fill(106, 44, 42); t.speck(106, 44, 42, 90, 26);
  for (let i = 0; i < 6; i++) { const x = 2 + Math.floor(t.rnd() * 10), y = 2 + Math.floor(t.rnd() * 10); t.set(x, y, 236, 230, 218); t.set(x + 1, y, 216, 208, 194); }
}); // Nether Quartz Ore
makeTile(56, t => { t.fill(238, 232, 224); t.speck(238, 232, 224, 50, 12); for (let i = 0; i < 16; i++) { t.set(i, 15, 206, 198, 188); t.set(15, i, 206, 198, 188); } }); // Quartz Block
makeTile(57, t => {
  t.fill(92, 68, 60); t.speck(92, 68, 60, 100, 28);
  for (let r = 3; r <= 6; r += 3) { t.hex(r, r, '#3b2822', 16 - r * 2, 1); t.hex(r, 15 - r, '#3b2822', 16 - r * 2, 1); }
}); // Ancient Debris
makeTile(58, t => {
  t.fill(124, 34, 210); t.speck(156, 66, 245, 110, 44);
  for (let i = 0; i < 20; i++) t.set(Math.floor(t.rnd() * 16), Math.floor(t.rnd() * 16), 210, 140, 255);
}); // Nether Portal
makeTile(59, t => { t.fill(218, 222, 156); t.speck(218, 222, 156, 140, 28); for (let i = 0; i < 12; i++) t.set(Math.floor(t.rnd() * 16), Math.floor(t.rnd() * 16), 188, 192, 126); }); // End Stone
makeTile(60, t => {
  t.fill(168, 122, 168);
  for (let i = 0; i < 16; i++) { t.set(i, 0, 196, 152, 196); t.set(0, i, 196, 152, 196); t.set(i, 8, 134, 92, 134); t.set(8, i, 134, 92, 134); }
}); // Purpur Block
makeTile(61, t => {
  t.fill(64, 126, 116); t.speck(64, 126, 116, 70, 24);
  t.hex(3, 3, '#d8de9e', 10, 10); t.hex(5, 5, '#3b7e76', 6, 6);
}); // End Portal Frame Top
makeTile(62, t => {
  t.fill(218, 222, 156); t.speck(218, 222, 156, 70, 20);
  t.hex(0, 0, '#407e74', 16, 5);
}); // End Portal Frame Side
makeTile(63, t => {
  t.fill(6, 8, 16);
  for (let i = 0; i < 28; i++) t.set(Math.floor(t.rnd() * 16), Math.floor(t.rnd() * 16), 80 + t.rnd() * 140, 180 + t.rnd() * 75, 220 + t.rnd() * 35);
}); // End Portal
makeTile(64, t => {
  t.fill(64, 28, 24); t.speck(100, 40, 28, 90, 30);
  for (let i = 0; i < 22; i++) { const x = Math.floor(t.rnd() * 15), y = Math.floor(t.rnd() * 15); t.set(x, y, 252, 164, 34); t.set(x + 1, y, 220, 92, 20); }
}); // Magma Block
makeTile(65, t => {
  t.fill(26, 18, 42); t.speck(26, 18, 42, 90, 18);
  for (let i = 0; i < 16; i++) t.set(Math.floor(t.rnd() * 16), Math.floor(t.rnd() * 16), 156, 48, 255);
}); // Crying Obsidian
makeTile(66, t => {
  t.fill(116, 198, 98); t.speck(128, 214, 108, 60, 18);
  t.hex(3, 3, '#5ea84c', 10, 10); t.hex(5, 5, '#8ce078', 6, 6);
}); // Slime Block
makeTile(67, t => {
  t.fill(126, 126, 126); t.speck(126, 126, 126, 80, 20);
  for (let i = 0; i < 5; i++) { const x = 2 + Math.floor(t.rnd() * 10), y = 2 + Math.floor(t.rnd() * 10); t.set(x, y, 48, 224, 96); t.set(x + 1, y, 24, 178, 66); }
}); // Emerald Ore
makeTile(68, t => { t.fill(52, 214, 98); t.speck(76, 232, 122, 60, 20); for (let i = 0; i < 16; i++) { t.set(i, 0, 130, 250, 165); t.set(0, i, 130, 250, 165); t.set(i, 15, 24, 146, 56); t.set(15, i, 24, 146, 56); } }); // Emerald Block
makeTile(69, t => {
  t.fill(158, 218, 206); t.speck(178, 232, 224, 50, 18);
  t.hex(3, 3, '#d9f8f4', 10, 10); t.hex(5, 5, '#f2ffff', 6, 6);
}); // Sea Lantern
makeTile(70, t => {
  t.fill(198, 166, 48); t.speck(198, 166, 48, 100, 26);
  t.hex(0, 4, '#b53a2e', 16, 2); t.hex(0, 11, '#b53a2e', 16, 2);
}); // Hay Bale
makeTile(71, t => { // Crafting Table Side (tools!)
  t.fill(142, 104, 64);
  t.hex(0, 0, '#5c4024', 16, 2); t.hex(0, 14, '#5c4024', 16, 2);
  t.hex(3, 4, '#9ea4ad', 3, 7); t.hex(10, 4, '#9ea4ad', 2, 8); t.hex(9, 4, '#7a522c', 4, 2);
});
makeTile(72, t => { t.fill(116, 116, 116); t.speck(116, 116, 116, 130, 26); t.hex(0, 0, '#5a5a5a', 16, 1); t.hex(0, 15, '#5a5a5a', 16, 1); }); // Furnace Side/Top
makeTile(73, t => { t.fill(214, 124, 36); for (let x = 2; x < 16; x += 4) t.hex(x, 0, '#b5641a', 1, 16); t.hex(7, 6, '#5c4220', 2, 4); }); // Pumpkin Top
makeTile(74, t => {
  t.fill(224, 132, 40);
  for (let x = 2; x < 16; x += 4) t.hex(x, 0, '#c46c1e', 1, 16);
  t.hex(4, 4, '#241408', 2, 2); t.hex(10, 4, '#241408', 2, 2);
  t.hex(4, 10, '#241408', 8, 2); t.hex(6, 9, '#241408', 4, 1);
}); // Carved Pumpkin Face
makeTile(75, t => { t.fill(48, 36, 40); t.speck(70, 52, 56, 80, 20); t.hex(4, 4, '#8842a8', 8, 8); t.hex(6, 6, '#d690ff', 4, 4); }); // Netherite Block
makeTile(76, t => { t.hex(6, 11, '#84588a', 4, 5); t.hex(7, 1, '#fff6ea', 2, 10); }); // End Rod
makeTile(77, t => { t.fill(18, 12, 24); t.speck(46, 22, 62, 60, 20); t.hex(5, 3, '#3c1e54', 6, 10); }); // Dragon Egg

// 80..89 Breaking Crack Stages
for (let st = 0; st < 10; st++) {
  makeTile(80 + st, t => {
    const branches = st + 2;
    for (let b = 0; b < branches; b++) {
      let x = 8, y = 8;
      for (let k = 0; k < 2 + st; k++) {
        x = Math.max(0, Math.min(15, x + Math.floor((t.rnd() - 0.5) * 3.4)));
        y = Math.max(0, Math.min(15, y + Math.floor((t.rnd() - 0.5) * 3.4)));
        t.set(x, y, 0, 0, 0, 0.78);
        if (st >= 5) t.set(Math.min(15, x + 1), y, 20, 20, 20, 0.45);
      }
    }
  });
}

// 96..126 Item Pixel Sprites in Atlas (used for both UI AND 3D Held Hand!)
function itemTile(idx, fn) { makeTile(idx, fn); }
itemTile(96, t => { for (let i = 3; i <= 12; i++) t.hex(i, 15 - i, i % 2 ? '#8f6237' : '#6f4a28', 2, 2); }); // Stick
itemTile(97, t => { t.hex(4, 4, '#242429', 8, 8); t.hex(5, 3, '#383842', 6, 8); t.hex(6, 5, '#525260', 2, 2); }); // Coal
itemTile(98, t => { t.hex(3, 6, '#9ea4ad', 10, 5); t.hex(4, 5, '#d8dce2', 8, 4); t.hex(5, 6, '#fff', 3, 1); }); // Iron Ingot
itemTile(99, t => { t.hex(3, 6, '#c7931d', 10, 5); t.hex(4, 5, '#f7d14a', 8, 4); t.hex(5, 6, '#fff', 3, 1); }); // Gold Ingot
itemTile(100, t => { t.hex(5, 3, '#52f0ea', 6, 10); t.hex(3, 5, '#42d8d2', 10, 6); t.hex(6, 5, '#b6ffff', 3, 3); }); // Diamond
itemTile(101, t => { t.hex(5, 3, '#38e66e', 6, 10); t.hex(4, 5, '#26c456', 8, 6); t.hex(6, 5, '#a8ffc4', 3, 3); }); // Emerald
itemTile(102, t => { t.hex(3, 6, '#362d32', 10, 5); t.hex(4, 5, '#54464e', 8, 4); t.hex(5, 6, '#7a6872', 3, 1); }); // Netherite Ingot
itemTile(103, t => { t.hex(4, 5, '#4c342c', 8, 6); t.hex(5, 6, '#704d42', 5, 4); }); // Netherite Scrap
itemTile(104, t => { t.hex(5, 4, '#ece7de', 6, 8); t.hex(6, 5, '#fff', 3, 4); }); // Quartz
itemTile(105, t => { t.hex(7, 2, '#6d4c2a', 2, 3); t.hex(9, 2, '#5cb646', 2, 2); t.hex(4, 5, '#d62e2e', 8, 8); t.hex(3, 6, '#d62e2e', 10, 6); t.hex(5, 6, '#ff6a6a', 2, 2); }); // Apple
itemTile(106, t => { t.hex(7, 2, '#6d4c2a', 2, 3); t.hex(4, 5, '#f2c630', 8, 8); t.hex(3, 6, '#f2c630', 10, 6); t.hex(5, 6, '#fff39c', 2, 2); }); // Golden Apple
itemTile(107, t => { t.hex(3, 5, '#9d4c2a', 10, 7); t.hex(4, 6, '#bd643c', 8, 5); t.hex(5, 7, '#f2d9c2', 2, 2); }); // Steak
itemTile(108, t => { t.hex(3, 6, '#b57b36', 10, 6); t.hex(4, 5, '#d99c4a', 8, 5); t.hex(5, 6, '#f0be6e', 2, 2); }); // Bread
itemTile(109, t => { t.hex(4, 4, '#cfd6de', 5, 8); t.hex(8, 7, '#4c4f57', 5, 5); t.hex(10, 4, '#ffaa38', 2, 2); }); // Flint & Steel
itemTile(110, t => { t.hex(4, 4, '#14443c', 8, 8); t.hex(3, 5, '#14443c', 10, 6); t.hex(5, 5, '#3be0c4', 4, 4); t.hex(6, 6, '#a6fff0', 2, 2); }); // Ender Pearl
itemTile(111, t => { t.hex(4, 4, '#206858', 8, 8); t.hex(5, 5, '#8ef554', 6, 6); t.hex(7, 5, '#122a16', 2, 6); }); // Eye of Ender
itemTile(112, t => { for (let i = 3; i <= 12; i++) t.hex(i, 15 - i, '#7a522c', 2, 2); t.hex(4, 10, '#8a5d34', 3, 3); t.hex(10, 3, '#c8cdd4', 3, 3); }); // Bow
itemTile(113, t => { for (let i = 4; i <= 11; i++) t.hex(i, 15 - i, '#8f6237', 1, 1); t.hex(10, 3, '#cfd4dc', 3, 3); t.hex(3, 11, '#fff', 3, 3); }); // Arrow
itemTile(114, t => { t.hex(4, 5, '#a8aeb6', 8, 8); t.hex(3, 4, '#888e96', 10, 2); t.hex(5, 6, '#dce0e6', 5, 5); }); // Bucket
itemTile(115, t => { t.hex(4, 5, '#a8aeb6', 8, 8); t.hex(3, 4, '#888e96', 10, 2); t.hex(5, 5, '#3b7ef0', 6, 4); }); // Water Bucket
itemTile(116, t => { t.hex(4, 5, '#a8aeb6', 8, 8); t.hex(3, 4, '#888e96', 10, 2); t.hex(5, 5, '#f47218', 6, 4); }); // Lava Bucket

function toolTile(idx, kind, col, hi) {
  itemTile(idx, t => {
    if (kind === 'pick') {
      for (let i = 3; i <= 11; i++) t.hex(i, 15 - i, '#7a522c', 2, 2);
      t.hex(5, 2, col, 7, 2); t.hex(11, 3, col, 2, 6); t.hex(4, 3, col, 2, 2); t.hex(6, 2, hi, 4, 1);
    } else if (kind === 'axe') {
      for (let i = 3; i <= 11; i++) t.hex(i, 15 - i, '#7a522c', 2, 2);
      t.hex(8, 2, col, 5, 5); t.hex(6, 3, col, 4, 3); t.hex(9, 2, hi, 3, 2);
    } else {
      t.hex(3, 11, '#7a522c', 2, 2); t.hex(4, 9, '#5a3d20', 4, 2);
      for (let i = 5; i <= 12; i++) t.hex(i, 14 - i, col, 2, 2);
      t.hex(11, 2, hi, 2, 2);
    }
  });
}
toolTile(117, 'pick', '#9e7444', '#bf915c');
toolTile(118, 'pick', '#989898', '#bdbdbd');
toolTile(119, 'pick', '#dbe0e6', '#ffffff');
toolTile(120, 'pick', '#4de8e2', '#b4ffff');
toolTile(121, 'pick', '#54444c', '#826b77');
toolTile(122, 'axe',  '#9e7444', '#bf915c');
toolTile(123, 'axe',  '#989898', '#bdbdbd');
toolTile(124, 'axe',  '#dbe0e6', '#ffffff');
toolTile(125, 'axe',  '#54444c', '#826b77');
toolTile(126, 'sword','#9e7444', '#bf915c');
toolTile(127, 'sword','#989898', '#bdbdbd');
toolTile(128, 'sword','#dbe0e6', '#ffffff');
toolTile(129, 'sword','#4de8e2', '#b4ffff');
toolTile(130, 'sword','#54444c', '#826b77');

const B = (id, name, top, side, bottom, extra) => Object.assign({ id, name, top, side, bottom, solid: true, opaque: true, alpha: 1, hard: 0.6 }, extra || {});
const BLOCKS = [];
BLOCKS[1]  = B(1,  'Grass Block',      0,  1,  2, { hard: 0.45, mat: 'grass', drop: 2 });
BLOCKS[2]  = B(2,  'Dirt',             2,  2,  2, { hard: 0.45, mat: 'dirt' });
BLOCKS[3]  = B(3,  'Stone',            3,  3,  3, { hard: 1.5,  mat: 'stone', tool: 'pick', drop: 9 });
BLOCKS[4]  = B(4,  'Sand',             4,  4,  4, { hard: 0.45, mat: 'sand' });
BLOCKS[5]  = B(5,  'Oak Log',          6,  5,  6, { hard: 0.9,  mat: 'wood', tool: 'axe' });
BLOCKS[6]  = B(6,  'Oak Leaves',       7,  7,  7, { hard: 0.22, mat: 'grass' });
BLOCKS[7]  = B(7,  'Water',            8,  8,  8, { solid: false, opaque: false, liquid: true, alpha: 0.72, hard: Infinity });
BLOCKS[8]  = B(8,  'Oak Planks',       9,  9,  9, { hard: 0.85, mat: 'wood', tool: 'axe' });
BLOCKS[9]  = B(9,  'Cobblestone',      10, 10, 10, { hard: 1.4, mat: 'stone', tool: 'pick' });
BLOCKS[10] = B(10, 'Bricks',           11, 11, 11, { hard: 1.4, mat: 'stone', tool: 'pick' });
BLOCKS[11] = B(11, 'Glass',            12, 12, 12, { opaque: false, alpha: 0.95, hard: 0.3, mat: 'stone' });
BLOCKS[12] = B(12, 'Bedrock',          13, 13, 13, { hard: Infinity });
BLOCKS[13] = B(13, 'Coal Ore',         14, 14, 14, { hard: 1.9, mat: 'stone', tool: 'pick', drop: 101 });
BLOCKS[14] = B(14, 'Iron Ore',         15, 15, 15, { hard: 2.2, mat: 'stone', tool: 'pick' });
BLOCKS[15] = B(15, 'Gravel',           16, 16, 16, { hard: 0.5, mat: 'sand' });
BLOCKS[16] = B(16, 'Snow Block',       17, 17, 17, { hard: 0.35, mat: 'sand' });
BLOCKS[17] = B(17, 'Obsidian',         18, 18, 18, { hard: 4.5, mat: 'stone', tool: 'pick' });
BLOCKS[18] = B(18, 'Glowstone',        19, 19, 19, { hard: 0.5, light: 15, mat: 'stone' });
BLOCKS[19] = B(19, 'Red Wool',         20, 20, 20, { hard: 0.5, mat: 'grass' });
BLOCKS[20] = B(20, 'Blue Wool',        21, 21, 21, { hard: 0.5, mat: 'grass' });
BLOCKS[21] = B(21, 'Yellow Wool',      22, 22, 22, { hard: 0.5, mat: 'grass' });
BLOCKS[22] = B(22, 'Green Wool',       23, 23, 23, { hard: 0.5, mat: 'grass' });
BLOCKS[23] = B(23, 'Sandstone',        24, 24, 24, { hard: 0.9, mat: 'stone', tool: 'pick' });
BLOCKS[24] = B(24, 'TNT',              48, 25, 48, { hard: 0.35, tnt: true, mat: 'grass' });
BLOCKS[25] = B(25, 'Diamond Ore',      26, 26, 26, { hard: 2.6, mat: 'stone', tool: 'pick', drop: 104 });
BLOCKS[26] = B(26, 'Gold Ore',         27, 27, 27, { hard: 2.4, mat: 'stone', tool: 'pick' });
BLOCKS[27] = B(27, 'Bookshelf',        9,  28, 9,  { hard: 0.8, mat: 'wood', tool: 'axe' });
BLOCKS[28] = B(28, 'Mossy Cobblestone',29, 29, 29, { hard: 1.4, mat: 'stone', tool: 'pick' });
BLOCKS[29] = B(29, 'Carved Pumpkin',   73, 30, 73, { front: 74, hard: 0.6, mat: 'wood', tool: 'axe' });
BLOCKS[30] = B(30, 'Crafting Table',   31, 71, 9,  { hard: 0.9, mat: 'wood', tool: 'axe', workbench: true });
BLOCKS[31] = B(31, 'Cloud',            32, 32, 32, { solid: false, opaque: false, alpha: 0.84, hard: Infinity, cloud: true });
BLOCKS[32] = B(32, 'Snow Cloud',       33, 33, 33, { solid: false, opaque: false, alpha: 0.8, hard: Infinity, cloud: true });
BLOCKS[33] = B(33, 'Lava',             38, 38, 38, { solid: false, opaque: false, liquid: true, lava: true, alpha: 0.94, light: 15, hard: Infinity });
BLOCKS[34] = B(34, 'Birch Log',        35, 34, 35, { hard: 0.9, mat: 'wood', tool: 'axe' });
BLOCKS[35] = B(35, 'Spruce Leaves',    36, 36, 36, { hard: 0.22, mat: 'grass' });
BLOCKS[36] = B(36, 'Ice',              37, 37, 37, { opaque: false, alpha: 0.78, hard: 0.4, slippery: true, mat: 'stone' });
BLOCKS[37] = B(37, 'Cactus',           40, 39, 40, { hard: 0.4, opaque: false, cactus: true, mat: 'grass' });
BLOCKS[38] = B(38, 'Tall Grass',       41, 41, 41, { solid: false, opaque: false, cross: true, hard: 0.12, mat: 'grass', drop: 0 });
BLOCKS[39] = B(39, 'Poppy',            42, 42, 42, { solid: false, opaque: false, cross: true, hard: 0.12, mat: 'grass' });
BLOCKS[40] = B(40, 'Dandelion',        43, 43, 43, { solid: false, opaque: false, cross: true, hard: 0.12, mat: 'grass' });
BLOCKS[41] = B(41, 'Torch',            44, 44, 44, { solid: false, opaque: false, torch: true, light: 14, hard: 0.1, mat: 'wood' });
BLOCKS[42] = B(42, 'Red Bed',          45, 9,  9,  { hard: 0.5, opaque: false, bed: true, mat: 'wood' });
BLOCKS[43] = B(43, 'Furnace',          72, 72, 72, { front: 46, hard: 1.5, mat: 'stone', tool: 'pick', workbench: true, light: 6 });
BLOCKS[44] = B(44, 'Oak Sapling',      47, 47, 47, { solid: false, opaque: false, cross: true, hard: 0.12, mat: 'grass' });
BLOCKS[45] = B(45, 'Block of Diamond', 49, 49, 49, { hard: 2.5, mat: 'stone', tool: 'pick' });
BLOCKS[46] = B(46, 'Block of Gold',    50, 50, 50, { hard: 2.2, mat: 'stone', tool: 'pick' });
BLOCKS[47] = B(47, 'Block of Iron',    51, 51, 51, { hard: 2.2, mat: 'stone', tool: 'pick' });
// Nether & End & New Blocks
BLOCKS[48] = B(48, 'Netherrack',       52, 52, 52, { hard: 0.45, mat: 'stone', tool: 'pick' });
BLOCKS[49] = B(49, 'Soul Sand',        53, 53, 53, { hard: 0.5, mat: 'sand', slow: true });
BLOCKS[50] = B(50, 'Nether Bricks',    54, 54, 54, { hard: 1.6, mat: 'stone', tool: 'pick' });
BLOCKS[51] = B(51, 'Nether Quartz Ore',55, 55, 55, { hard: 1.8, mat: 'stone', tool: 'pick', drop: 132 });
BLOCKS[52] = B(52, 'Quartz Block',     56, 56, 56, { hard: 1.0, mat: 'stone', tool: 'pick' });
BLOCKS[53] = B(53, 'Ancient Debris',   57, 57, 57, { hard: 4.0, mat: 'stone', tool: 'pick' });
BLOCKS[54] = B(54, 'Nether Portal',    58, 58, 58, { solid: false, opaque: false, alpha: 0.78, light: 13, hard: Infinity, portal: 'nether' });
BLOCKS[55] = B(55, 'End Stone',        59, 59, 59, { hard: 1.8, mat: 'stone', tool: 'pick' });
BLOCKS[56] = B(56, 'Purpur Block',     60, 60, 60, { hard: 1.4, mat: 'stone', tool: 'pick' });
BLOCKS[57] = B(57, 'End Portal Frame', 61, 62, 59, { hard: 5.0, endFrame: true, mat: 'stone', tool: 'pick' });
BLOCKS[58] = B(58, 'End Portal',       63, 63, 63, { solid: false, opaque: false, alpha: 0.96, light: 12, hard: Infinity, portal: 'end' });
BLOCKS[59] = B(59, 'Magma Block',      64, 64, 64, { hard: 0.7, light: 7, magma: true, mat: 'stone', tool: 'pick' });
BLOCKS[60] = B(60, 'Crying Obsidian',  65, 65, 65, { hard: 4.5, light: 10, mat: 'stone', tool: 'pick' });
BLOCKS[61] = B(61, 'Slime Block',      66, 66, 66, { opaque: false, alpha: 0.82, hard: 0.2, bounce: true, mat: 'grass' });
BLOCKS[62] = B(62, 'Emerald Ore',      67, 67, 67, { hard: 2.5, mat: 'stone', tool: 'pick', drop: 120 });
BLOCKS[63] = B(63, 'Block of Emerald', 68, 68, 68, { hard: 2.5, mat: 'stone', tool: 'pick' });
BLOCKS[64] = B(64, 'Sea Lantern',      69, 69, 69, { hard: 0.6, light: 15, mat: 'stone' });
BLOCKS[65] = B(65, 'Hay Bale',         70, 70, 70, { hard: 0.5, mat: 'grass' });
BLOCKS[66] = B(66, 'End Rod',          76, 76, 76, { solid: false, opaque: false, torch: true, light: 14, hard: 0.2, mat: 'stone' });
BLOCKS[67] = B(67, 'Dragon Egg',       77, 77, 77, { hard: 2.0, light: 6, mat: 'stone' });
BLOCKS[68] = B(68, 'Block of Netherite',75,75, 75, { hard: 4.5, mat: 'stone', tool: 'pick' });

// ---- Items (tools, materials, food, buckets, portals) ----
const I = (id, name, tile, extra) => Object.assign({ id, name, tile, item: true, solid: false, opaque: false }, extra || {});
BLOCKS[100] = I(100, 'Stick',           96);
BLOCKS[101] = I(101, 'Coal',            97);
BLOCKS[102] = I(102, 'Iron Ingot',      98);
BLOCKS[103] = I(103, 'Gold Ingot',      99);
BLOCKS[104] = I(104, 'Diamond',         100);
BLOCKS[105] = I(105, 'Apple',           105, { food: 4 });
BLOCKS[106] = I(106, 'Cooked Steak',    107, { food: 8 });
BLOCKS[107] = I(107, 'Bread',           108, { food: 5 });
BLOCKS[108] = I(108, 'Wooden Pickaxe',  117, { tool: 'pick', speed: 2.2, dmg: 3 });
BLOCKS[109] = I(109, 'Stone Pickaxe',   118, { tool: 'pick', speed: 3.6, dmg: 4 });
BLOCKS[110] = I(110, 'Iron Pickaxe',    119, { tool: 'pick', speed: 5.5, dmg: 5 });
BLOCKS[111] = I(111, 'Diamond Pickaxe', 120, { tool: 'pick', speed: 8.5, dmg: 6 });
BLOCKS[112] = I(112, 'Wooden Axe',      122, { tool: 'axe',  speed: 2.2, dmg: 4 });
BLOCKS[113] = I(113, 'Stone Axe',       123, { tool: 'axe',  speed: 3.6, dmg: 5 });
BLOCKS[114] = I(114, 'Iron Axe',        124, { tool: 'axe',  speed: 5.5, dmg: 7 });
BLOCKS[115] = I(115, 'Wooden Sword',    126, { tool: 'sword', dmg: 5 });
BLOCKS[116] = I(116, 'Stone Sword',     127, { tool: 'sword', dmg: 6 });
BLOCKS[117] = I(117, 'Iron Sword',      128, { tool: 'sword', dmg: 8 });
BLOCKS[118] = I(118, 'Diamond Sword',   129, { tool: 'sword', dmg: 11 });
BLOCKS[119] = I(119, 'Flint and Steel', 109, { igniter: true });
// New Items
BLOCKS[120] = I(120, 'Emerald',         101);
BLOCKS[121] = I(121, 'Netherite Scrap', 103);
BLOCKS[122] = I(122, 'Netherite Ingot', 102);
BLOCKS[123] = I(123, 'Netherite Pickaxe',121,{ tool: 'pick', speed: 12.0, dmg: 7 });
BLOCKS[124] = I(124, 'Netherite Axe',   125, { tool: 'axe',  speed: 9.0,  dmg: 9 });
BLOCKS[125] = I(125, 'Netherite Sword', 130, { tool: 'sword', dmg: 14 });
BLOCKS[126] = I(126, 'Golden Apple',    106, { food: 6, heal: 8 });
BLOCKS[127] = I(127, 'Bow',             112, { bow: true, dmg: 8 });
BLOCKS[128] = I(128, 'Arrow',           113);
BLOCKS[129] = I(129, 'Ender Pearl',     110, { pearl: true });
BLOCKS[130] = I(130, 'Eye of Ender',    111, { enderEye: true });
BLOCKS[131] = I(131, 'Bucket',          114, { bucket: 'empty' });
BLOCKS[132] = I(132, 'Nether Quartz',   104);
BLOCKS[133] = I(133, 'Water Bucket',    115, { bucket: 'water' });
BLOCKS[134] = I(134, 'Lava Bucket',     116, { bucket: 'lava' });

const CREATIVE_BLOCKS = [
  1, 2, 3, 4, 5, 34, 6, 35, 8, 9, 10, 11, 13, 14, 26, 25, 62,
  15, 16, 36, 17, 60, 18, 64, 41, 66, 24, 30, 43, 42, 27, 28, 29, 37, 38, 39, 40, 44,
  19, 20, 21, 22, 23, 61, 65, 45, 46, 47, 63, 68,
  48, 49, 50, 51, 52, 53, 59, 54, 55, 56, 57, 58, 67, 7, 33,
  125, 123, 127, 128, 129, 130, 119, 133, 134, 126, 106
];
const HOTBAR_DEFAULT = [1, 3, 17, 119, 57, 130, 125, 127, 126];

// ---- Crafting & Smelting Recipes ----
const RECIPES = [
  { out: 8,   count: 4, req: [[5, 1]], altReq: [[34, 1]] },
  { out: 100, count: 4, req: [[8, 2]] },
  { out: 30,  count: 1, req: [[8, 4]] },
  { out: 41,  count: 4, req: [[101, 1], [100, 1]] },
  { out: 108, count: 1, req: [[8, 3], [100, 2]] },
  { out: 112, count: 1, req: [[8, 3], [100, 2]] },
  { out: 115, count: 1, req: [[8, 2], [100, 1]] },
  { out: 109, count: 1, req: [[9, 3], [100, 2]] },
  { out: 113, count: 1, req: [[9, 3], [100, 2]] },
  { out: 116, count: 1, req: [[9, 2], [100, 1]] },
  { out: 43,  count: 1, req: [[9, 8]] },
  { out: 102, count: 1, req: [[14, 1], [101, 1]] },
  { out: 103, count: 1, req: [[26, 1], [101, 1]] },
  { out: 11,  count: 2, req: [[4, 2], [101, 1]] },
  { out: 110, count: 1, req: [[102, 3], [100, 2]] },
  { out: 114, count: 1, req: [[102, 3], [100, 2]] },
  { out: 117, count: 1, req: [[102, 2], [100, 1]] },
  { out: 111, count: 1, req: [[104, 3], [100, 2]] },
  { out: 118, count: 1, req: [[104, 2], [100, 1]] },
  { out: 119, count: 1, req: [[102, 1], [15, 1]] },
  { out: 131, count: 1, req: [[102, 3]] },
  { out: 127, count: 1, req: [[100, 3], [19, 1]] },
  { out: 128, count: 4, req: [[15, 1], [100, 1]] },
  { out: 126, count: 1, req: [[105, 1], [103, 4]] },
  { out: 121, count: 1, req: [[53, 1], [101, 1]] },
  { out: 122, count: 1, req: [[121, 2], [103, 2]] },
  { out: 123, count: 1, req: [[111, 1], [122, 1]] },
  { out: 124, count: 1, req: [[114, 1], [122, 1]] },
  { out: 125, count: 1, req: [[118, 1], [122, 1]] },
  { out: 50,  count: 4, req: [[48, 4], [101, 1]] },
  { out: 52,  count: 1, req: [[132, 4]] },
  { out: 130, count: 1, req: [[129, 1], [18, 1]] },
  { out: 57,  count: 1, req: [[55, 4], [129, 1]] },
  { out: 66,  count: 2, req: [[56, 1], [18, 1]] },
  { out: 64,  count: 2, req: [[18, 1], [11, 2]] },
  { out: 24,  count: 1, req: [[4, 4], [101, 2]] },
  { out: 42,  count: 1, req: [[19, 3], [8, 3]] },
  { out: 27,  count: 1, req: [[8, 6]] },
  { out: 23,  count: 2, req: [[4, 4]] },
  { out: 10,  count: 4, req: [[2, 2], [3, 2]] },
  { out: 107, count: 1, req: [[38, 3]] },
  { out: 45,  count: 1, req: [[104, 9]] },
  { out: 46,  count: 1, req: [[103, 9]] },
  { out: 47,  count: 1, req: [[102, 9]] },
  { out: 63,  count: 1, req: [[120, 9]] },
  { out: 68,  count: 1, req: [[122, 9]] }
];

// ---- Isometric block & sprite icons ----
const tileCache = [];
function tileCanvas(ti) {
  if (tileCache[ti]) return tileCache[ti];
  const c = document.createElement('canvas'); c.width = c.height = TILE;
  const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  x.drawImage(atlas, (ti % AN) * TILE, Math.floor(ti / AN) * TILE, TILE, TILE, 0, 0, TILE, TILE);
  tileCache[ti] = c; return c;
}
function drawFace(ctx, ti, m, shade) {
  ctx.save();
  ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tileCanvas(ti), 0, 0, 1, 1);
  if (shade > 0) { ctx.fillStyle = `rgba(0,0,0,${shade})`; ctx.fillRect(0, 0, 1, 1); }
  ctx.restore();
}
function drawBlockIcon(canvas, id) {
  const b = BLOCKS[id]; if (!b) return;
  const s = canvas.width;
  const c = canvas.getContext('2d'); c.clearRect(0, 0, s, s);
  if (b.item) {
    c.imageSmoothingEnabled = false;
    c.drawImage(tileCanvas(b.tile), s * 0.08, s * 0.08, s * 0.84, s * 0.84);
    return;
  }
  if (b.cross || b.torch) {
    c.imageSmoothingEnabled = false;
    c.drawImage(tileCanvas(b.top), s * 0.1, s * 0.08, s * 0.8, s * 0.84);
    return;
  }
  const w = s * 0.46, h = s * 0.5;
  drawFace(c, b.top, [w, h * 0.52, -w, h * 0.52, s * 0.5, 0], 0);
  drawFace(c, b.side, [w, h * 0.52, 0, h * 0.9, s * 0.04, h * 0.52], 0.18);
  drawFace(c, b.front !== undefined ? b.front : b.side, [w, -h * 0.52, 0, h * 0.9, s * 0.5, h * 1.04], 0.34);
  if (b.id === 31) { c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(0, 0, s, s); }
}
function makeIconCanvas(id, size) {
  const c = document.createElement('canvas'); c.width = c.height = size || 64;
  drawBlockIcon(c, id); return c;
}
