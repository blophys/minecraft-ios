'use strict';
const UI = {
  el: {}, handlers: {}, slots: [], invCells: [], iconCache: {},
  lastHealth: -1, lastHunger: -1, lastAir: -1, lastSel: -1,
  menuMode: 'survival', touch: false, touchMode: 'auto', debug: false,
  hudTimer: 0, toastTimer: 0, hintTimer: 0, itemTimer: 0, invTab: 'items',

  init(handlers) {
    this.handlers = handlers || {};
    const $ = id => document.getElementById(id);
    this.el = {
      hud: $('hud'), menu: $('menu'), loading: $('loading'), pause: $('pause'),
      inventory: $('inventory'), settings: $('settings'), dead: $('dead'),
      hearts: $('hearts'), hunger: $('hunger'), air: $('air'), underwater: $('underwater'),
      hotbar: $('hotbar'), itemName: $('item-name'), toast: $('toast'), debug: $('debug'),
      breakbar: $('breakbar'), breakfill: document.querySelector('#breakbar i'), damage: $('damage'),
      loadbar: $('loadbar'), loadtext: $('loadtext'), seed: $('seed'), modeTag: $('mode-tag'),
      invGrid: $('inv-grid'), craftList: $('craft-list'), invTip: $('inv-tip'),
      tabItems: $('tab-items'), tabCraft: $('tab-craft'),
      touch: $('touch'), joystick: $('joystick'), stick: $('stick'),
      hint: $('hint'), deadInfo: $('dead-info'), pauseMode: $('btn-pause-mode'),
      btnContinue: $('btn-continue'), btnExit: $('btn-exit'),
      btnFly: $('btn-fly'), btnDown: $('btn-down'),
      bossbar: $('bossbar'), bossName: $('boss-name'), bossFill: $('boss-fill'),
      pauseDim: $('btn-pause-dim'),
      setDist: $('set-dist'), valDist: $('val-dist'),
      setSens: $('set-sens'), valSens: $('val-sens'),
      setAo: $('set-ao'), setAutojump: $('set-autojump'), setTouch: $('set-touch')
    };

    this.detectTouch();

    // serca, głód, powietrze
    let hs = '', fs = '', as = '';
    for (let i = 0; i < 10; i++) { hs += '<span>♥</span>'; fs += '<span>🍗</span>'; as += '<span>●</span>'; }
    this.el.hearts.innerHTML = hs;
    this.el.hunger.innerHTML = fs;
    this.el.air.innerHTML = as;
    this.heartEls = Array.from(this.el.hearts.children);
    this.hungerEls = Array.from(this.el.hunger.children);
    this.airEls = Array.from(this.el.air.children);

    // hotbar
    for (let i = 0; i < 9; i++) {
      const d = document.createElement('div');
      d.className = 'slot';
      d.innerHTML = `<span class="key">${i + 1}</span><canvas width="64" height="64"></canvas><span class="cnt"></span>`;
      d.addEventListener('pointerdown', e => {
        e.preventDefault(); e.stopPropagation();
        if (this.handlers.selectSlot) this.handlers.selectSlot(i);
        SFX.click();
      });
      this.el.hotbar.appendChild(d);
      this.slots.push({ el: d, cv: d.querySelector('canvas'), cnt: d.querySelector('.cnt'), id: -1 });
    }

    // ekwipunek (bloki + przedmioty)
    const allIds = [];
    for (let id = 1; id < BLOCKS.length; id++) {
      if (BLOCKS[id] && !BLOCKS[id].cloud) allIds.push(id);
    }
    for (const id of allIds) {
      const d = document.createElement('div');
      d.className = 'inv-cell';
      const cv = document.createElement('canvas'); cv.width = cv.height = 64;
      const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = BLOCKS[id].name;
      const ct = document.createElement('div'); ct.className = 'ct';
      d.appendChild(cv); d.appendChild(nm); d.appendChild(ct);
      d.addEventListener('pointerdown', e => {
        e.preventDefault(); e.stopPropagation();
        if (this.handlers.pickBlock) this.handlers.pickBlock(id);
        SFX.click();
      });
      this.el.invGrid.appendChild(d);
      this.invCells.push({ el: d, cv, ct, id, drawn: false });
    }

    // przyciski
    const bind = (id, fn) => {
      const e = $(id); if (!e) return;
      e.addEventListener('pointerdown', ev => ev.stopPropagation());
      e.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); SFX.ensure(); SFX.click(); fn(); });
    };
    bind('btn-play', () => this.handlers.play && this.handlers.play(false));
    bind('btn-continue', () => this.handlers.play && this.handlers.play(true));
    bind('btn-new', () => this.handlers.newWorld && this.handlers.newWorld());
    bind('btn-dice', () => { this.el.seed.value = String(Math.floor(Math.random() * 999999999)); });
    bind('btn-resume', () => this.handlers.resume && this.handlers.resume());
    bind('btn-save', () => this.handlers.save && this.handlers.save());
    bind('btn-pause-mode', () => this.handlers.toggleMode && this.handlers.toggleMode());
    bind('btn-pause-dim', () => this.handlers.cycleDim && this.handlers.cycleDim());
    bind('btn-tomenu', () => this.handlers.toMenu && this.handlers.toMenu());
    bind('btn-exit', () => this.handlers.exit && this.handlers.exit());
    bind('btn-respawn', () => this.handlers.respawn && this.handlers.respawn());
    bind('btn-dead-menu', () => this.handlers.toMenu && this.handlers.toMenu());
    bind('btn-inv-close', () => this.handlers.closeInv && this.handlers.closeInv());
    bind('btn-inv-hud', () => this.handlers.openInv && this.handlers.openInv());
    bind('btn-menu', () => this.handlers.pause && this.handlers.pause());
    bind('btn-menu-settings', () => this.handlers.openSettings && this.handlers.openSettings());
    bind('btn-pause-settings', () => this.handlers.openSettings && this.handlers.openSettings());
    bind('btn-settings-hud', () => this.handlers.openSettings && this.handlers.openSettings());
    bind('btn-set-close', () => this.handlers.closeSettings && this.handlers.closeSettings());
    bind('btn-set-done', () => this.handlers.closeSettings && this.handlers.closeSettings());
    bind('tab-items', () => this.setInvTab('items'));
    bind('tab-craft', () => this.setInvTab('craft'));
    bind('btn-sound', () => {
      const m = SFX.toggle();
      $('btn-sound').textContent = m ? '🔇' : '🔊';
      this.toast(m ? 'Sound: OFF' : 'Sound: ON');
    });

    const splashes = [
      'Now in WebGL!', '100% Blocky!', 'Watch out for Creepers!',
      'iOS, Android & PC!', 'Dig straight down? Maybe not!',
      'Smooth Lighting!', 'Craft, Build, Survive!'
    ];
    const spEl = $('splash');
    if (spEl) spEl.textContent = splashes[Math.floor(Math.random() * splashes.length)];

    // ustawienia
    if (this.el.setDist) {
      this.el.setDist.addEventListener('input', () => {
        this.el.valDist.textContent = this.el.setDist.value;
        if (this.handlers.onSettings) this.handlers.onSettings();
      });
    }
    if (this.el.setSens) {
      this.el.setSens.addEventListener('input', () => {
        this.el.valSens.textContent = Number(this.el.setSens.value).toFixed(1) + 'x';
        if (this.handlers.onSettings) this.handlers.onSettings();
      });
    }
    if (this.el.setAo) this.el.setAo.addEventListener('change', () => this.handlers.onSettings && this.handlers.onSettings());
    if (this.el.setAutojump) this.el.setAutojump.addEventListener('change', () => this.handlers.onSettings && this.handlers.onSettings());
    if (this.el.setTouch) this.el.setTouch.addEventListener('change', () => {
      this.touchMode = this.el.setTouch.value;
      this.detectTouch();
      if (this.handlers.onSettings) this.handlers.onSettings();
    });

    document.querySelectorAll('.mode').forEach(b => {
      b.addEventListener('click', () => {
        SFX.click();
        this.menuMode = b.dataset.mode;
        document.querySelectorAll('.mode').forEach(x => x.classList.toggle('on', x === b));
      });
    });

    this.el.seed.value = String(Math.floor(Math.random() * 999999999));
  },

  detectTouch() {
    if (this.touchMode === 'on') this.touch = true;
    else if (this.touchMode === 'off') this.touch = false;
    else {
      const uaMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
      const hasTouch = navigator.maxTouchPoints > 1;
      const fine = window.matchMedia && matchMedia('(pointer: fine)').matches;
      const coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
      this.touch = !!(uaMobile || (hasTouch && (!fine || /Macintosh/i.test(navigator.userAgent || ''))) || (coarse && !fine));
    }
  },

  setSeed(v) { this.el.seed.value = String(v); },
  seedValue() {
    const v = (this.el.seed.value || '').trim();
    if (!v) return { str: '0', num: 0 };
    let h = 0;
    if (/^-?\d+$/.test(v)) h = (parseInt(v, 10) | 0);
    else { for (let i = 0; i < v.length; i++) h = (Math.imul(h, 31) + v.charCodeAt(i)) | 0; }
    return { str: v, num: h };
  },
  mode() { return this.menuMode; },
  setMode(mode) {
    this.menuMode = mode;
    const isC = mode === 'creative';
    const dim = (typeof Main !== 'undefined' && Main.world) ? Main.world.dim : 'overworld';
    const dimLabel = dim === 'nether' ? 'THE NETHER' : (dim === 'end' ? 'THE END' : 'OVERWORLD');
    this.el.modeTag.textContent = (isC ? 'CREATIVE' : 'SURVIVAL') + ' • ' + dimLabel;
    this.el.pauseMode.textContent = 'Game Mode: ' + (isC ? 'Creative' : 'Survival');
    if (this.el.pauseDim) {
      const nextDim = dim === 'overworld' ? 'The Nether' : (dim === 'nether' ? 'The End' : 'Overworld');
      this.el.pauseDim.textContent = 'Travel to: ' + nextDim;
    }
    this.el.hearts.classList.toggle('hidden', isC);
    this.el.hunger.classList.toggle('hidden', isC);
    if (!isC) this.el.air.classList.add('hidden');
    if (this.el.btnFly) this.el.btnFly.classList.toggle('hidden', !isC);
    if (this.el.btnDown && !isC) this.el.btnDown.classList.add('hidden');
    document.querySelectorAll('.mode').forEach(x => x.classList.toggle('on', x.dataset.mode === mode));
    if (this.el.btnExit) this.el.btnExit.classList.toggle('hidden', !(window.Android && window.Android.exitApp));
  },
  hideAllScreens() {
    for (const k of ['menu', 'loading', 'pause', 'inventory', 'settings', 'dead']) {
      if (this.el[k]) this.el[k].classList.add('hidden');
    }
  },
  showMenu() {
    this.hideAllScreens(); this.el.menu.classList.remove('hidden');
    this.el.hud.classList.add('hidden'); this.el.touch.classList.add('hidden'); this.el.joystick.classList.add('hidden');
    Sky.drawMenu();
  },
  showLoading() {
    this.hideAllScreens(); this.el.loading.classList.remove('hidden');
    this.el.hud.classList.add('hidden'); this.el.touch.classList.add('hidden'); this.el.joystick.classList.add('hidden');
    this.setLoading(0, 'Generating chunks…');
  },
  setLoading(pct, text) {
    this.el.loadbar.style.width = Math.max(0, Math.min(100, pct)) + '%';
    if (text) this.el.loadtext.textContent = text;
  },
  showGame() {
    this.hideAllScreens();
    this.el.hud.classList.remove('hidden');
    this.el.touch.classList.toggle('hidden', !this.touch);
    this.el.hint.classList.toggle('off', !this.touch);
    this.hintTimer = 6;
  },
  showPause() {
    this.hideAllScreens();
    this.el.pause.classList.remove('hidden');
    this.el.hud.classList.add('hidden'); this.el.touch.classList.add('hidden');
    this.el.btnExit.classList.toggle('hidden', !(window.Android && window.Android.exitApp));
  },
  showSettings() {
    this.hideAllScreens();
    this.el.settings.classList.remove('hidden');
    this.el.hud.classList.add('hidden'); this.el.touch.classList.add('hidden');
  },
  setInvTab(tab) {
    this.invTab = tab;
    this.el.tabItems.classList.toggle('on', tab === 'items');
    this.el.tabCraft.classList.toggle('on', tab === 'craft');
    this.el.invGrid.classList.toggle('hidden', tab !== 'items');
    this.el.craftList.classList.toggle('hidden', tab !== 'craft');
    this.el.invTip.textContent = tab === 'items'
      ? 'Click an item to move it to your active hotbar slot.'
      : 'Craft tools, torches, crafting table, furnace, bed, TNT and blocks!';
    if (tab === 'craft') this.refreshCraft();
    else this.refreshInv();
  },
  showInventory(tab) {
    this.hideAllScreens();
    this.el.inventory.classList.remove('hidden');
    this.el.hud.classList.add('hidden'); this.el.touch.classList.add('hidden');
    this.setInvTab(tab || 'items');
  },
  hideInventory() {
    this.el.inventory.classList.add('hidden');
    this.el.hud.classList.remove('hidden');
    this.el.touch.classList.toggle('hidden', !this.touch);
  },
  showDead(reason) {
    this.hideAllScreens();
    this.el.deadInfo.textContent = reason || 'You died.';
    this.el.dead.classList.remove('hidden');
    this.el.hud.classList.add('hidden'); this.el.touch.classList.add('hidden');
  },
  onDeath(reason) {
    this.showDead(reason);
    if (this.handlers.onDeath) this.handlers.onDeath(reason);
  },
  hideDead() { this.el.dead.classList.add('hidden'); },
  icon(id) {
    if (!this.iconCache[id]) this.iconCache[id] = makeIconCanvas(id, 64);
    return this.iconCache[id];
  },
  showItemName(id) {
    const b = BLOCKS[id];
    if (!b || !this.el.itemName) return;
    this.el.itemName.textContent = b.name;
    this.el.itemName.classList.add('on');
    clearTimeout(this.itemTimer);
    this.itemTimer = setTimeout(() => this.el.itemName.classList.remove('on'), 1800);
  },
  refreshHotbar() {
    const p = this.handlers.player && this.handlers.player();
    if (!p) return;
    for (let i = 0; i < 9; i++) {
      const s = this.slots[i];
      let id = p.hotbar[i] || 0;
      const cnt = id ? (p.inv.get(id) || 0) : 0;
      if (p.mode === 'survival' && cnt <= 0) id = 0;
      s.el.classList.toggle('on', i === p.sel);
      if (s.id !== id) {
        s.id = id;
        const c = s.cv.getContext('2d'); c.clearRect(0, 0, 64, 64);
        if (id) c.drawImage(this.icon(id), 0, 0);
      }
      s.cnt.textContent = (p.mode === 'creative' || !id) ? '' : String(cnt);
      s.el.style.opacity = '1';
    }
  },
  refreshInv() {
    const p = this.handlers.player && this.handlers.player();
    let visibleCount = 0;
    for (const c of this.invCells) {
      const n = p ? p.count(c.id) : 0;
      const show = !p || p.mode === 'creative' || n > 0;
      c.el.style.display = show ? '' : 'none';
      if (!show) continue;
      visibleCount++;
      if (!c.drawn) {
        c.cv.getContext('2d').drawImage(this.icon(c.id), 0, 0);
        c.drawn = true;
      }
      c.ct.textContent = p && p.mode === 'survival' ? String(n) : '';
      c.el.classList.remove('dim');
    }
    if (this.invTab === 'items' && this.el.invTip) {
      this.el.invTip.textContent = (p && p.mode === 'survival' && visibleCount === 0)
        ? 'Your inventory is empty — mine blocks or gather resources in the world!'
        : 'Click an item to move it to your active hotbar slot.';
    }
  },
  refreshCraft() {
    const p = this.handlers.player && this.handlers.player();
    if (!p) return;
    const list = this.el.craftList;
    list.innerHTML = '';
    const hasReq = (req) => req.every(([id, q]) => p.count(id) >= q);
    for (const r of RECIPES) {
      const outB = BLOCKS[r.out];
      if (!outB) continue;
      let activeReq = r.req;
      let ok = p.mode === 'creative' || hasReq(r.req);
      if (!ok && r.altReq && hasReq(r.altReq)) { ok = true; activeReq = r.altReq; }

      const row = document.createElement('div');
      row.className = 'craft-row ' + (ok ? 'ok' : 'no');
      const cv = document.createElement('canvas'); cv.width = cv.height = 64;
      cv.getContext('2d').drawImage(this.icon(r.out), 0, 0);
      const info = document.createElement('div'); info.className = 'craft-info';
      const reqStr = activeReq.map(([id, q]) => `${BLOCKS[id].name} ×${q}`).join(' + ');
      info.innerHTML = `<div class="craft-name">${outB.name}${r.count > 1 ? ' ×' + r.count : ''}</div><div class="craft-req">${reqStr}</div>`;
      const btn = document.createElement('button'); btn.className = 'craft-btn'; btn.textContent = 'CRAFT';
      btn.addEventListener('click', ev => {
        ev.preventDefault(); ev.stopPropagation();
        if (!ok) { SFX.click(); this.toast('Not enough materials!'); return; }
        if (p.mode === 'survival') {
          for (const [id, q] of activeReq) p.addBlock(id, -q);
          p.addBlock(r.out, r.count);
        }
        if (!p.hotbar.includes(r.out)) {
          const emptyIdx = p.hotbar.findIndex(hid => p.count(hid) <= 0);
          p.hotbar[emptyIdx !== -1 ? emptyIdx : p.sel] = r.out;
          if (emptyIdx !== -1) p.sel = emptyIdx;
        } else {
          p.sel = p.hotbar.indexOf(r.out);
        }
        SFX.craft();
        this.toast(`Crafted: ${outB.name} ×${r.count}`);
        this.refreshHotbar();
        this.refreshCraft();
      });
      row.appendChild(cv); row.appendChild(info); row.appendChild(btn);
      list.appendChild(row);
    }
  },
  updateHUD(p, fps, extra) {
    const h = Math.ceil(p.health);
    if (h !== this.lastHealth) {
      this.lastHealth = h;
      for (let i = 0; i < 10; i++) {
        const v = h - i * 2;
        this.heartEls[i].className = v >= 2 ? 'on' : (v === 1 ? 'half' : '');
      }
    }
    const hg = Math.ceil(p.hunger);
    if (hg !== this.lastHunger) {
      this.lastHunger = hg;
      for (let i = 0; i < 10; i++) {
        const v = hg - i * 2;
        this.hungerEls[i].className = v >= 2 ? 'on' : (v === 1 ? 'half' : '');
      }
    }
    const showAir = p.mode === 'survival' && (p.air < 10 || p.wasEyeWater);
    this.el.air.classList.toggle('hidden', !showAir);
    if (showAir && p.air !== this.lastAir) {
      this.lastAir = p.air;
      for (let i = 0; i < 10; i++) this.airEls[i].className = i < p.air ? 'on' : '';
    }
    if (this.el.underwater) this.el.underwater.classList.toggle('on', !!p.wasEyeWater);

    // Boss bar (Ender Dragon)
    const boss = (typeof Mobs !== 'undefined') ? Mobs.getBoss() : null;
    if (this.el.bossbar) {
      this.el.bossbar.classList.toggle('hidden', !boss);
      if (boss && this.el.bossFill) {
        this.el.bossFill.style.width = Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100)) + '%';
      }
    }

    if (p.sel !== this.lastSel) {
      this.lastSel = p.sel;
      this.refreshHotbar();
      this.showItemName(p.selectedBlock());
    }
    this.hudTimer -= 1;
    if (this.hudTimer <= 0) { this.hudTimer = 8; this.refreshHotbar(); }
    if (this.debug) {
      const t = Main.worldTime || 0;
      const hh = Math.floor(t * 24), mm = Math.floor((t * 24 % 1) * 60);
      const biNames = ['Plains', 'Desert', 'Snowy Taiga', 'Birch Forest'];
      const bi = Main.world ? biNames[Main.world.biome(Math.floor(p.x), Math.floor(p.z))] : '-';
      this.el.debug.textContent =
        `Minecraft WebGL  ${fps.toFixed(0)} FPS\n` +
        `XYZ: ${p.x.toFixed(2)} / ${p.y.toFixed(2)} / ${p.z.toFixed(2)}\n` +
        `Chunk: ${Math.floor(p.x / 16)}, ${Math.floor(p.z / 16)}  Biome: ${bi}  Time: ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}\n` +
        `Seed: ${Main.seedStr}  Entities: ${typeof Mobs !== 'undefined' ? Mobs.list.length : 0}  Edits: ${Main.world ? Main.world.editCount : 0}\n` +
        (extra || '');
    }
    if (this.hintTimer > 0) {
      this.hintTimer -= 1 / 60;
      if (this.hintTimer <= 0) this.el.hint.classList.add('off');
    }
  },
  setBreak(v) {
    this.el.breakbar.classList.toggle('on', v > 0.01);
    this.el.breakfill.style.width = Math.round(v * 100) + '%';
  },
  toast(msg, ms) {
    this.el.toast.textContent = msg;
    this.el.toast.classList.add('on');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.el.toast.classList.remove('on'), ms || 2200);
  },
  damageFlash() {
    this.el.damage.classList.add('on');
    clearTimeout(this._dmgT);
    this._dmgT = setTimeout(() => this.el.damage.classList.remove('on'), 170);
  },
  toggleDebug() {
    this.debug = !this.debug;
    this.el.debug.classList.toggle('hidden', !this.debug);
  }
};
