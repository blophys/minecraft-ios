'use strict';

const SAVE_KEY = 'blockcraft_save_v1';
const SETTINGS_KEY = 'blockcraft_settings_v1';

const Main = {
  state: 'menu',
  returnTo: 'menu',
  world: null,
  worlds: {},
  player: null,
  seedStr: '0',
  seedNum: 0,
  worldTime: 0.18,
  fps: 60,
  lastTs: 0,
  autosaveTimer: 0,
  breakProgress: 0,
  breakTargetKey: '',
  creativeBreakCd: 0,
  placeCd: 0,
  breaking: false,
  placing: false,
  sens: 1.0,
  autoJumpPref: false,
  sprintLatch: false,
  lastWTap: 0,
  keys: Object.create(null),
  joy: { id: null, sx: 0, sy: 0, dx: 0, dy: 0 },
  look: { id: null, lx: 0, ly: 0 },
  tBtns: { jump: false, down: false },
  lastSpaceTap: 0,
  lastJumpTap: 0,
  lastTouchAt: 0,
  lockBlocked: false,

  setState(next) {
    this.state = next;
    document.body.classList.toggle('playing', next === 'play');
  },

  init() {
    Sky.init(document.getElementById('sky'));
    try {
      R.init(document.getElementById('gl'));
    } catch (err) {
      alert('WebGL initialization error: ' + (err && err.message ? err.message : err));
    }

    UI.init({
      player: () => this.player,
      selectSlot: i => {
        if (!this.player) return;
        this.player.sel = i;
        UI.refreshHotbar();
        UI.showItemName(this.player.selectedBlock());
      },
      pickBlock: id => {
        if (!this.player) return;
        if (this.player.mode === 'survival' && this.player.count(id) <= 0) {
          UI.toast('You do not have that item');
          return;
        }
        const existing = this.player.hotbar.indexOf(id);
        if (existing !== -1) this.player.sel = existing;
        else this.player.hotbar[this.player.sel] = id;
        UI.refreshHotbar();
        UI.showItemName(id);
        this.closeInv();
      },
      play: useSave => this.startGame(useSave, false),
      newWorld: () => this.startGame(false, true),
      resume: () => this.resume(),
      save: () => {
        if (this.save(false)) UI.toast('World saved!');
        else UI.toast('Failed to save world');
      },
      toggleMode: () => this.toggleMode(),
      cycleDim: () => {
        const cur = this.world ? this.world.dim : 'overworld';
        const next = cur === 'overworld' ? 'nether' : (cur === 'nether' ? 'end' : 'overworld');
        this.enterDimension(next);
      },
      toMenu: () => this.toMenu(),
      exit: () => {
        this.save(true);
        if (window.Android && window.Android.exitApp) window.Android.exitApp();
      },
      respawn: () => this.respawn(),
      openInv: () => this.openInv('items'),
      closeInv: () => this.closeInv(),
      openSettings: () => this.openSettings(),
      closeSettings: () => this.closeSettings(),
      onSettings: () => this.applySettingsFromUI(),
      pause: () => this.pause(),
      onDeath: () => {
        this.setState('dead');
        this.resetInputs();
        this.exitLock();
      }
    });

    this.loadSettings();

    const saved = this.readSave();
    if (saved) {
      UI.el.btnContinue.classList.remove('hidden');
      if (saved.seedStr) UI.setSeed(saved.seedStr);
      if (saved.mode) UI.setMode(saved.mode);
    } else {
      UI.setMode(UI.mode());
    }

    this.bindInput();
    UI.showMenu();

    const onResize = () => { Sky.resize(); R.resize(); };
    window.addEventListener('resize', onResize);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);
    window.addEventListener('gesturestart', e => e.preventDefault(), { passive: false });
    window.addEventListener('gesturechange', e => e.preventDefault(), { passive: false });
    const gameEl = document.getElementById('game');
    if (gameEl) {
      gameEl.addEventListener('touchstart', () => SFX.unlockIOS(), { passive: true });
      gameEl.addEventListener('touchmove', e => {
        if (this.state === 'play') e.preventDefault();
      }, { passive: false });
    }
    window.addEventListener('pagehide', () => this.save(true));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'play') this.pause();
    });

    window.androidBack = () => {
      if (this.state === 'settings') { this.closeSettings(); return 'handled'; }
      if (this.state === 'inv') { this.closeInv(); return 'handled'; }
      if (this.state === 'play') { this.pause(); return 'handled'; }
      if (this.state === 'pause') { this.resume(); return 'handled'; }
      if (this.state === 'dead') { this.toMenu(); return 'handled'; }
      return 'exit';
    };
    window.gamePause = () => {
      if (this.state === 'play') this.pause();
      else this.save(true);
    };

    requestAnimationFrame(ts => this.loop(ts));
  },

  loadSettings() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null'); } catch (e) {}
    const defDist = UI.touch ? 4 : 5;
    const dist = s && s.dist ? Math.max(3, Math.min(7, s.dist | 0)) : defDist;
    const sens = s && typeof s.sens === 'number' ? Math.max(0.4, Math.min(2.5, s.sens)) : 1.0;
    const ao = s && typeof s.ao === 'boolean' ? s.ao : true;
    const autoJump = s && typeof s.autoJump === 'boolean' ? s.autoJump : UI.touch;
    const touchMode = s && s.touchMode ? s.touchMode : 'auto';

    UI.el.setDist.value = String(dist);
    UI.el.valDist.textContent = String(dist);
    UI.el.setSens.value = sens.toFixed(1);
    UI.el.valSens.textContent = sens.toFixed(1) + 'x';
    UI.el.setAo.checked = ao;
    UI.el.setAutojump.checked = autoJump;
    UI.el.setTouch.value = touchMode;

    UI.touchMode = touchMode;
    UI.detectTouch();
    R.drawDist = dist;
    R.smoothLight = ao;
    this.sens = sens;
    this.autoJumpPref = autoJump;
  },

  applySettingsFromUI() {
    const dist = parseInt(UI.el.setDist.value, 10) || 4;
    const sens = parseFloat(UI.el.setSens.value) || 1.0;
    const ao = !!UI.el.setAo.checked;
    const autoJump = !!UI.el.setAutojump.checked;
    const touchMode = UI.el.setTouch.value || 'auto';

    const aoChanged = R.smoothLight !== ao;
    R.drawDist = dist;
    R.smoothLight = ao;
    this.sens = sens;
    this.autoJumpPref = autoJump;
    if (this.player) this.player.autoJump = autoJump;
    UI.touchMode = touchMode;
    UI.detectTouch();
    this.updateFlyButtons();

    if (aoChanged && this.world) {
      for (const [k, c] of this.world.chunks) { c.dirty = true; this.world.dirty.add(k); }
    }
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ dist, sens, ao, autoJump, touchMode }));
    } catch (e) {}
  },

  openSettings() {
    if (this.state === 'play') {
      this.returnTo = 'play';
      this.resetInputs();
      this.exitLock();
    } else if (this.state === 'pause') {
      this.returnTo = 'pause';
    } else {
      this.returnTo = 'menu';
    }
    this.setState('settings');
    UI.showSettings();
  },

  closeSettings() {
    this.applySettingsFromUI();
    if (this.returnTo === 'play' && this.world && this.player) {
      this.setState('play');
      UI.showGame();
      this.updateFlyButtons();
      this.requestLock();
    } else if (this.returnTo === 'pause') {
      this.setState('pause');
      UI.showPause();
    } else {
      this.setState('menu');
      UI.showMenu();
    }
  },

  readSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const d = JSON.parse(raw);
      if (!d || typeof d.seedNum !== 'number') return null;
      return d;
    } catch (e) {
      return null;
    }
  },

  save(silent) {
    if (!this.world || !this.player) return false;
    try {
      const p = this.player;
      const dimEdits = {};
      for (const d of ['overworld', 'nether', 'end']) {
        if (this.worlds[d]) dimEdits[d] = this.worlds[d].serializeEdits();
      }
      const payload = {
        seedStr: this.seedStr,
        seedNum: this.seedNum,
        dim: this.world.dim,
        mode: p.mode,
        x: +p.x.toFixed(3),
        y: +p.y.toFixed(3),
        z: +p.z.toFixed(3),
        spawn: this.world.spawn,
        yaw: +p.yaw.toFixed(4),
        pitch: +p.pitch.toFixed(4),
        health: +p.health.toFixed(2),
        hunger: +p.hunger.toFixed(2),
        fly: !!p.fly,
        worldTime: +this.worldTime.toFixed(5),
        sel: p.sel,
        hotbar: p.hotbar,
        inv: Array.from(p.inv.entries()),
        edits: this.world.serializeEdits(),
        dimEdits
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      UI.el.btnContinue.classList.remove('hidden');
      return true;
    } catch (e) {
      if (!silent) UI.toast('Storage save failed');
      return false;
    }
  },

  disposeWorld() {
    if (typeof Mobs !== 'undefined') Mobs.clear();
    if (!R.gl) { this.worlds = {}; this.world = null; return; }
    const gl = R.gl;
    for (const w of Object.values(this.worlds || {})) {
      if (!w) continue;
      for (const c of w.chunks.values()) {
        if (c.mesh) { gl.deleteBuffer(c.mesh.vbo); gl.deleteBuffer(c.mesh.ibo); }
        if (c.trans) { gl.deleteBuffer(c.trans.vbo); gl.deleteBuffer(c.trans.ibo); }
      }
      w.chunks.clear();
    }
    this.worlds = {};
    this.world = null;
  },

  startGame(useSave, forceNew) {
    this.disposeWorld();
    this.resetInputs();

    const saved = !forceNew ? this.readSave() : null;
    const sv = UI.seedValue();
    const loadSaved = !!(saved && (useSave || saved.seedStr === sv.str));

    if (loadSaved) {
      this.seedStr = saved.seedStr;
      this.seedNum = saved.seedNum;
      UI.setSeed(this.seedStr);
    } else {
      this.seedStr = sv.str;
      this.seedNum = sv.num;
    }

    this.setState('loading');
    UI.showLoading();

    const tips = [
      'Tip: Use a pickaxe on stone & ores, and an axe on logs & wood!',
      'Tip: Zombies and Creepers spawn at night — craft torches and a sword.',
      'Tip: Open Crafting to make tools, furnaces, beds, and TNT.',
      'Tip: Use a Red Bed at night to sleep and set your respawn point!',
      'Tip: Tap TNT with Flint & Steel or an empty hand to ignite it.'
    ];
    const tipEl = document.getElementById('loadtip');
    if (tipEl) tipEl.textContent = tips[Math.floor(Math.random() * tips.length)];

    const startDim = (loadSaved && saved.dim) ? saved.dim : 'overworld';
    this.worlds = {
      overworld: new World(this.seedNum, 'overworld'),
      nether: new World(this.seedNum, 'nether'),
      end: new World(this.seedNum, 'end')
    };
    if (loadSaved && saved.dimEdits) {
      for (const d of ['overworld', 'nether', 'end']) {
        if (Array.isArray(saved.dimEdits[d])) this.worlds[d].loadEdits(saved.dimEdits[d]);
      }
    } else if (loadSaved && Array.isArray(saved.edits)) {
      this.worlds[startDim].loadEdits(saved.edits);
    }
    const world = this.worlds[startDim];
    this.world = world;
    Sky.dim = startDim;

    const spawn = (loadSaved && saved.spawn) ? saved.spawn : world.findSpawn();
    world.spawn = spawn;
    const player = new Player(world, spawn);
    player.autoJump = this.autoJumpPref;

    if (loadSaved) {
      player.mode = saved.mode || UI.mode();
      if (typeof saved.x === 'number') player.x = saved.x;
      if (typeof saved.y === 'number') player.y = saved.y;
      if (typeof saved.z === 'number') player.z = saved.z;
      if (typeof saved.yaw === 'number') player.yaw = saved.yaw;
      if (typeof saved.pitch === 'number') player.pitch = saved.pitch;
      if (typeof saved.health === 'number') player.health = saved.health;
      if (typeof saved.hunger === 'number') player.hunger = saved.hunger;
      player.fly = player.mode === 'creative' && !!saved.fly;
      if (typeof saved.sel === 'number') player.sel = saved.sel;
      if (Array.isArray(saved.hotbar) && saved.hotbar.length === 9) player.hotbar = saved.hotbar.slice();
      if (Array.isArray(saved.inv)) player.inv = new Map(saved.inv);
      this.worldTime = typeof saved.worldTime === 'number' ? saved.worldTime : 0.18;
    } else {
      player.mode = UI.mode();
      player.fly = false;
      this.worldTime = 0.18;
      if (player.mode === 'survival') {
        player.hotbar = [0, 0, 0, 0, 0, 0, 0, 0, 0];
      }
    }

    this.player = player;
    this.autosaveTimer = 0;

    const pcx = Math.floor(player.x) >> 4;
    const pcz = Math.floor(player.z) >> 4;
    const coords = [];
    const rad = 3;
    for (let dx = -rad; dx <= rad; dx++) {
      for (let dz = -rad; dz <= rad; dz++) {
        coords.push([pcx + dx, pcz + dz, dx * dx + dz * dz]);
      }
    }
    coords.sort((a, b) => a[2] - b[2]);

    let phase = 0;
    let idx = 0;
    const total = coords.length * 2;

    const stepLoad = () => {
      if (this.state !== 'loading') return;
      const budget = phase === 0 ? 4 : 3;
      for (let k = 0; k < budget; k++) {
        if (phase === 0) {
          if (idx < coords.length) {
            world.getChunk(coords[idx][0], coords[idx][1], true);
            idx++;
          } else {
            phase = 1; idx = 0;
          }
        } else {
          if (idx < coords.length) {
            const c = world.getChunk(coords[idx][0], coords[idx][1], true);
            R.buildChunk(world, c);
            idx++;
          } else {
            this.finishLoad();
            return;
          }
        }
      }
      const done = phase === 0 ? idx : coords.length + idx;
      const pct = Math.round((done / total) * 100);
      UI.setLoading(pct, phase === 0 ? `Generating terrain… ${pct}%` : `Lighting & meshing world… ${pct}%`);
      requestAnimationFrame(stepLoad);
    };
    requestAnimationFrame(stepLoad);
  },

  finishLoad() {
    while (this.player.collides(this.player.x, this.player.y, this.player.z) && this.player.y < WH - 2) {
      this.player.y += 1;
    }
    this.setState('play');
    UI.setMode(this.player.mode);
    this.updateFlyButtons();
    UI.showGame();
    UI.refreshHotbar();
    UI.showItemName(this.player.selectedBlock());
    Sky.draw(this.worldTime);
    this.save(true);
    this.requestLock();
  },

  enterDimension(dim) {
    if (!this.player || !this.worlds[dim]) return;
    if (typeof Mobs !== 'undefined') Mobs.clear();
    const w = this.worlds[dim];
    this.world = w;
    this.player.world = w;
    this.player.portalCd = 3.0;
    this.player.fall = 0;
    this.player.vx = this.player.vy = this.player.vz = 0;
    const sp = w.spawn || w.findSpawn();
    w.spawn = sp;
    this.player.x = sp.x; this.player.y = sp.y; this.player.z = sp.z;
    // Build immediate chunks around spawn so landing is solid
    const pcx = Math.floor(sp.x) >> 4, pcz = Math.floor(sp.z) >> 4;
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) w.getChunk(pcx + dx, pcz + dz, true);
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
      const c = w.getChunk(pcx + dx, pcz + dz, true);
      if (c.dirty) R.buildChunk(w, c);
    }
    Sky.dim = dim;
    Sky.lastDim = '';
    Sky.update(this.worldTime);
    this.setState('play');
    UI.setMode(this.player.mode);
    this.updateFlyButtons();
    UI.showGame();
    SFX.portal();
    const names = { overworld: 'Overworld', nether: 'The Nether', end: 'The End' };
    UI.toast('Entered ' + (names[dim] || dim));
    this.save(true);
    this.requestLock();
  },

  requestLock() {
    if (UI.touch || this.lockBlocked) return;
    const gl = document.getElementById('gl');
    if (gl && gl.requestPointerLock) {
      try {
        const res = gl.requestPointerLock();
        if (res && typeof res.catch === 'function') res.catch(() => { this.lockBlocked = true; });
      } catch (e) {
        this.lockBlocked = true;
      }
    }
  },

  updateFlyButtons() {
    const flying = !!(this.player && this.player.fly);
    if (UI.el.btnFly) UI.el.btnFly.style.borderColor = flying ? '#8ee06a' : 'rgba(255,255,255,.34)';
    if (UI.el.btnDown) UI.el.btnDown.classList.toggle('hidden', !(UI.touch && flying && this.player && this.player.mode === 'creative'));
  },

  toggleFly() {
    if (!this.player) return;
    if (this.player.mode !== 'creative') {
      UI.toast('Flying is only available in Creative mode');
      return;
    }
    this.player.fly = !this.player.fly;
    this.player.vy = 0;
    this.player.fall = 0;
    this.updateFlyButtons();
    UI.toast(this.player.fly ? 'Flight: ON' : 'Flight: OFF');
  },

  toggleMode() {
    if (!this.player) return;
    const next = this.player.mode === 'survival' ? 'creative' : 'survival';
    this.player.mode = next;
    if (next === 'survival') {
      this.player.fly = false;
      this.player.fall = 0;
    } else {
      this.player.health = 20;
      this.player.hunger = 20;
      if (this.player.hotbar.every(x => !x)) this.player.hotbar = HOTBAR_DEFAULT.slice();
    }
    UI.setMode(next);
    this.updateFlyButtons();
    UI.refreshHotbar();
    UI.toast('Game Mode: ' + (next === 'creative' ? 'Creative' : 'Survival'));
  },

  pause() {
    if (this.state !== 'play') return;
    this.setState('pause');
    this.resetInputs();
    this.exitLock();
    this.save(true);
    UI.showPause();
  },

  resume() {
    if (this.state !== 'pause' && this.state !== 'inv') return;
    this.setState('play');
    UI.showGame();
    this.updateFlyButtons();
    this.requestLock();
  },

  openInv(tab) {
    if (this.state !== 'play') return;
    this.setState('inv');
    this.resetInputs();
    this.exitLock();
    UI.showInventory(tab || 'items');
  },

  openCraft() {
    this.openInv('craft');
  },

  closeInv() {
    if (this.state !== 'inv') return;
    this.setState('play');
    UI.hideInventory();
    this.updateFlyButtons();
    this.requestLock();
  },

  respawn() {
    if (!this.player || !this.world) return;
    const sp = this.world.spawn || this.world.findSpawn();
    this.player.respawn(sp);
    this.setState('play');
    UI.hideDead();
    UI.showGame();
    UI.refreshHotbar();
    this.requestLock();
  },

  toMenu() {
    this.save(true);
    this.setState('menu');
    this.resetInputs();
    this.exitLock();
    this.disposeWorld();
    this.world = null;
    this.player = null;
    UI.showMenu();
  },

  exitLock() {
    if (document.pointerLockElement && document.exitPointerLock) {
      try { document.exitPointerLock(); } catch (e) {}
    }
  },

  resetInputs() {
    this.keys = Object.create(null);
    this.breaking = false;
    this.placing = false;
    this.sprintLatch = false;
    this.breakProgress = 0;
    UI.setBreak(0);
    this.joy.id = null;
    this.joy.dx = 0;
    this.joy.dy = 0;
    this.look.id = null;
    this.tBtns.jump = false;
    this.tBtns.down = false;
    if (UI.el.joystick) UI.el.joystick.classList.add('hidden');
  },

  bindInput() {
    const gl = document.getElementById('gl');
    const game = document.getElementById('game');

    gl.addEventListener('contextmenu', e => e.preventDefault());
    game.addEventListener('contextmenu', e => e.preventDefault());

    gl.addEventListener('mousedown', e => {
      if (this.state !== 'play' || performance.now() - this.lastTouchAt < 600) return;
      SFX.ensure();
      if (document.pointerLockElement !== gl) this.requestLock();
      if (e.button === 0) {
        if (this.player && this.player.tryAttackMob()) {
          this.creativeBreakCd = 0.22;
        } else {
          this.breaking = true;
          this.creativeBreakCd = 0;
        }
        if (document.pointerLockElement !== gl && this.look.id === null) {
          this.look.id = 'mouse';
          this.look.lx = e.clientX;
          this.look.ly = e.clientY;
        }
      } else if (e.button === 2) {
        this.placing = true;
        if (this.player) this.player.place();
        this.placeCd = 0.25;
      }
    });

    window.addEventListener('mouseup', e => {
      if (e.button === 0) {
        this.breaking = false;
        this.breakProgress = 0;
        UI.setBreak(0);
        if (this.look.id === 'mouse') this.look.id = null;
      } else if (e.button === 2) {
        this.placing = false;
      }
    });

    document.addEventListener('mousemove', e => {
      if (this.state !== 'play' || !this.player) return;
      const ms = 0.0022 * this.sens;
      if (document.pointerLockElement === gl) {
        this.player.yaw += e.movementX * ms;
        this.player.pitch = Math.max(-1.55, Math.min(1.55, this.player.pitch - e.movementY * ms));
      } else if (this.look.id === 'mouse' && (e.buttons & 1)) {
        const dx = e.clientX - this.look.lx;
        const dy = e.clientY - this.look.ly;
        this.look.lx = e.clientX;
        this.look.ly = e.clientY;
        this.player.yaw += dx * ms * 1.4;
        this.player.pitch = Math.max(-1.55, Math.min(1.55, this.player.pitch - dy * ms * 1.4));
      }
    });

    window.addEventListener('wheel', e => {
      if (this.state !== 'play' || !this.player) return;
      const dir = e.deltaY > 0 ? 1 : -1;
      this.player.sel = (this.player.sel + dir + 9) % 9;
      UI.refreshHotbar();
      UI.showItemName(this.player.selectedBlock());
    }, { passive: true });

    window.addEventListener('keydown', e => {
      if (e.code === 'F3') {
        e.preventDefault();
        if (this.state === 'play') UI.toggleDebug();
        return;
      }
      if (this.state === 'play') {
        if (e.code === 'KeyE') { e.preventDefault(); this.openInv('items'); return; }
        if (e.code === 'KeyC') { e.preventDefault(); this.openInv('craft'); return; }
        if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); this.pause(); return; }
        if (e.code === 'KeyF') { e.preventDefault(); this.toggleFly(); return; }
        if (e.code === 'KeyM') {
          e.preventDefault();
          const m = SFX.toggle();
          const sb = document.getElementById('btn-sound');
          if (sb) sb.textContent = m ? '🔇' : '🔊';
          UI.toast(m ? 'Sound: OFF' : 'Sound: ON');
          return;
        }
        if (e.code === 'KeyW' && !e.repeat) {
          const now = performance.now();
          if (now - this.lastWTap < 270) this.sprintLatch = true;
          this.lastWTap = now;
        }
        if (e.code === 'Space' && !e.repeat && this.player && this.player.mode === 'creative') {
          const now = performance.now();
          if (now - this.lastSpaceTap < 280) {
            this.toggleFly();
            this.lastSpaceTap = 0;
          } else {
            this.lastSpaceTap = now;
          }
        }
        if (e.code.startsWith('Digit')) {
          const n = parseInt(e.code.slice(5), 10);
          if (n >= 1 && n <= 9 && this.player) {
            this.player.sel = n - 1;
            UI.refreshHotbar();
            UI.showItemName(this.player.selectedBlock());
          }
        }
      } else if (this.state === 'inv') {
        if (e.code === 'KeyE' || e.code === 'Escape') { e.preventDefault(); this.closeInv(); return; }
      } else if (this.state === 'pause') {
        if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); this.resume(); return; }
      } else if (this.state === 'settings') {
        if (e.code === 'Escape') { e.preventDefault(); this.closeSettings(); return; }
      }
      this.keys[e.code] = true;
    });

    window.addEventListener('keyup', e => {
      this.keys[e.code] = false;
      if (e.code === 'KeyW') this.sprintLatch = false;
    });

    // Przyciski dotykowe (iOS + Android)
    const holdBtn = (id, onDown, onUp) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('pointerdown', e => {
        e.preventDefault(); e.stopPropagation();
        SFX.ensure();
        onDown(e);
      });
      const end = e => { e.preventDefault(); e.stopPropagation(); if (onUp) onUp(e); };
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
    };

    holdBtn('btn-jump', () => {
      this.tBtns.jump = true;
      if (this.player && this.player.mode === 'creative') {
        const now = performance.now();
        if (now - this.lastJumpTap < 280) {
          this.toggleFly();
          this.lastJumpTap = 0;
        } else {
          this.lastJumpTap = now;
        }
      }
    }, () => { this.tBtns.jump = false; });

    holdBtn('btn-down', () => { this.tBtns.down = true; }, () => { this.tBtns.down = false; });

    holdBtn('btn-break', () => {
      if (this.player && this.player.tryAttackMob()) {
        this.creativeBreakCd = 0.24;
      } else {
        this.breaking = true;
        this.creativeBreakCd = 0;
      }
    }, () => {
      this.breaking = false;
      this.breakProgress = 0;
      UI.setBreak(0);
    });

    holdBtn('btn-place', () => {
      this.placing = true;
      this.placeCd = 0.28;
      if (this.player) this.player.place();
    }, () => {
      this.placing = false;
    });

    const flyBtn = document.getElementById('btn-fly');
    if (flyBtn) {
      flyBtn.addEventListener('pointerdown', e => {
        e.preventDefault(); e.stopPropagation();
        SFX.ensure(); SFX.click();
        this.toggleFly();
      });
    }

    // Joystick + rozglądanie na ekranie (iOS / Android)
    game.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch') {
        this.lastTouchAt = performance.now();
        if (UI.touchMode === 'auto' && !UI.touch && this.state === 'play') {
          UI.touch = true;
          UI.el.touch.classList.remove('hidden');
          this.updateFlyButtons();
        }
      }
      if (this.state !== 'play') return;
      if (e.pointerType === 'mouse' && !UI.touch) return;
      if (e.target.closest('button, #hotbar, #top-right, .screen')) return;
      SFX.ensure();
      const w = window.innerWidth;
      if (e.clientX < w * 0.45 && this.joy.id === null) {
        this.joy.id = e.pointerId;
        this.joy.sx = e.clientX;
        this.joy.sy = e.clientY;
        this.joy.dx = 0;
        this.joy.dy = 0;
        UI.el.joystick.style.left = e.clientX + 'px';
        UI.el.joystick.style.top = e.clientY + 'px';
        UI.el.stick.style.transform = 'translate(0px, 0px)';
        UI.el.joystick.classList.remove('hidden');
      } else if (this.look.id === null) {
        this.look.id = e.pointerId;
        this.look.lx = e.clientX;
        this.look.ly = e.clientY;
      }
    });

    window.addEventListener('pointermove', e => {
      if (this.state !== 'play') return;
      if (e.pointerId === this.joy.id) {
        let dx = e.clientX - this.joy.sx;
        let dy = e.clientY - this.joy.sy;
        const maxR = 46;
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) { dx = dx / dist * maxR; dy = dy / dist * maxR; }
        this.joy.dx = dx / maxR;
        this.joy.dy = dy / maxR;
        UI.el.stick.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      } else if (e.pointerId === this.look.id && this.player) {
        const dx = e.clientX - this.look.lx;
        const dy = e.clientY - this.look.ly;
        this.look.lx = e.clientX;
        this.look.ly = e.clientY;
        const ts = 0.0046 * this.sens;
        this.player.yaw += dx * ts;
        this.player.pitch = Math.max(-1.55, Math.min(1.55, this.player.pitch - dy * ts));
      }
    });

    const endPtr = e => {
      if (e.pointerId === this.joy.id) {
        this.joy.id = null;
        this.joy.dx = 0;
        this.joy.dy = 0;
        UI.el.joystick.classList.add('hidden');
      }
      if (e.pointerId === this.look.id) {
        this.look.id = null;
      }
    };
    window.addEventListener('pointerup', endPtr);
    window.addEventListener('pointercancel', endPtr);

    const hotbar = document.getElementById('hotbar');
    if (hotbar) {
      let hbHold = 0;
      hotbar.addEventListener('pointerdown', () => {
        clearTimeout(hbHold);
        hbHold = setTimeout(() => { if (this.state === 'play') this.openInv('items'); }, 480);
      });
      const clr = () => clearTimeout(hbHold);
      hotbar.addEventListener('pointerup', clr);
      hotbar.addEventListener('pointercancel', clr);
    }
  },

  readInput() {
    const k = this.keys;
    const jx = this.joy.dx, jy = this.joy.dy;
    const fwd = !!(k.KeyW || k.ArrowUp || jy < -0.22);
    const back = !!(k.KeyS || k.ArrowDown || jy > 0.22);
    const left = !!(k.KeyA || k.ArrowLeft || jx < -0.25);
    const right = !!(k.KeyD || k.ArrowRight || jx > 0.25);
    const jump = !!(k.Space || this.tBtns.jump);
    const sneak = !!(k.ShiftLeft || k.ShiftRight || this.tBtns.down);
    const sprint = !!(k.ControlLeft || k.ControlRight || this.sprintLatch || jy < -0.82);
    return { fwd, back, left, right, jump, sneak, sprint };
  },

  handleActions(dt) {
    const p = this.player;
    if (!p) return;

    if (this.placing) {
      this.placeCd -= dt;
      if (this.placeCd <= 0) {
        p.place();
        this.placeCd = 0.24;
      }
    }

    if (this.breaking && p.target) {
      const t = p.target;
      const key = `${t.x},${t.y},${t.z}`;
      if (key !== this.breakTargetKey) {
        this.breakTargetKey = key;
        this.breakProgress = 0;
      }
      const b = BLOCKS[t.id];
      if (!b || b.hard === Infinity) {
        this.breakProgress = 0;
        UI.setBreak(0);
      } else if (p.mode === 'creative') {
        this.creativeBreakCd -= dt;
        if (this.creativeBreakCd <= 0) {
          p.breakTarget();
          this.creativeBreakCd = 0.18;
          this.breakTargetKey = '';
        }
        UI.setBreak(0);
      } else {
        const spd = p.mineSpeed(t.id);
        this.breakProgress += (dt * spd) / b.hard;
        if (Math.random() < dt * 10) R.swing = Math.max(R.swing, 0.55);
        UI.setBreak(Math.min(1, this.breakProgress));
        if (this.breakProgress >= 1) {
          p.breakTarget();
          this.breakProgress = 0;
          this.breakTargetKey = '';
          UI.setBreak(0);
        }
      }
    } else {
      if (this.breakProgress > 0) {
        this.breakProgress = 0;
        UI.setBreak(0);
      }
      this.breakTargetKey = '';
    }
  },

  streamChunks() {
    const w = this.world, p = this.player;
    if (!w || !p) return;
    const pcx = Math.floor(p.x) >> 4;
    const pcz = Math.floor(p.z) >> 4;
    const genRad = R.drawDist + 1;

    let bestGen = null, bestGenD = Infinity;
    for (let dx = -genRad; dx <= genRad; dx++) {
      for (let dz = -genRad; dz <= genRad; dz++) {
        const d2 = dx * dx + dz * dz;
        if (d2 > genRad * genRad + 2) continue;
        const cx = pcx + dx, cz = pcz + dz;
        const ex = w.getChunk(cx, cz, false);
        if (!ex) {
          if (d2 < bestGenD) { bestGenD = d2; bestGen = [cx, cz]; }
        } else if (ex.dirty && !ex.empty) {
          w.dirty.add(w.key(cx, cz));
        }
      }
    }
    if (bestGen) {
      const c = w.getChunk(bestGen[0], bestGen[1], true);
      w.dirty.add(w.key(c.cx, c.cz));
    }

    for (let step = 0; step < 2; step++) {
      let bestKey = null, bestD = Infinity;
      for (const k of w.dirty) {
        const c = w.chunks.get(k);
        if (!c) { w.dirty.delete(k); continue; }
        const dx = c.cx - pcx, dz = c.cz - pcz;
        const d2 = dx * dx + dz * dz;
        if (d2 <= R.drawDist * R.drawDist + 5 && d2 < bestD) {
          bestD = d2;
          bestKey = k;
        }
      }
      if (!bestKey) break;
      w.dirty.delete(bestKey);
      const c = w.chunks.get(bestKey);
      if (c) R.buildChunk(w, c);
    }

    if (w.chunks.size > 170) {
      const dropD = (R.drawDist + 4) * (R.drawDist + 4);
      const gl = R.gl;
      for (const [k, c] of w.chunks) {
        const dx = c.cx - pcx, dz = c.cz - pcz;
        if (dx * dx + dz * dz > dropD) {
          if (c.mesh) { gl.deleteBuffer(c.mesh.vbo); gl.deleteBuffer(c.mesh.ibo); }
          if (c.trans) { gl.deleteBuffer(c.trans.vbo); gl.deleteBuffer(c.trans.ibo); }
          w.chunks.delete(k);
          w.dirty.delete(k);
        }
      }
    }
  },

  loop(ts) {
    requestAnimationFrame(t => this.loop(t));
    if (!this.lastTs) { this.lastTs = ts; return; }
    const rawDt = Math.min(0.1, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    this.fps = this.fps * 0.9 + (1 / rawDt) * 0.1;

    if (this.state === 'play' && this.world && this.player) {
      const dt = Math.min(0.05, rawDt);
      this.worldTime = (this.worldTime + dt / 480) % 1;
      Sky.update(this.worldTime);

      const input = this.readInput();
      this.player.update(dt, input);
      this.handleActions(dt);
      if (typeof Mobs !== 'undefined') Mobs.update(dt, this.world, this.player, this.worldTime);
      this.streamChunks();
      R.drawWorld(this.world, this.player, dt, this.breakProgress);
      UI.updateHUD(this.player, this.fps, `Chunks: ${this.world.chunks.size}`);

      this.autosaveTimer += dt;
      if (this.autosaveTimer >= 25) {
        this.autosaveTimer = 0;
        this.save(true);
      }
    } else if ((this.state === 'pause' || this.state === 'inv' || this.state === 'dead' || this.state === 'settings') && this.world && this.player) {
      R.drawWorld(this.world, this.player, 0, 0);
    }
  }
};

window.addEventListener('DOMContentLoaded', () => {
  try {
    Main.init();
  } catch (err) {
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:16px;z-index:9999;background:#180b0b;color:#ffd0d0;border:2px solid #f55;padding:16px;font:14px monospace;overflow:auto';
    box.textContent = 'Init error: ' + (err && err.stack ? err.stack : err);
    document.body.appendChild(box);
  }
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
});
