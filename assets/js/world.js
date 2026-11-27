'use strict';
const CX = 16, CZ = 16, WH = 64, SEA = 25, CLOUD_Y = 52;
const idxOf = (x, y, z) => ((x * CZ + z) * WH + y);

class World {
  constructor(seed, dim) {
    this.seed = seed | 0;
    this.dim = dim || 'overworld';
    const dOff = this.dim === 'nether' ? 7717 : (this.dim === 'end' ? 19937 : 0);
    this.n = new Noise(this.seed + dOff);
    this.chunks = new Map();
    this.edits = new Map();
    this.dirty = new Set();
    this.editCount = 0;
    this.spawn = null;
  }
  key(cx, cz) { return cx + ',' + cz; }
  getChunk(cx, cz, create) {
    const k = this.key(cx, cz);
    let c = this.chunks.get(k);
    if (!c && create !== false) {
      c = this.generate(cx, cz);
      this.chunks.set(k, c);
      this.dirty.add(k);
    }
    return c;
  }
  heightAt(wx, wz) {
    if (this.dim === 'nether') {
      const h = 16 + this.n.fbm2(wx * 0.025, wz * 0.025, 3) * 18;
      return Math.max(8, Math.min(36, Math.floor(h)));
    }
    if (this.dim === 'end') {
      const d = Math.hypot(wx, wz);
      if (d < 34) {
        const edge = 1 - Math.pow(d / 34, 2.2);
        return Math.floor(24 + edge * 5 + this.n.fbm2(wx * 0.04, wz * 0.04, 2) * 3);
      }
      return 0;
    }
    const cont = this.n.fbm2(wx * 0.0045, wz * 0.0045, 4);
    const hills = this.n.fbm2(wx * 0.019 + 31.7, wz * 0.019 - 17.3, 3);
    const ridge = 1 - Math.abs(this.n.fbm2(wx * 0.0075 - 9.1, wz * 0.0075 + 4.7, 3) * 2 - 1);
    const h = 18 + cont * 16 + hills * 6 + Math.pow(ridge, 3) * 14;
    return Math.max(5, Math.min(45, Math.floor(h)));
  }
  biome(wx, wz) {
    if (this.dim !== 'overworld') return 0;
    const t = this.n.fbm2(wx * 0.0032 + 77.1, wz * 0.0032 - 33.7, 2);
    const hum = this.n.fbm2(wx * 0.0035 - 51.4, wz * 0.0035 + 19.8, 2);
    if (t > 0.63) return 1; // desert
    if (t < 0.34) return 2; // snowy taiga
    if (hum > 0.54) return 3; // birch forest
    return 0; // plains
  }
  generate(cx, cz) {
    const data = new Uint8Array(CX * CZ * WH);
    const light = new Uint8Array(CX * CZ * WH);
    const heights = new Int16Array(CX * CZ);
    if (this.dim === 'nether') this.genNether(cx, cz, data, heights);
    else if (this.dim === 'end') this.genEnd(cx, cz, data, heights);
    else this.genOverworld(cx, cz, data, heights);

    const c = { cx, cz, data, light, heights, mesh: null, trans: null, dirty: true, lightDirty: true, empty: false };
    const em = this.edits.get(this.key(cx, cz));
    if (em) em.forEach((id, li) => { data[li] = id; });
    this.computeLight(c);
    return c;
  }

  genOverworld(cx, cz, data, heights) {
    const n = this.n, sd = this.seed;
    for (let x = 0; x < CX; x++) {
      for (let z = 0; z < CZ; z++) {
        const wx = cx * CX + x, wz = cz * CZ + z;
        const h = this.heightAt(wx, wz);
        const bi = this.biome(wx, wz);
        heights[x * CZ + z] = h;
        const beach = h <= SEA + 2;
        let top = 1;
        if (beach || bi === 1) top = 4;
        else if (bi === 2) top = 16;
        for (let y = 0; y < h; y++) {
          let id = 3;
          if (y === 0) id = 12;
          else if (y >= h - 4) {
            if (bi === 1) id = y >= h - 1 ? 4 : (y >= h - 3 ? 4 : 23);
            else if (beach) id = 4;
            else id = y === h - 1 ? top : 2;
          } else {
            const r = ihash(wx, y, wz, sd + 7);
            if (r < 0.0014 && y < 14) id = 25;
            else if (r < 0.0022 && y < 18) id = 62;
            else if (r < 0.0042 && y < 20) id = 26;
            else if (r < 0.013 && y < 36) id = 14;
            else if (r < 0.038 && y < 44) id = 13;
            else if (r < 0.044 && y < 22) id = 28;
          }
          data[idxOf(x, y, z)] = id;
        }
        if (h <= SEA) {
          for (let y = h; y <= SEA; y++) data[idxOf(x, y, z)] = (bi === 2 && y === SEA) ? 36 : 7;
        }
        for (let y = 2; y < h - 2; y++) {
          if (n.v3(wx * 0.065, y * 0.105, wz * 0.065) > 0.705) data[idxOf(x, y, z)] = y <= 5 ? 33 : 0;
        }
        if (h > SEA + 1 && h + 2 < WH && data[idxOf(x, h, z)] === 0) {
          const ground = data[idxOf(x, h - 1, z)];
          const vr = ihash(wx, 55, wz, sd + 19);
          if (ground === 1) {
            if (vr < 0.085) data[idxOf(x, h, z)] = 38;
            else if (vr < 0.097) data[idxOf(x, h, z)] = 39;
            else if (vr < 0.109) data[idxOf(x, h, z)] = 40;
          } else if (ground === 4 && bi === 1 && !beach && vr < 0.009) {
            const ch = 2 + Math.floor(ihash(wx, 66, wz, sd + 3) * 2);
            for (let cy = 0; cy < ch && h + cy < WH; cy++) data[idxOf(x, h + cy, z)] = 37;
          }
        }
      }
    }
    for (let x = 2; x < CX - 2; x++) {
      for (let z = 2; z < CZ - 2; z++) {
        const wx = cx * CX + x, wz = cz * CZ + z;
        const h = heights[x * CZ + z];
        if (h <= SEA + 2 || h + 8 >= WH) continue;
        const bi = this.biome(wx, wz);
        if (bi === 1) continue;
        const g = data[idxOf(x, h - 1, z)];
        if (g !== 1 && g !== 16) continue;
        const chance = bi === 3 ? 0.032 : (bi === 2 ? 0.022 : 0.011);
        if (ihash(wx, 77, wz, sd + 91) > chance) continue;
        if (bi === 2) {
          const th = 5 + Math.floor(ihash(wx, 78, wz, sd + 5) * 3);
          for (let y = 0; y < th; y++) data[idxOf(x, h + y, z)] = 5;
          for (let dy = -2; dy <= 2; dy++) {
            const r = dy >= 1 ? 1 : (dy >= -1 ? 2 : 1);
            const yy = h + th + dy - 1;
            for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
              if (Math.abs(dx) === r && Math.abs(dz) === r && dy >= 0) continue;
              if (yy > 1 && yy < WH && data[idxOf(x + dx, yy, z + dz)] === 0) data[idxOf(x + dx, yy, z + dz)] = 35;
            }
          }
          if (h + th + 2 < WH) data[idxOf(x, h + th + 2, z)] = 35;
        } else {
          const birch = bi === 3 && ihash(wx, 81, wz, sd + 17) < 0.72;
          const logId = birch ? 34 : 5;
          const th = 4 + Math.floor(ihash(wx, 78, wz, sd + 5) * 3);
          for (let y = 0; y < th; y++) data[idxOf(x, h + y, z)] = logId;
          for (let dy = -2; dy <= 1; dy++) {
            const r = dy < 0 ? 2 : 1;
            const yy = h + th + dy;
            for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
              if (Math.abs(dx) === r && Math.abs(dz) === r && (dy === 1 || ihash(wx + dx, yy, wz + dz, sd) > 0.55)) continue;
              if (yy > 1 && yy < WH && data[idxOf(x + dx, yy, z + dz)] === 0) data[idxOf(x + dx, yy, z + dz)] = 6;
            }
          }
        }
      }
    }
    for (let x = 0; x < CX; x++) for (let z = 0; z < CZ; z++) {
      const wx = cx * CX + x, wz = cz * CZ + z;
      if (n.v2(wx * 0.055 + 400, wz * 0.055 - 200) > 0.57) {
        data[idxOf(x, CLOUD_Y, z)] = 31;
        if (n.v2(wx * 0.09 + 8, wz * 0.09 + 8) > 0.5) data[idxOf(x, CLOUD_Y + 1, z)] = 31;
      }
    }
  }

  genNether(cx, cz, data, heights) {
    const n = this.n, sd = this.seed + 7717;
    const LAVA_SEA = 14;
    for (let x = 0; x < CX; x++) {
      for (let z = 0; z < CZ; z++) {
        const wx = cx * CX + x, wz = cz * CZ + z;
        const floorH = Math.floor(10 + n.fbm2(wx * 0.025, wz * 0.025, 3) * 18);
        const ceilH = Math.floor(47 + n.fbm2(wx * 0.03 + 12, wz * 0.03 - 9, 2) * 10);
        const soul = n.fbm2(wx * 0.02 + 90, wz * 0.02 - 40, 2) > 0.64;
        heights[x * CZ + z] = Math.max(LAVA_SEA + 1, floorH);
        for (let y = 0; y < WH; y++) {
          if (y === 0 || y === WH - 1) { data[idxOf(x, y, z)] = 12; continue; }
          if (y < floorH || y >= ceilH) {
            let id = 48; // Netherrack
            if (y === floorH - 1) {
              if (soul) id = 49;
              else if (y <= LAVA_SEA + 2 && ihash(wx, y, wz, sd + 11) < 0.35) id = 59; // Magma
            }
            const r = ihash(wx, y, wz, sd + 33);
            if (r < 0.0022 && y < 14) id = 53; // Ancient Debris
            else if (r < 0.024) id = 51; // Nether Quartz Ore
            data[idxOf(x, y, z)] = id;
          } else if (y <= LAVA_SEA) {
            data[idxOf(x, y, z)] = 33; // Lava ocean
          }
        }
        // Hanging glowstone clusters
        if (n.v2(wx * 0.14 - 30, wz * 0.14 + 50) > 0.72 && ceilH > 40) {
          const drop = 2 + Math.floor(ihash(wx, 50, wz, sd) * 3);
          for (let dy = 1; dy <= drop; dy++) data[idxOf(x, ceilH - dy, z)] = 18;
        }
        // Nether brick fortress pillars
        if (Math.abs(wx % 48) < 4 && Math.abs(wz % 48) < 4 && floorH > LAVA_SEA) {
          for (let y = floorH; y < Math.min(ceilH, floorH + 9); y++) {
            if (Math.abs(wx % 48) === 0 || Math.abs(wz % 48) === 0 || y === floorH + 8) {
              data[idxOf(x, y, z)] = 50;
            }
          }
        }
      }
    }
  }

  genEnd(cx, cz, data, heights) {
    const n = this.n;
    const pillars = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      pillars.push([Math.round(Math.cos(a) * 20), Math.round(Math.sin(a) * 20), 36 + (i % 3) * 4]);
    }
    for (let x = 0; x < CX; x++) {
      for (let z = 0; z < CZ; z++) {
        const wx = cx * CX + x, wz = cz * CZ + z;
        const d = Math.hypot(wx, wz);
        let topY = 0, botY = 64;
        if (d < 34) {
          const edge = 1 - Math.pow(d / 34, 2.2);
          topY = Math.floor(24 + edge * 5 + n.fbm2(wx * 0.04, wz * 0.04, 2) * 3);
          botY = Math.floor(21 - edge * 8);
        } else if (d > 48 && n.fbm2(wx * 0.035, wz * 0.035, 3) > 0.64) {
          topY = Math.floor(25 + n.v2(wx * 0.06, wz * 0.06) * 5);
          botY = 20;
        }
        heights[x * CZ + z] = topY || 28;
        if (topY > 0) {
          for (let y = botY; y < topY; y++) data[idxOf(x, y, z)] = 55;
        }
        // Obsidian pillars + glowing beacons
        for (const p of pillars) {
          if (Math.abs(wx - p[0]) <= 1 && Math.abs(wz - p[1]) <= 1 && topY > 0) {
            for (let y = topY; y < p[2]; y++) data[idxOf(x, y, z)] = 17;
            if (wx === p[0] && wz === p[1]) {
              data[idxOf(x, p[2], z)] = 64; // Sea Lantern crystal
              data[idxOf(x, p[2] + 1, z)] = 66; // End Rod
            }
          }
        }
        // Central End Fountain + Purpur shrine rim
        if (d <= 3.5) {
          data[idxOf(x, 28, z)] = 12;
          if (d >= 2.5) data[idxOf(x, 29, z)] = 56;
          if (d < 1.6) data[idxOf(x, 29, z)] = 58; // Return End Portal
          if (wx === 0 && wz === 0) {
            for (let y = 29; y <= 32; y++) data[idxOf(x, y, z)] = 12;
            data[idxOf(x, 33, z)] = 67; // Dragon Egg
          }
        }
      }
    }
  }

  lightPortal(x, y, z) {
    // Try lighting a Nether Portal above or adjacent to Obsidian (17)
    const tryDir = (ax, az) => {
      for (let oy = 0; oy <= 1; oy++) {
        const py = y + oy;
        if (this.getBlock(x, py, z) !== 0) continue;
        // find interior bounds along axis (ax, az)
        let minS = 0, maxS = 0;
        for (let s = -1; s >= -4; s--) {
          if (this.getBlock(x + ax * s, py, z + az * s) === 0) minS = s;
          else break;
        }
        for (let s = 1; s <= 4; s++) {
          if (this.getBlock(x + ax * s, py, z + az * s) === 0) maxS = s;
          else break;
        }
        const w = maxS - minS + 1;
        if (w < 2 || w > 5) continue;
        let minY = py, maxY = py;
        for (let dy = -1; dy >= -4; dy--) {
          if (this.getBlock(x, py + dy, z) === 0) minY = py + dy;
          else break;
        }
        for (let dy = 1; dy <= 4; dy++) {
          if (this.getBlock(x, py + dy, z) === 0) maxY = py + dy;
          else break;
        }
        const h = maxY - minY + 1;
        if (h < 3 || h > 5) continue;
        // Verify obsidian frame around [minS..maxS] x [minY..maxY]
        let ok = true;
        for (let s = minS; s <= maxS && ok; s++) {
          if (this.getBlock(x + ax * s, minY - 1, z + az * s) !== 17) ok = false;
          if (this.getBlock(x + ax * s, maxY + 1, z + az * s) !== 17) ok = false;
        }
        for (let yy = minY; yy <= maxY && ok; yy++) {
          if (this.getBlock(x + ax * (minS - 1), yy, z + az * (minS - 1)) !== 17) ok = false;
          if (this.getBlock(x + ax * (maxS + 1), yy, z + az * (maxS + 1)) !== 17) ok = false;
        }
        if (!ok) continue;
        for (let s = minS; s <= maxS; s++) for (let yy = minY; yy <= maxY; yy++) {
          this.setBlock(x + ax * s, yy, z + az * s, 54);
        }
        return true;
      }
      return false;
    };
    return tryDir(1, 0) || tryDir(0, 1);
  }

  computeLight(c) {
    const data = c.data, light = c.light;
    light.fill(0);
    const q = [];
    const defaultSky = this.dim === 'overworld' ? 15 : (this.dim === 'end' ? 11 : 4);
    for (let x = 0; x < CX; x++) {
      for (let z = 0; z < CZ; z++) {
        let sky = defaultSky;
        const base = (x * CZ + z) * WH;
        for (let y = WH - 1; y >= 0; y--) {
          const id = data[base + y];
          const b = id ? BLOCKS[id] : null;
          if (b && b.light) {
            light[base + y] |= b.light;
            q.push(x, y, z, b.light);
          }
          if (b && b.opaque && !b.cloud) {
            sky = 0;
          } else {
            if (id === 7 || id === 36) sky = Math.max(0, sky - 2);
            else if (id === 6 || id === 35) sky = Math.max(0, sky - 1);
            if (sky > 0) light[base + y] |= (sky << 4);
          }
        }
      }
    }
    for (let pass = 0; pass < 3; pass++) {
      for (let x = 0; x < CX; x++) for (let z = 0; z < CZ; z++) {
        const base = (x * CZ + z) * WH;
        for (let y = 1; y < WH - 1; y++) {
          const id = data[base + y];
          if (id && BLOCKS[id] && BLOCKS[id].opaque) continue;
          let s = light[base + y] >> 4;
          const tryNb = (nx, ny, nz) => {
            if (nx < 0 || nx >= CX || nz < 0 || nz >= CZ) return;
            const ns = (light[idxOf(nx, ny, nz)] >> 4) - 2;
            if (ns > s) s = ns;
          };
          tryNb(x + 1, y, z); tryNb(x - 1, y, z);
          tryNb(x, y, z + 1); tryNb(x, y, z - 1);
          tryNb(x, y + 1, z); tryNb(x, y - 1, z);
          light[base + y] = (s << 4) | (light[base + y] & 15);
        }
      }
    }
    let head = 0;
    const dirs = [1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1];
    while (head < q.length) {
      const x = q[head++], y = q[head++], z = q[head++], lv = q[head++];
      if (lv <= 1) continue;
      const nlv = lv - 1;
      for (let d = 0; d < 18; d += 3) {
        const nx = x + dirs[d], ny = y + dirs[d + 1], nz = z + dirs[d + 2];
        if (nx < 0 || nx >= CX || ny < 0 || ny >= WH || nz < 0 || nz >= CZ) continue;
        const ni = idxOf(nx, ny, nz);
        const nb = data[ni];
        if (nb && BLOCKS[nb] && BLOCKS[nb].opaque) continue;
        const cur = light[ni] & 15;
        if (nlv > cur) {
          light[ni] = (light[ni] & 0xf0) | nlv;
          q.push(nx, ny, nz, nlv);
        }
      }
    }
    c.lightDirty = false;
  }
  getLight(x, y, z) {
    if (y >= WH) return { sky: 15, block: 0 };
    if (y < 0) return { sky: 0, block: 0 };
    const c = this.getChunk(x >> 4, z >> 4, false);
    if (!c) return { sky: 15, block: 0 };
    if (c.lightDirty) this.computeLight(c);
    const v = c.light[idxOf(x & 15, y, z & 15)];
    return { sky: v >> 4, block: v & 15 };
  }
  getBlock(x, y, z) {
    if (y < 0) return 12;
    if (y >= WH) return 0;
    const cx = x >> 4, cz = z >> 4;
    const c = this.getChunk(cx, cz, true);
    return c.data[idxOf(x & 15, y, z & 15)];
  }
  setBlock(x, y, z, id, record) {
    if (y < 0 || y >= WH) return false;
    const cx = x >> 4, cz = z >> 4;
    const c = this.getChunk(cx, cz, true);
    const lx = x & 15, lz = z & 15, li = idxOf(lx, y, lz);
    if (c.data[li] === id) return false;
    c.data[li] = id;
    c.lightDirty = true;
    const k = this.key(cx, cz);
    if (record !== false) {
      let m = this.edits.get(k);
      if (!m) { m = new Map(); this.edits.set(k, m); }
      m.set(li, id); this.editCount++;
      if (this.editCount > 40000) this.trimEdits();
    }
    const mark = (nx, nz) => {
      const nk = this.key(nx, nz);
      this.dirty.add(nk);
      const nc = this.chunks.get(nk);
      if (nc) { nc.dirty = true; nc.lightDirty = true; }
    };
    mark(cx, cz);
    if (lx === 0) mark(cx - 1, cz);
    if (lx === 15) mark(cx + 1, cz);
    if (lz === 0) mark(cx, cz - 1);
    if (lz === 15) mark(cx, cz + 1);
    return true;
  }
  explode(wx, wy, wz, radius, onBlock) {
    const r = radius || 3.2;
    const ir = Math.ceil(r);
    for (let dx = -ir; dx <= ir; dx++) for (let dy = -ir; dy <= ir; dy++) for (let dz = -ir; dz <= ir; dz++) {
      if (dx * dx + dy * dy + dz * dz > r * r) continue;
      const x = wx + dx, y = wy + dy, z = wz + dz;
      if (y <= 0 || y >= WH) continue;
      const id = this.getBlock(x, y, z);
      if (!id || id === 12 || id === 17) continue;
      if (onBlock) onBlock(x, y, z, id);
      this.setBlock(x, y, z, 0);
    }
  }
  trimEdits() {
    let n = 0;
    for (const [k, m] of this.edits) {
      if (n > 30000) { this.edits.delete(k); continue; }
      n += m.size;
    }
    this.editCount = Math.min(this.editCount, 40000);
  }
  surfaceY(x, z) {
    const c = this.getChunk(x >> 4, z >> 4, true);
    const h = c.heights[(x & 15) * CZ + (z & 15)];
    for (let y = Math.min(h + 5, WH - 2); y > 0; y--) {
      const id = this.getBlock(x, y, z);
      const b = BLOCKS[id];
      if (b && b.solid && !b.cloud) return y + 1;
    }
    return h + 1;
  }
  findSpawn() {
    if (this.dim === 'end') return { x: 8.5, y: this.surfaceY(8, 8) + 0.1, z: 8.5 };
    if (this.dim === 'nether') {
      for (let r = 0; r < 6; r++) for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
        const x = dx * 4 + 4, z = dz * 4 + 4;
        const y = this.surfaceY(x, z);
        if (y > 15 && y < 44 && this.getBlock(x, y - 1, z) !== 33 && this.getBlock(x, y, z) === 0 && this.getBlock(x, y + 1, z) === 0) {
          return { x: x + 0.5, y: y + 0.05, z: z + 0.5 };
        }
      }
      return { x: 4.5, y: 24, z: 4.5 };
    }
    for (let r = 0; r < 6; r++) {
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const x = dx * 8 + 8, z = dz * 8 + 8;
        const h = this.heightAt(x, z);
        if (h > SEA + 2 && h < 42) {
          const y = this.surfaceY(x, z);
          if (y > SEA + 1) return { x: x + 0.5, y: y + 0.05, z: z + 0.5 };
        }
      }
    }
    return { x: 8.5, y: this.surfaceY(8, 8) + 0.1, z: 8.5 };
  }
  serializeEdits() {
    const out = [];
    for (const [k, m] of this.edits) {
      const p = k.split(',');
      const cx = +p[0], cz = +p[1];
      m.forEach((id, li) => {
        const x = Math.floor(li / (CZ * WH)), rest = li % (CZ * WH);
        const z = Math.floor(rest / WH), y = rest % WH;
        out.push([cx * CX + x, y, cz * CZ + z, id]);
      });
    }
    return out;
  }
  loadEdits(arr) {
    if (!arr) return;
    for (const e of arr) {
      const x = e[0], y = e[1], z = e[2], id = e[3];
      const cx = x >> 4, cz = z >> 4, k = this.key(cx, cz);
      let m = this.edits.get(k);
      if (!m) { m = new Map(); this.edits.set(k, m); }
      m.set(idxOf(x & 15, y, z & 15), id);
    }
    this.editCount = arr.length;
  }
}
