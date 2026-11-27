'use strict';

const MOB_SPECS = {
  pig:      { name: 'Pig',          hp: 8,   spd: 1.9,  hostile: false, h: 0.9,  r: 0.4,  body: [0.95, 0.58, 0.62], head: [0.97, 0.65, 0.68], leg: [0.85, 0.48, 0.52], drop: 106 },
  cow:      { name: 'Cow',          hp: 10,  spd: 1.7,  hostile: false, h: 1.35, r: 0.45, body: [0.36, 0.24, 0.16], head: [0.30, 0.20, 0.14], leg: [0.25, 0.17, 0.12], drop: 106 },
  sheep:    { name: 'Sheep',        hp: 8,   spd: 1.8,  hostile: false, h: 1.2,  r: 0.42, body: [0.92, 0.92, 0.90], head: [0.84, 0.72, 0.62], leg: [0.70, 0.58, 0.50], drop: 19  },
  chicken:  { name: 'Chicken',      hp: 4,   spd: 2.1,  hostile: false, h: 0.7,  r: 0.3,  body: [0.96, 0.96, 0.96], head: [0.98, 0.98, 0.98], leg: [0.92, 0.68, 0.18], drop: 106 },
  zombie:   { name: 'Zombie',       hp: 18,  spd: 2.5,  hostile: true,  h: 1.85, r: 0.35, body: [0.20, 0.52, 0.62], head: [0.34, 0.62, 0.28], leg: [0.22, 0.24, 0.56], drop: 105 },
  skeleton: { name: 'Skeleton',     hp: 16,  spd: 2.3,  hostile: true,  h: 1.85, r: 0.35, body: [0.82, 0.82, 0.80], head: [0.88, 0.88, 0.86], leg: [0.74, 0.74, 0.72], drop: 128 },
  creeper:  { name: 'Creeper',      hp: 16,  spd: 2.35, hostile: true,  h: 1.7,  r: 0.35, body: [0.24, 0.68, 0.24], head: [0.28, 0.74, 0.28], leg: [0.18, 0.56, 0.18], drop: 24  },
  piglin:   { name: 'Piglin',       hp: 20,  spd: 2.6,  hostile: true,  h: 1.85, r: 0.35, body: [0.68, 0.28, 0.24], head: [0.92, 0.62, 0.56], leg: [0.36, 0.24, 0.20], drop: 103 },
  blaze:    { name: 'Blaze',        hp: 20,  spd: 2.2,  hostile: true,  h: 1.7,  r: 0.4,  body: [0.94, 0.62, 0.12], head: [0.98, 0.82, 0.22], leg: [0.96, 0.48, 0.10], drop: 18, fly: true },
  enderman: { name: 'Enderman',     hp: 30,  spd: 2.8,  hostile: true,  h: 2.7,  r: 0.38, body: [0.09, 0.08, 0.11], head: [0.08, 0.07, 0.10], leg: [0.07, 0.06, 0.09], drop: 129 },
  dragon:   { name: 'Ender Dragon', hp: 120, spd: 8.5,  hostile: true,  h: 3.0,  r: 2.4,  body: [0.12, 0.10, 0.14], head: [0.14, 0.12, 0.16], leg: [0.20, 0.14, 0.24], drop: 67, fly: true, boss: true }
};

const Mobs = {
  list: [],
  tnts: [],
  parts: [],
  proj: [],
  spawnTimer: 2,
  dragonSpawned: false,

  clear() {
    this.list.length = 0;
    this.tnts.length = 0;
    this.parts.length = 0;
    this.proj.length = 0;
    this.spawnTimer = 2;
    this.dragonSpawned = false;
  },

  spawnParticles(x, y, z, color, count, speed) {
    const n = Math.min(count || 10, 28);
    const spd = speed || 3.4;
    for (let i = 0; i < n; i++) {
      if (this.parts.length > 180) this.parts.shift();
      this.parts.push({
        x: x + (Math.random() - 0.5) * 0.55,
        y: y + (Math.random() - 0.5) * 0.55,
        z: z + (Math.random() - 0.5) * 0.55,
        vx: (Math.random() - 0.5) * spd * 1.4,
        vy: Math.random() * spd * 1.1 + 1.2,
        vz: (Math.random() - 0.5) * spd * 1.4,
        life: 0.45 + Math.random() * 0.45,
        size: 0.08 + Math.random() * 0.09,
        col: color
      });
    }
  },

  blockColor(id) {
    const map = {
      1: [0.38, 0.64, 0.22], 2: [0.52, 0.37, 0.26], 3: [0.50, 0.50, 0.50],
      4: [0.85, 0.80, 0.62], 5: [0.43, 0.32, 0.20], 6: [0.22, 0.44, 0.16],
      8: [0.63, 0.48, 0.30], 9: [0.44, 0.44, 0.44], 10: [0.68, 0.32, 0.26],
      11: [0.80, 0.92, 0.96], 16: [0.94, 0.97, 1.0], 17: [0.18, 0.12, 0.28],
      18: [0.94, 0.78, 0.34], 24: [0.76, 0.22, 0.20], 25: [0.35, 0.88, 0.85],
      34: [0.88, 0.86, 0.82], 35: [0.16, 0.32, 0.18], 36: [0.55, 0.78, 0.98],
      37: [0.22, 0.52, 0.18], 48: [0.46, 0.20, 0.18], 49: [0.34, 0.26, 0.21],
      50: [0.26, 0.12, 0.16], 53: [0.38, 0.28, 0.25], 55: [0.86, 0.88, 0.64],
      56: [0.66, 0.48, 0.66], 59: [0.82, 0.34, 0.14], 61: [0.45, 0.78, 0.38],
      62: [0.24, 0.84, 0.42], 64: [0.68, 0.90, 0.88]
    };
    return map[id] || [0.62, 0.62, 0.62];
  },

  shoot(kind, ox, oy, oz, dx, dy, dz, speed, fromMob) {
    this.proj.push({
      kind, x: ox, y: oy, z: oz,
      vx: dx * speed, vy: dy * speed + (kind === 'arrow' ? 1.8 : 2.2), vz: dz * speed,
      life: 4.0, fromMob: !!fromMob
    });
  },

  igniteTNT(x, y, z, world, fuse) {
    if (world.getBlock(x, y, z) === 24) world.setBlock(x, y, z, 0);
    SFX.fuse();
    this.tnts.push({
      x: x + 0.5, y: y + 0.05, z: z + 0.5,
      vx: (Math.random() - 0.5) * 1.6, vy: 3.6, vz: (Math.random() - 0.5) * 1.6,
      fuse: fuse !== undefined ? fuse : 2.2
    });
  },

  spawnOne(kind, x, y, z) {
    const sp = MOB_SPECS[kind];
    if (!sp) return null;
    const m = {
      kind, x, y, z, vx: 0, vy: 0, vz: 0,
      yaw: Math.random() * Math.PI * 2,
      hp: sp.hp, maxHp: sp.hp,
      hurtT: 0, atkCd: 0, walkPhase: Math.random() * 6,
      aiT: 0.5 + Math.random() * 2, moveDir: Math.random() * Math.PI * 2, moving: false,
      fuse: -1, soundT: 4 + Math.random() * 10, orbitA: 0
    };
    this.list.push(m);
    return m;
  },

  getBoss() {
    for (const m of this.list) if (m.kind === 'dragon') return m;
    return null;
  },

  solidAt(world, x, y, z) {
    const b = BLOCKS[world.getBlock(Math.floor(x), Math.floor(y), Math.floor(z))];
    return !!(b && b.solid);
  },

  collides(world, x, y, z, r, h) {
    const x0 = Math.floor(x - r), x1 = Math.floor(x + r);
    const y0 = Math.floor(y + 0.01), y1 = Math.floor(y + h - 0.05);
    const z0 = Math.floor(z - r), z1 = Math.floor(z + r);
    for (let ix = x0; ix <= x1; ix++) for (let iy = y0; iy <= y1; iy++) for (let iz = z0; iz <= z1; iz++) {
      const b = BLOCKS[world.getBlock(ix, iy, iz)];
      if (b && b.solid) return true;
    }
    return false;
  },

  hitMob(m, dmg, kx, kz, player) {
    m.hp -= dmg;
    m.hurtT = 0.28;
    if (m.kind !== 'dragon') {
      m.vx = kx * 6.2;
      m.vz = kz * 6.2;
      m.vy = 4.2;
    }
    SFX.hit();
    this.spawnParticles(m.x, m.y + 0.7, m.z, [0.95, 0.25, 0.25], 8, 3.0);
    if (!MOB_SPECS[m.kind].hostile) {
      m.moveDir = Math.atan2(kx, -kz);
      m.moving = true;
      m.aiT = 3.2;
    }
    if (m.hp <= 0) {
      const sp = MOB_SPECS[m.kind];
      this.spawnParticles(m.x, m.y + 0.9, m.z, m.kind === 'dragon' ? [0.85, 0.42, 1.0] : [0.92, 0.92, 0.92], m.kind === 'dragon' ? 28 : 14, 4.4);
      if (m.kind === 'dragon') {
        SFX.dragon();
        UI.toast('ENDER DRAGON DEFEATED!');
      }
      if (player && player.mode === 'survival' && sp.drop) {
        player.addBlock(sp.drop, 1);
        UI.toast('+1 ' + BLOCKS[sp.drop].name);
        UI.refreshHotbar();
      }
      return true;
    }
    return false;
  },

  raycast(ox, oy, oz, dx, dy, dz, maxD) {
    let best = null, bestD = maxD;
    for (const m of this.list) {
      const sp = MOB_SPECS[m.kind];
      const cx = m.x, cy = m.y + sp.h * 0.5, cz = m.z;
      const vx = cx - ox, vy = cy - oy, vz = cz - oz;
      const proj = vx * dx + vy * dy + vz * dz;
      if (proj < 0 || proj > bestD) continue;
      const px = ox + dx * proj - cx;
      const py = oy + dy * proj - cy;
      const pz = oz + dz * proj - cz;
      const rad = sp.r + 0.25;
      if (px * px + pz * pz <= rad * rad && Math.abs(py) <= sp.h * 0.58) {
        bestD = proj;
        best = m;
      }
    }
    return best ? { mob: best, dist: bestD } : null;
  },

  update(dt, world, player, worldTime) {
    // 1. 3D Particles
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const pt = this.parts[i];
      pt.life -= dt;
      if (pt.life <= 0) { this.parts.splice(i, 1); continue; }
      pt.vy -= 18 * dt;
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt;
      if (this.solidAt(world, pt.x, pt.y, pt.z)) {
        pt.y -= pt.vy * dt;
        pt.vy = -pt.vy * 0.35; pt.vx *= 0.6; pt.vz *= 0.6;
      }
    }

    // 2. Projectiles (Arrows & Ender Pearls)
    for (let i = this.proj.length - 1; i >= 0; i--) {
      const pr = this.proj[i];
      pr.life -= dt;
      if (pr.life <= 0) { this.proj.splice(i, 1); continue; }
      pr.vy -= 14 * dt;
      pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.z += pr.vz * dt;

      if (pr.kind === 'arrow') {
        if (pr.fromMob) {
          if (player.mode === 'survival' && Math.hypot(pr.x - player.x, pr.y - (player.y + 0.9), pr.z - player.z) < 0.65) {
            player.hurt(3, 'Was shot by Skeleton.');
            this.proj.splice(i, 1); continue;
          }
        } else {
          let hit = false;
          for (let j = this.list.length - 1; j >= 0; j--) {
            const m = this.list[j], sp = MOB_SPECS[m.kind];
            if (Math.hypot(pr.x - m.x, pr.z - m.z) < sp.r + 0.35 && pr.y >= m.y && pr.y <= m.y + sp.h + 0.4) {
              const spd = Math.hypot(pr.vx, pr.vz) || 1;
              if (this.hitMob(m, 8, pr.vx / spd, pr.vz / spd, player)) this.list.splice(j, 1);
              hit = true; break;
            }
          }
          if (hit) { this.proj.splice(i, 1); continue; }
        }
      }

      if (this.solidAt(world, pr.x, pr.y, pr.z)) {
        if (pr.kind === 'pearl' && !pr.fromMob) {
          player.x = pr.x - pr.vx * dt * 1.2;
          player.y = pr.y + 0.2;
          player.z = pr.z - pr.vz * dt * 1.2;
          player.fall = 0;
          SFX.portal();
          this.spawnParticles(player.x, player.y + 0.9, player.z, [0.55, 0.22, 0.95], 16, 4.0);
        }
        this.proj.splice(i, 1);
      }
    }

    // 3. Active TNT
    for (let i = this.tnts.length - 1; i >= 0; i--) {
      const t = this.tnts[i];
      t.fuse -= dt; t.vy -= 22 * dt;
      t.x += t.vx * dt; if (this.collides(world, t.x, t.y, t.z, 0.38, 0.85)) { t.x -= t.vx * dt; t.vx = 0; }
      t.z += t.vz * dt; if (this.collides(world, t.x, t.y, t.z, 0.38, 0.85)) { t.z -= t.vz * dt; t.vz = 0; }
      t.y += t.vy * dt; if (this.collides(world, t.x, t.y, t.z, 0.38, 0.85)) { t.y -= t.vy * dt; t.vy = 0; t.vx *= 0.7; t.vz *= 0.7; }
      if (t.fuse <= 0) {
        this.tnts.splice(i, 1);
        this.detonate(Math.floor(t.x), Math.floor(t.y + 0.4), Math.floor(t.z), 3.4, world, player);
      }
    }

    // 4. End Dragon boss spawn in The End
    if (world.dim === 'end' && !this.dragonSpawned) {
      this.dragonSpawned = true;
      this.spawnOne('dragon', 0, 42, -16);
      SFX.dragon();
    }

    // 5. Mob spawning per dimension
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.list.length < 18) {
      this.spawnTimer = 2.6;
      const night = Sky.isNight(worldTime);
      const ang = Math.random() * Math.PI * 2;
      const dist = 12 + Math.random() * 18;
      const sx = Math.floor(player.x + Math.cos(ang) * dist);
      const sz = Math.floor(player.z + Math.sin(ang) * dist);
      const c = world.getChunk(sx >> 4, sz >> 4, false);
      if (c) {
        const sy = world.surfaceY(sx, sz);
        const below = world.getBlock(sx, sy - 1, sz);
        const at = world.getBlock(sx, sy, sz);
        if (sy > 5 && at === 0 && below !== 7 && below !== 33) {
          let kind = null;
          if (world.dim === 'nether') {
            kind = Math.random() < 0.68 ? 'piglin' : 'blaze';
          } else if (world.dim === 'end') {
            kind = 'enderman';
          } else if (sy > SEA) {
            if (night && player.mode === 'survival') {
              const r = Math.random();
              kind = r < 0.45 ? 'zombie' : (r < 0.75 ? 'creeper' : 'skeleton');
            } else {
              const r = Math.random();
              kind = r < 0.28 ? 'pig' : (r < 0.56 ? 'sheep' : (r < 0.82 ? 'cow' : 'chicken'));
            }
          }
          if (kind) this.spawnOne(kind, sx + 0.5, sy + 0.05, sz + 0.5);
        }
      }
    }

    // 6. Mob AI & Physics
    const night = Sky.isNight(worldTime);
    for (let i = this.list.length - 1; i >= 0; i--) {
      const m = this.list[i];
      const sp = MOB_SPECS[m.kind];
      const dxp = player.x - m.x, dyp = player.y - m.y, dzp = player.z - m.z;
      const pDist = Math.hypot(dxp, dzp);
      if (m.kind !== 'dragon' && (pDist > 56 || m.y < -8)) { this.list.splice(i, 1); continue; }

      if (m.hurtT > 0) m.hurtT -= dt;
      if (m.atkCd > 0) m.atkCd -= dt;
      m.soundT -= dt;
      if (m.soundT <= 0) {
        m.soundT = 6 + Math.random() * 12;
        if (pDist < 22) SFX.mob(m.kind);
      }

      if (m.kind === 'dragon') {
        m.orbitA += dt * 0.42;
        const tx = Math.cos(m.orbitA) * 18, tz = Math.sin(m.orbitA) * 18;
        const ty = 39 + Math.sin(m.orbitA * 2.2) * 3.5;
        m.vx = (tx - m.x) * 1.4; m.vy = (ty - m.y) * 1.4; m.vz = (tz - m.z) * 1.4;
        m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt;
        m.yaw = Math.atan2(m.vx, -m.vz);
        m.walkPhase += dt * 7;
        if (player.mode === 'survival' && pDist < 26 && m.atkCd <= 0) {
          m.atkCd = 3.2;
          const d3 = Math.hypot(dxp, dyp, dzp) || 1;
          this.shoot('arrow', m.x, m.y + 0.5, m.z, dxp / d3, dyp / d3, dzp / d3, 18, true);
        }
        continue;
      }

      if ((m.kind === 'zombie' || m.kind === 'skeleton') && world.dim === 'overworld' && !night) {
        const lt = world.getLight(Math.floor(m.x), Math.floor(m.y + 1), Math.floor(m.z));
        if (lt.sky >= 14) {
          m.hp -= dt * 3.5;
          if (Math.random() < dt * 8) this.spawnParticles(m.x, m.y + 1.2, m.z, [1.0, 0.55, 0.15], 2, 1.8);
          if (m.hp <= 0) { this.list.splice(i, 1); continue; }
        }
      }

      let tx = 0, tz = 0;
      const agro = sp.hostile && player.mode === 'survival' && player.health > 0 && pDist < 22 && (m.kind !== 'enderman' || m.hurtT > 0 || pDist < 6);
      if (agro) {
        m.yaw = Math.atan2(dxp, -dzp);
        if (m.kind === 'creeper') {
          if (pDist < 2.7 && Math.abs(dyp) < 2.2) {
            if (m.fuse < 0) { m.fuse = 1.35; SFX.fuse(); }
          } else if (m.fuse > 0 && pDist > 4.2) m.fuse = -1;
          if (m.fuse > 0) {
            m.fuse -= dt;
            if (m.fuse <= 0) {
              this.list.splice(i, 1);
              this.detonate(Math.floor(m.x), Math.floor(m.y + 0.5), Math.floor(m.z), 3.0, world, player);
              continue;
            }
          } else if (pDist > 1.2) { tx = Math.sin(m.yaw) * sp.spd; tz = -Math.cos(m.yaw) * sp.spd; }
        } else if (m.kind === 'skeleton' || m.kind === 'blaze') {
          if (pDist > 7.5) { tx = Math.sin(m.yaw) * sp.spd; tz = -Math.cos(m.yaw) * sp.spd; }
          if (pDist < 16 && m.atkCd <= 0) {
            m.atkCd = 2.4;
            const d3 = Math.hypot(dxp, dyp, dzp) || 1;
            this.shoot('arrow', m.x, m.y + 1.3, m.z, dxp / d3, (dyp + 0.4) / d3, dzp / d3, 15, true);
          }
        } else {
          if (pDist > 1.15) { tx = Math.sin(m.yaw) * sp.spd; tz = -Math.cos(m.yaw) * sp.spd; }
          if (pDist < 1.65 && Math.abs(dyp) < 1.9 && m.atkCd <= 0) {
            m.atkCd = 1.1;
            player.hurt(m.kind === 'enderman' ? 5 : 3, 'Was slain by ' + sp.name + '.');
          }
        }
      } else {
        m.aiT -= dt;
        if (m.aiT <= 0) {
          m.aiT = 1.6 + Math.random() * 3.2;
          m.moving = Math.random() < 0.6;
          m.moveDir += (Math.random() - 0.5) * 2.4;
        }
        if (m.moving) { m.yaw = m.moveDir; tx = Math.sin(m.yaw) * sp.spd; tz = -Math.cos(m.yaw) * sp.spd; }
      }

      if (sp.fly) {
        const hoverY = world.surfaceY(Math.floor(m.x), Math.floor(m.z)) + 2.2;
        m.vx += (tx - m.vx) * Math.min(1, dt * 6);
        m.vz += (tz - m.vz) * Math.min(1, dt * 6);
        m.vy += ((hoverY - m.y) * 2.5 - m.vy) * Math.min(1, dt * 4);
        m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt;
        m.walkPhase += dt * 5;
        continue;
      }

      const inWater = world.getBlock(Math.floor(m.x), Math.floor(m.y + 0.3), Math.floor(m.z)) === 7;
      m.vx += (tx - m.vx) * Math.min(1, dt * 8);
      m.vz += (tz - m.vz) * Math.min(1, dt * 8);
      m.vy -= (inWater ? 8 : 24) * dt;
      if (inWater && m.vy < -1.5) m.vy = 1.8;

      const ox = m.x, oz = m.z;
      m.x += m.vx * dt;
      let hitWall = false;
      if (this.collides(world, m.x, m.y, m.z, sp.r, sp.h)) { m.x = ox; m.vx = 0; hitWall = true; }
      m.z += m.vz * dt;
      if (this.collides(world, m.x, m.y, m.z, sp.r, sp.h)) { m.z = oz; m.vz = 0; hitWall = true; }

      m.y += m.vy * dt;
      let onGround = false;
      if (this.collides(world, m.x, m.y, m.z, sp.r, sp.h)) {
        if (m.vy < 0) {
          m.y = Math.floor(m.y + 0.001) + 1.0;
          while (this.collides(world, m.x, m.y, m.z, sp.r, sp.h)) m.y += 0.05;
          onGround = true;
        } else {
          m.y = Math.ceil(m.y) - 0.001;
          while (this.collides(world, m.x, m.y, m.z, sp.r, sp.h)) m.y -= 0.05;
        }
        m.vy = 0;
      }
      if (hitWall && onGround) m.vy = 7.6;
      const spdNow = Math.hypot(m.vx, m.vz);
      if (spdNow > 0.25) m.walkPhase += dt * spdNow * 3.8;
    }
  },

  detonate(wx, wy, wz, radius, world, player) {
    SFX.boom();
    this.spawnParticles(wx + 0.5, wy + 0.5, wz + 0.5, [1.0, 0.72, 0.25], 24, 6.5);
    this.spawnParticles(wx + 0.5, wy + 0.5, wz + 0.5, [0.42, 0.42, 0.44], 16, 4.5);
    world.explode(wx, wy, wz, radius, (bx, by, bz, id) => {
      if (id === 24) this.igniteTNT(bx, by, bz, world, 0.25);
    });
    if (player && player.mode === 'survival') {
      const dist = Math.hypot(player.x - (wx + 0.5), player.y + 0.8 - (wy + 0.5), player.z - (wz + 0.5));
      if (dist < radius + 2.2) {
        const dmg = Math.max(1, Math.round((1 - dist / (radius + 2.4)) * 14));
        player.hurt(dmg, 'Blew up!');
        const d = Math.max(0.5, dist);
        player.vx += (player.x - wx - 0.5) / d * 9;
        player.vy += 6;
        player.vz += (player.z - wz - 0.5) / d * 9;
      }
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const m = this.list[i];
      const dist = Math.hypot(m.x - (wx + 0.5), m.y - (wy + 0.5), m.z - (wz + 0.5));
      if (dist < radius + 2) {
        const d = Math.max(0.5, dist);
        if (this.hitMob(m, 14, (m.x - wx - 0.5) / d, (m.z - wz - 0.5) / d, player)) this.list.splice(i, 1);
      }
    }
  }
};
