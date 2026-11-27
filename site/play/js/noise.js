'use strict';
// Deterministyczny szum wartościowy (value noise) + FBM.
function ihash(x, y, z, seed) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1442695041) ^ Math.imul(seed | 0, 1013904223);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function smooth(t) { return t * t * (3 - 2 * t); }
class Noise {
  constructor(seed) { this.seed = (seed | 0) || 1337; }
  h2(x, y) { return ihash(x, y, 0, this.seed); }
  h3(x, y, z) { return ihash(x, y, z, this.seed); }
  v2(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = smooth(xf), v = smooth(yf);
    const a = this.h2(xi, yi), b = this.h2(xi + 1, yi);
    const c = this.h2(xi, yi + 1), d = this.h2(xi + 1, yi + 1);
    const ab = a + (b - a) * u, cd = c + (d - c) * u;
    return ab + (cd - ab) * v;
  }
  v3(x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const xf = x - xi, yf = y - yi, zf = z - zi;
    const u = smooth(xf), v = smooth(yf), w = smooth(zf);
    const c000 = this.h3(xi, yi, zi), c100 = this.h3(xi + 1, yi, zi);
    const c010 = this.h3(xi, yi + 1, zi), c110 = this.h3(xi + 1, yi + 1, zi);
    const c001 = this.h3(xi, yi, zi + 1), c101 = this.h3(xi + 1, yi, zi + 1);
    const c011 = this.h3(xi, yi + 1, zi + 1), c111 = this.h3(xi + 1, yi + 1, zi + 1);
    const x00 = c000 + (c100 - c000) * u, x10 = c010 + (c110 - c010) * u;
    const x01 = c001 + (c101 - c001) * u, x11 = c011 + (c111 - c011) * u;
    const y0 = x00 + (x10 - x00) * v, y1 = x01 + (x11 - x01) * v;
    return y0 + (y1 - y0) * w;
  }
  fbm2(x, y, oct, lac, gain) {
    oct = oct || 4; lac = lac || 2; gain = gain === undefined ? 0.5 : gain;
    let s = 0, a = 1, f = 1, n = 0;
    for (let i = 0; i < oct; i++) { s += a * this.v2(x * f, y * f); n += a; a *= gain; f *= lac; }
    return s / n;
  }
  fbm3(x, y, z, oct, lac, gain) {
    oct = oct || 3; lac = lac || 2; gain = gain === undefined ? 0.5 : gain;
    let s = 0, a = 1, f = 1, n = 0;
    for (let i = 0; i < oct; i++) { s += a * this.v3(x * f, y * f, z * f); n += a; a *= gain; f *= lac; }
    return s / n;
  }
}
