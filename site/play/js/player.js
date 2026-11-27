'use strict';
class Player {
  constructor(world, spawn) {
    this.world = world;
    this.x = spawn.x; this.y = spawn.y; this.z = spawn.z;
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.yaw = Math.PI * 0.75; this.pitch = -0.08;
    this.fov = 72;
    this.fovNow = 72;
    this.onGround = false;
    this.inWater = false;
    this.inLava = false;
    this.sneaking = false;
    this.fly = false;
    this.autoJump = false;
    this.mode = 'survival';
    this.health = 20;
    this.maxHealth = 20;
    this.hunger = 20;
    this.air = 10;
    this.airTimer = 0;
    this.hurtTimer = 0;
    this.portalCd = 0;
    this.lastHurt = -99;
    this.fall = 0;
    this.bob = 0; this.bobY = 0;
    this.stepTimer = 0;
    this.target = null;
    this.inv = new Map();
    this.sel = 0;
    this.hotbar = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    this.timeAlive = 0;
  }

  collides(px, py, pz) {
    const r = 0.29;
    const x0 = Math.floor(px - r), x1 = Math.floor(px + r);
    const y0 = Math.floor(py + 0.001), y1 = Math.floor(py + 1.79);
    const z0 = Math.floor(pz - r), z1 = Math.floor(pz + r);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
      const b = BLOCKS[this.world.getBlock(x, y, z)];
      if (b && b.solid) return true;
    }
    return false;
  }

  update(dt, input) {
    dt = Math.min(dt, 0.05);
    this.timeAlive += dt;
    if (this.portalCd > 0) this.portalCd -= dt;
    if (this.mode === 'creative') {
      this.health = 20;
      this.hunger = 20;
      this.air = 10;
    }
    this.sneaking = !!input.sneak && !this.fly;
    const bodyB = this.world.getBlock(Math.floor(this.x), Math.floor(this.y + 0.4), Math.floor(this.z));
    const eyeB = this.world.getBlock(Math.floor(this.x), Math.floor(this.y + 1.55), Math.floor(this.z));
    this.inWater = bodyB === 7;
    this.inLava = bodyB === 33 || eyeB === 33;

    // Portal teleport check
    if (this.portalCd <= 0 && typeof Main !== 'undefined' && Main.enterDimension) {
      const pb = BLOCKS[bodyB];
      if (pb && pb.portal === 'nether') {
        this.portalCd = 3.0;
        Main.enterDimension(this.world.dim === 'nether' ? 'overworld' : 'nether');
        return;
      }
      if (pb && pb.portal === 'end') {
        this.portalCd = 3.0;
        Main.enterDimension(this.world.dim === 'end' ? 'overworld' : 'end');
        return;
      }
    }

    if (eyeB === 7 && this.mode === 'survival') {
      this.airTimer += dt;
      if (this.airTimer >= 1.1) {
        this.airTimer = 0;
        if (this.air > 0) this.air--;
        else this.hurt(2, 'Drowned.');
      }
    } else {
      this.air = 10;
      this.airTimer = 0;
    }

    const under = this.world.getBlock(Math.floor(this.x), Math.floor(this.y - 0.1), Math.floor(this.z));
    const ub = BLOCKS[under];

    if (this.hurtTimer > 0) this.hurtTimer -= dt;
    if (this.mode === 'survival' && this.hurtTimer <= 0) {
      if (this.inLava) {
        this.hurtTimer = 0.55;
        this.hurt(4, 'Tried to swim in lava.');
      } else if (ub && ub.magma && !this.sneaking && this.onGround) {
        this.hurtTimer = 0.65;
        this.hurt(1, 'Discovered the floor was lava.');
      } else {
        const feetB = this.world.getBlock(Math.floor(this.x), Math.floor(this.y + 0.2), Math.floor(this.z));
        if (feetB === 37 || bodyB === 37) {
          this.hurtTimer = 0.6;
          this.hurt(1, 'Was pricked to death.');
        }
      }
    }

    let fwd = (input.fwd ? 1 : 0) - (input.back ? 1 : 0);
    let str = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const len = Math.hypot(fwd, str);
    if (len > 1) { fwd /= len; str /= len; }

    const canSprint = this.mode === 'creative' || this.hunger > 4;
    const sprint = input.sprint && fwd > 0 && canSprint && !this.sneaking;
    const targetFov = sprint ? this.fov + 8 : this.fov;
    this.fovNow += (targetFov - this.fovNow) * Math.min(1, dt * 10);

    const onIce = !!(ub && ub.slippery);
    const slow = (ub && ub.slow) ? 0.55 : 1.0;
    const speed = (this.fly ? (sprint ? 16 : 10) : (this.inWater ? 3.1 : (this.sneaking ? 2.1 : (sprint ? 6.4 : 4.4)))) * slow;
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const tx = (sy * fwd + cy * str) * speed;
    const tz = (-cy * fwd + sy * str) * speed;
    const accel = this.fly ? 14 : (onIce ? 2.4 : (this.onGround ? 14 : 4.5));
    const k = Math.min(1, dt * accel);
    this.vx += (tx - this.vx) * k;
    this.vz += (tz - this.vz) * k;

    if (this.fly) {
      this.vy = (input.jump ? 1 : 0) * 9 - (input.sneak ? 1 : 0) * 9;
    } else if (this.inWater || this.inLava) {
      this.vy -= 7 * dt;
      if (input.jump) this.vy = 3.6;
      this.vy = Math.max(this.vy, -3.2);
    } else {
      this.vy -= 27 * dt;
      if (input.jump && this.onGround) { this.vy = 8.6; this.onGround = false; SFX.jump(); }
    }

    this.onGround = false;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(this.vx * dt), Math.abs(this.vz * dt), Math.abs(this.vy * dt)) / 0.4));
    const sdt = dt / steps;
    for (let i = 0; i < steps; i++) this.step(sdt);

    // Slime block bounce!
    const landB = BLOCKS[this.world.getBlock(Math.floor(this.x), Math.floor(this.y - 0.1), Math.floor(this.z))];
    if (this.onGround && landB && landB.bounce && !this.sneaking && this.fall > 1.0) {
      this.vy = Math.min(14.5, Math.max(9.5, this.fall * 1.4));
      this.onGround = false;
      this.fall = 0;
      SFX.bounce();
    }

    if (this.y < -12) this.hurt(99, 'Fell out of the world.');

    if (this.inWater || this.inLava) this.fall = 0;
    if (this.onGround) {
      if (this.fall > 3.6 && this.mode === 'survival' && !(landB && landB.bounce)) {
        const dmg = Math.min(18, Math.round((this.fall - 3) * 2));
        if (dmg > 0) this.hurt(dmg, 'Fell from a high place.');
      }
      this.fall = 0;
    } else if (this.vy < 0) {
      this.fall += -this.vy * dt;
    }

    if (this.mode === 'survival' && this.health > 0) {
      const drain = sprint ? 0.09 : (len > 0.1 ? 0.025 : 0.008);
      this.hunger = Math.max(0, this.hunger - dt * drain);
      if (this.hunger >= 16 && this.health < 20 && this.timeAlive - this.lastHurt > 4) {
        this.health = Math.min(20, this.health + dt * 0.75);
      } else if (this.hunger <= 0 && this.timeAlive - this.lastHurt > 4) {
        this.hurt(1, 'Starved to death.');
      }
    }

    const moving = Math.hypot(this.vx, this.vz) > 0.7 && this.onGround;
    if (moving) {
      this.bob += dt * Math.hypot(this.vx, this.vz) * 2.2;
      this.bobY = Math.sin(this.bob * 2) * 0.045;
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = sprint ? 0.31 : 0.42;
        SFX.step(ub ? ub.mat : 'grass');
      }
    } else {
      this.bobY *= 0.85;
    }
    const eyeWater = eyeB === 7;
    if (eyeWater && !this.wasEyeWater) SFX.splash();
    this.wasEyeWater = eyeWater;
    this.target = this.raycast(6.0);
  }

  step(dt) {
    const ox = this.x, oy = this.y, oz = this.z;
    const allowAuto = this.onGround && !this.fly && !this.sneaking && (this.autoJump || (typeof UI !== 'undefined' && UI.touch));
    this.x += this.vx * dt;
    if (this.collides(this.x, this.y, this.z)) {
      if (allowAuto) {
        const oldY = this.y; this.y = Math.floor(oldY + 0.001) + 1.01;
        if (!this.collides(this.x, this.y, this.z)) { this.onGround = true; }
        else { this.y = oldY; this.x = ox; this.vx = 0; }
      } else { this.x = ox; this.vx = 0; }
    }
    this.z += this.vz * dt;
    if (this.collides(this.x, this.y, this.z)) {
      if (allowAuto) {
        const oldY = this.y; this.y = Math.floor(oldY + 0.001) + 1.01;
        if (!this.collides(this.x, this.y, this.z)) { this.onGround = true; }
        else { this.y = oldY; this.z = oz; this.vz = 0; }
      } else { this.z = oz; this.vz = 0; }
    }
    this.y += this.vy * dt;
    if (this.collides(this.x, this.y, this.z)) {
      if (this.vy < 0) {
        this.y = Math.floor(this.y + 0.001) + 1.0;
        while (this.collides(this.x, this.y, this.z)) this.y += 0.05;
        this.onGround = true;
      } else {
        this.y = Math.ceil(this.y) - 0.001;
        while (this.collides(this.x, this.y, this.z)) this.y -= 0.05;
      }
      this.vy = 0;
    }
    if (this.collides(this.x, this.y, this.z)) { this.x = ox; this.y = oy; this.z = oz; this.vx = this.vy = this.vz = 0; }
  }

  lookVec() {
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    return [Math.sin(this.yaw) * cp, sp, -Math.cos(this.yaw) * cp];
  }

  raycast(maxD) {
    const eyeOff = this.sneaking ? 1.38 : 1.62;
    const ox = this.x, oy = this.y + eyeOff + this.bobY, oz = this.z;
    const d = this.lookVec();
    const dx = d[0], dy = d[1], dz = d[2];
    let ix = Math.floor(ox), iy = Math.floor(oy), iz = Math.floor(oz);
    const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const ax = Math.abs(dx), ay = Math.abs(dy), az = Math.abs(dz);
    const tdx = ax > 1e-8 ? 1 / ax : Infinity;
    const tdy = ay > 1e-8 ? 1 / ay : Infinity;
    const tdz = az > 1e-8 ? 1 / az : Infinity;
    let tmx = ax > 1e-8 ? (sx > 0 ? ix + 1 - ox : ox - ix) / ax : Infinity;
    let tmy = ay > 1e-8 ? (sy > 0 ? iy + 1 - oy : oy - iy) / ay : Infinity;
    let tmz = az > 1e-8 ? (sz > 0 ? iz + 1 - oz : oz - iz) / az : Infinity;
    let nx = 0, ny = 0, nz = 0, t = 0;
    for (let i = 0; i < 90 && t <= maxD; i++) {
      const id = this.world.getBlock(ix, iy, iz);
      const b = BLOCKS[id];
      if (b && !b.cloud && !b.liquid && !b.portal && !b.item) return { x: ix, y: iy, z: iz, nx, ny, nz, id };
      if (tmx < tmy && tmx < tmz) { ix += sx; t = tmx; tmx += tdx; nx = -sx; ny = 0; nz = 0; }
      else if (tmy < tmz) { iy += sy; t = tmy; tmy += tdy; nx = 0; ny = -sy; nz = 0; }
      else { iz += sz; t = tmz; tmz += tdz; nx = 0; ny = 0; nz = -sz; }
    }
    return null;
  }

  hurt(dmg, reason) {
    if (this.mode === 'creative' || this.health <= 0) return;
    this.health = Math.max(0, this.health - dmg);
    this.lastHurt = this.timeAlive;
    SFX.hurt();
    UI.damageFlash();
    if (this.health <= 0) UI.onDeath(reason || 'You died.');
  }

  count(id) { return this.mode === 'creative' ? 999 : (this.inv.get(id) || 0); }
  addBlock(id, n) {
    if (this.mode === 'creative' || !id) return;
    const delta = n === undefined ? 1 : n;
    const next = Math.max(0, (this.inv.get(id) || 0) + delta);
    if (next <= 0) {
      this.inv.delete(id);
      for (let i = 0; i < this.hotbar.length; i++) {
        if (this.hotbar[i] === id) this.hotbar[i] = 0;
      }
    } else {
      this.inv.set(id, next);
      if (delta > 0 && !this.hotbar.includes(id)) {
        const empty = this.hotbar.indexOf(0);
        if (empty !== -1) this.hotbar[empty] = id;
      }
    }
  }
  canPlace(id) { return this.mode === 'creative' || (this.inv.get(id) || 0) > 0; }
  selectedBlock() { return this.hotbar[this.sel]; }

  mineSpeed(blockId) {
    const b = BLOCKS[blockId];
    if (!b) return 1;
    const held = BLOCKS[this.selectedBlock()];
    if (held && held.tool && b.tool === held.tool) return held.speed || 2;
    return 1;
  }

  attackDmg() {
    const held = BLOCKS[this.selectedBlock()];
    return (held && held.dmg) ? held.dmg : 2;
  }

  tryAttackMob() {
    if (typeof Mobs === 'undefined') return false;
    const eyeOff = this.sneaking ? 1.38 : 1.62;
    const d = this.lookVec();
    const hit = Mobs.raycast(this.x, this.y + eyeOff + this.bobY, this.z, d[0], d[1], d[2], 4.6);
    if (!hit) return false;
    R.swing = 1;
    const idx = Mobs.list.indexOf(hit.mob);
    if (idx !== -1 && Mobs.hitMob(hit.mob, this.attackDmg(), d[0], d[2], this)) {
      Mobs.list.splice(idx, 1);
    }
    return true;
  }

  place() {
    const id = this.selectedBlock();
    const held = id ? BLOCKS[id] : null;
    const t = this.target;
    R.swing = 1;

    // 1. Interactions with target block
    if (t) {
      const tb = BLOCKS[t.id];
      if (tb && tb.tnt && ((held && held.igniter) || (held && held.item) || !held)) {
        Mobs.igniteTNT(t.x, t.y, t.z, this.world);
        return true;
      }
      if (t.id === 17 && held && held.igniter) {
        if (this.world.lightPortal(t.x + t.nx, t.y + t.ny, t.z + t.nz)) {
          SFX.portal();
          UI.toast('Nether Portal ignited!');
          return true;
        }
      }
      if (tb && tb.endFrame && held && held.enderEye) {
        for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
          const px = t.x + t.nx + dx, pz = t.z + t.nz + dz;
          if (this.world.getBlock(px, t.y, pz) === 0) this.world.setBlock(px, t.y, pz, 58);
        }
        if (this.mode === 'survival') this.addBlock(id, -1);
        SFX.portal();
        UI.toast('End Portal activated!');
        UI.refreshHotbar();
        return true;
      }
      if (tb && tb.workbench && !this.sneaking) {
        if (typeof Main !== 'undefined') Main.openCraft();
        return true;
      }
      if (tb && tb.bed && !this.sneaking) {
        this.world.spawn = { x: t.x + 0.5, y: t.y + 0.7, z: t.z + 0.5 };
        if (typeof Main !== 'undefined' && Sky.isNight(Main.worldTime)) {
          Main.worldTime = 0.18;
          Sky.draw(Main.worldTime);
          UI.toast('Respawn point set • Good morning!');
        } else {
          UI.toast('Respawn point set.');
        }
        return true;
      }
    }

    // 2. Bow, Ender Pearl, Food, Buckets
    if (held && held.bow) {
      if (this.mode === 'survival' && this.count(128) <= 0) {
        UI.toast('Out of Arrows!');
        return false;
      }
      if (this.mode === 'survival') this.addBlock(128, -1);
      const d = this.lookVec();
      const eyeOff = this.sneaking ? 1.38 : 1.62;
      Mobs.shoot('arrow', this.x + d[0] * 0.5, this.y + eyeOff + d[1] * 0.5, this.z + d[2] * 0.5, d[0], d[1], d[2], 24, false);
      SFX.bow();
      UI.refreshHotbar();
      return true;
    }

    if (held && held.pearl) {
      if (this.mode === 'survival') this.addBlock(id, -1);
      const d = this.lookVec();
      const eyeOff = this.sneaking ? 1.38 : 1.62;
      Mobs.shoot('pearl', this.x + d[0] * 0.5, this.y + eyeOff + d[1] * 0.5, this.z + d[2] * 0.5, d[0], d[1], d[2], 20, false);
      SFX.pearl();
      UI.refreshHotbar();
      return true;
    }

    if (held && held.food && this.mode === 'survival') {
      if (this.hunger < 20 || (held.heal && this.health < 20)) {
        this.hunger = Math.min(20, this.hunger + held.food);
        if (held.heal) this.health = Math.min(20, this.health + held.heal);
        this.addBlock(id, -1);
        SFX.eat();
        UI.refreshHotbar();
        return true;
      }
      UI.toast('You are already full');
      return false;
    }

    if (held && held.bucket && t) {
      const ax = t.x + t.nx, ay = t.y + t.ny, az = t.z + t.nz;
      if (held.bucket === 'empty') {
        const liq = this.world.getBlock(ax, ay, az);
        if (liq === 7 || liq === 33) {
          this.world.setBlock(ax, ay, az, 0);
          if (this.mode === 'survival') { this.addBlock(id, -1); this.addBlock(liq === 7 ? 133 : 134, 1); }
          SFX.splash();
          UI.refreshHotbar();
          return true;
        }
      } else {
        const placeId = held.bucket === 'water' ? 7 : 33;
        if (this.world.setBlock(ax, ay, az, placeId)) {
          if (this.mode === 'survival') { this.addBlock(id, -1); this.addBlock(131, 1); }
          SFX.splash();
          UI.refreshHotbar();
          return true;
        }
      }
    }

    // 3. Place solid/cross block
    if (!t || !id || !held || held.item) return false;
    if (!this.canPlace(id)) { UI.toast('Out of blocks!'); return false; }
    const x = t.x + t.nx, y = t.y + t.ny, z = t.z + t.nz;
    const cur = this.world.getBlock(x, y, z);
    if (cur !== 0 && cur !== 7 && cur !== 33 && cur !== 38) return false;
    const r = 0.3;
    if (held.solid && x + 1 > this.x - r && x < this.x + r && y + 1 > this.y && y < this.y + 1.8 && z + 1 > this.z - r && z < this.z + r) return false;
    if (this.world.setBlock(x, y, z, id)) {
      if (this.mode === 'survival') this.addBlock(id, -1);
      SFX.place();
      UI.refreshHotbar();
      return true;
    }
    return false;
  }

  breakTarget() {
    const t = this.target; if (!t) return false;
    const b = BLOCKS[t.id];
    if (!b || b.hard === Infinity) return false;
    R.swing = 1;
    if (typeof Mobs !== 'undefined') {
      Mobs.spawnParticles(t.x + 0.5, t.y + 0.5, t.z + 0.5, Mobs.blockColor(t.id), 10, 3.2);
    }
    this.world.setBlock(t.x, t.y, t.z, 0);
    if (this.mode === 'survival') {
      if (t.id === 6 || t.id === 35) {
        const r = Math.random();
        if (r < 0.12) this.addBlock(105, 1);
        else if (r < 0.24) this.addBlock(44, 1);
      } else {
        const dropId = b.drop !== undefined ? b.drop : t.id;
        if (dropId) this.addBlock(dropId, 1);
      }
    }
    SFX.breakBlock(t.id);
    UI.refreshHotbar();
    return true;
  }

  respawn(spawn) {
    this.x = spawn.x; this.y = spawn.y; this.z = spawn.z;
    this.vx = this.vy = this.vz = 0;
    this.health = 20; this.hunger = 20; this.air = 10;
    this.fall = 0; this.lastHurt = -99; this.inWater = false; this.inLava = false; this.wasEyeWater = false;
  }
}
