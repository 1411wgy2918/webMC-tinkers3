'use strict';
// ---------------------------------------------------------------------------
// 部件加工台 / 工匠工具站（组装 + 强化）/ 铸台 / 铸盆
// ---------------------------------------------------------------------------
(function (root) {
  const M = root.TC.Materials;
  const T = root.TC.Tables;
  const S = root.TC.Smeltery;

  class PartBuilderScreen extends ContainerScreen {
    constructor(game) {
      super(game, 'crafting_table', 176, 166, '部件加工台');
      this.pattern = null; this.material = null; this.result = null;
      this.slots.push({
        x: 30, y: 17, group: 'container',
        accept: (s) => !!(ITEMS[s.id] && ITEMS[s.id].tcPattern),
        get: () => this.pattern, set: (v) => { this.pattern = v; this.changed(); },
      });
      this.slots.push({
        x: 48, y: 17, group: 'container',
        accept: (s) => !!(ITEMS[s.id] && T.materialOf(ITEMS[s.id].key)),
        get: () => this.material, set: (v) => { this.material = v; this.changed(); },
      });
      this.slots.push({
        x: 124, y: 35, output: true,
        get: () => this.result, set: () => { },
        onTake: () => this.consume(),
      });
      this.addPlayerSlots(84, 142);
    }

    changed() {
      this.result = null;
      if (!this.pattern || !this.material) return;
      const pd = ITEMS[this.pattern.id], md = ITEMS[this.material.id];
      if (!pd || !pd.tcPattern || !md) return;
      const r = T.partBuilder('pattern_' + pd.tcPattern, md.key);
      if (!r) return;
      this.result = { id: item('part_' + r.part), count: 1, dmg: 0, mat: r.mat };
    }

    consume() {
      if (!this.material) return;
      this.material.count--;
      if (this.material.count <= 0) this.material = null;
      this.changed();
    }

    drawExtra(ui) {
      const c = ui.ctx;
      Font.draw(c, '图案', this.x + 22, this.y + 6, '#404040', false);
      Font.draw(c, '材料', this.x + 44, this.y + 6, '#404040', false);
      Font.draw(c, '图案不消耗', this.x + 8, this.y + 62, '#404040', false);
    }
  }

  class TinkerStationScreen extends ContainerScreen {
    constructor(game) {
      super(game, 'crafting_table', 176, 166, '工匠工具站');
      this.mode = 'build';
      this.buildParts = [null, null, null];
      this.upTool = null; this.upMat = null;
      this.result = null;
      this.rebuildSlots();
    }

    rebuildSlots() {
      this.slots = [];
      if (this.mode === 'build') {
        for (let i = 0; i < 3; i++) {
          this.slots.push({
            x: 30 + i * 18, y: 17, group: 'container',
            accept: (s) => !!(ITEMS[s.id] && ITEMS[s.id].tcPart),
            get: () => this.buildParts[i], set: (v) => { this.buildParts[i] = v; this.changed(); },
          });
        }
      } else {
        this.slots.push({
          x: 30, y: 17, group: 'container',
          accept: (s) => !!(ITEMS[s.id] && ITEMS[s.id].tcTool),
          get: () => this.upTool, set: (v) => { this.upTool = v; this.changed(); },
        });
        this.slots.push({
          x: 48, y: 17, group: 'container',
          accept: (s) => !!(ITEMS[s.id] && T.UPGRADES[ITEMS[s.id].key]),
          get: () => this.upMat, set: (v) => { this.upMat = v; this.changed(); },
        });
      }
      this.slots.push({
        x: 124, y: 35, output: true,
        get: () => this.result, set: () => { },
        onTake: () => this.consume(),
      });
      this.addPlayerSlots(84, 142);
    }

    setMode(m) {
      if (m === this.mode) return;
      const ui = this.game.ui;
      for (const s of this.buildParts) if (s) ui.returnStack(s);
      if (this.upTool) ui.returnStack(this.upTool);
      if (this.upMat) ui.returnStack(this.upMat);
      this.buildParts = [null, null, null]; this.upTool = null; this.upMat = null; this.result = null;
      this.mode = m;
      this.rebuildSlots();
      this.changed();
    }

    changed() {
      this.result = null;
      if (this.mode === 'build') {
        const list = [];
        for (const s of this.buildParts) {
          if (!s) continue;
          TC.Tools.hydrate(s);
          const d = ITEMS[s.id];
          if (!d || !d.tcPart || !s.mat) return;
          list.push({ type: d.tcPart, mat: s.mat });
        }
        if (list.length !== 3) return;
        const r = T.combine(list);
        if (!r) return;
        this.result = {
          id: item('tc_' + r.toolType), count: 1, dmg: 0,
          tc: { v: 1, type: r.toolType, parts: r.parts, stats: r.stats, mods: [] },
        };
      } else {
        if (!this.upTool || !this.upMat) return;
        TC.Tools.hydrate(this.upTool);
        if (!this.upTool.tc) return;
        const key = ITEMS[this.upMat.id].key;
        const dmg = this.upTool.dmg || 0;
        const rep = T.repairAmount(this.upTool.tc, key);
        if (rep > 0 && dmg > 0) {
          this.result = { id: this.upTool.id, count: 1, dmg: Math.max(0, dmg - rep), tc: this.upTool.tc };
          return;
        }
        const tc = T.applyUpgrade(this.upTool.tc, key);
        if (!tc) return;
        this.result = { id: this.upTool.id, count: 1, dmg, tc };
      }
    }

    consume() {
      if (this.mode === 'build') {
        for (let i = 0; i < 3; i++) {
          const s = this.buildParts[i];
          if (!s) continue;
          s.count--;
          if (s.count <= 0) this.buildParts[i] = null;
        }
      } else {
        this.upTool = null;
        if (this.upMat) { this.upMat.count--; if (this.upMat.count <= 0) this.upMat = null; }
      }
      this.changed();
    }

    layout() {
      super.layout();
      this.modeBtn = { x: this.x + 96, y: this.y + 56, w: 72, h: 16 };
    }

    drawExtra(ui) {
      const c = ui.ctx;
      const b = this.modeBtn;
      ui.nine(ui.hit(b) ? 'button_hl' : 'button', b.x, b.y, b.w, b.h, 3);
      Font.center(c, this.mode === 'build' ? '组装' : '强化', b.x + b.w / 2, b.y + 4, '#FFFFFF');
      if (this.mode === 'build') {
        Font.draw(c, '头部', this.x + 24, this.y + 6, '#404040', false);
        Font.draw(c, '手柄', this.x + 42, this.y + 6, '#404040', false);
        Font.draw(c, '绑定', this.x + 60, this.y + 6, '#404040', false);
      } else {
        Font.draw(c, '工具', this.x + 22, this.y + 6, '#404040', false);
        Font.draw(c, '材料', this.x + 44, this.y + 6, '#404040', false);
        Font.draw(c, '红石/钻石/绿宝石强化，同材料锭修理', this.x + 8, this.y + 62, '#404040', false);
      }
    }

    mouseDown(ui, mx, my, button, shift) {
      if (this.modeBtn && ui.hit(this.modeBtn, mx, my)) { this.setMode(this.mode === 'build' ? 'upgrade' : 'build'); Sound.click(); return; }
      super.mouseDown(ui, mx, my, button, shift);
    }
  }

  class CastingScreen extends ContainerScreen {
    constructor(game, entry, basin) {
      super(game, 'crafting_table', 176, 166, basin ? '铸盆' : '铸台');
      this.entry = entry; this.basin = !!basin;
      this.mold = null; this.result = null; this.rows = [];
      if (!basin) {
        this.slots.push({
          x: 30, y: 17, group: 'container',
          accept: (s) => { const d = ITEMS[s.id]; return !!(d && (d.tcMold || d.tcPattern)); },
          get: () => this.mold, set: (v) => { this.mold = v; this.changed(); },
        });
      }
      this.slots.push({
        x: 76, y: 35, output: true,
        get: () => this.result, set: () => { },
        onTake: () => { this.result = null; },
      });
      this.addPlayerSlots(84, 142);
    }

    changed() { }

    moldKey() {
      const d = this.mold && ITEMS[this.mold.id];
      if (!d) return null;
      if (d.tcMold) return 'mold_' + d.tcMold;
      if (d.tcPattern) return 'pattern_' + d.tcPattern;
      return null;
    }

    preview(mat) {
      return this.basin ? T.basinResult(mat) : T.castResult(this.moldKey(), mat);
    }

    drawExtra(ui) {
      const st = this.entry.state, c = ui.ctx;
      this.rows = [];
      Font.draw(c, '流体', this.x + 92, this.y + 6, '#404040', false);
      const mats = Object.keys(st.tank).filter(k => st.tank[k] > 0).sort((a, b) => st.tank[b] - st.tank[a]);
      let y = this.y + 17;
      for (const mat of mats.slice(0, 4)) {
        const mm = M.get(mat) || {};
        const res = this.preview(mat);
        const ok = !!res && st.tank[mat] >= res.cost && !this.result;
        c.fillStyle = ok ? 'rgba(90,255,90,0.16)' : 'rgba(255,255,255,0.05)';
        c.fillRect(this.x + 92, y - 1, 78, 10);
        Font.draw(c, (mm.cn || mat) + ' ' + st.tank[mat] + 'mB', this.x + 94, y, mm.color || '#FFFFFF');
        this.rows.push({ mat, x: this.x + 92, y: y - 1, w: 78, h: 10, ok });
        y += 11;
      }
      if (!mats.length) Font.draw(c, '无流体', this.x + 94, this.y + 24, '#777777');
      Font.draw(c, this.basin ? '810mB → 方块 / 9锭' : '90mB → 锭 / 部件', this.x + 8, this.y + 62, '#404040', false);
      if (this.result) Font.draw(c, '点击右侧取走产物', this.x + 92, this.y + 68, '#55FF55');
    }

    mouseDown(ui, mx, my, button, shift) {
      for (const r of this.rows) {
        if (ui.hit(r, mx, my)) {
          if (!r.ok) { this.game.ui.message(this.result ? '请先取走产物' : '条件不满足', '#FF5555'); return; }
          this.pour(r.mat); return;
        }
      }
      super.mouseDown(ui, mx, my, button, shift);
    }

    pour(mat) {
      const res = this.preview(mat);
      if (!res) return;
      if ((this.entry.state.tank[mat] || 0) < res.cost) return;
      S.pour(this.entry.state, mat, res.cost);
      const it = res.items[0];
      const stack = { id: item(it.key), count: it.count, dmg: 0 };
      if (it.mat) stack.mat = it.mat;
      this.result = stack;
      Sound.click();
    }
  }

  root.TC = root.TC || {};
  root.TC.PartBuilderScreen = PartBuilderScreen;
  root.TC.TinkerStationScreen = TinkerStationScreen;
  root.TC.CastingScreen = CastingScreen;
})(typeof window !== 'undefined' ? window : globalThis);
