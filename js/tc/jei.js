'use strict';
// ---------------------------------------------------------------------------
// JEI 等价：物品/配方浏览器
//  - J 打开物品列表；U 查看用途；R 查看配方（对容器内悬浮物品或手持物品生效）
// ---------------------------------------------------------------------------
(function (root) {
  const M = root.TC.Materials;
  const J = root.TC.JeiCore;

  function keyOf(id) { const d = ITEMS[id]; return d ? d.key : null; }
  function idOf(key) { return key !== undefined ? ITEM_KEY[key] : undefined; }

  function refName(r) {
    const id = r.key !== undefined ? idOf(r.key) : undefined;
    if (id !== undefined) return ITEMS[id].cn + (r.count > 1 ? ' ×' + r.count : '');
    return r.text || '';
  }

  // 把所有配方编译成统一条目
  function compile() {
    const E = [];
    if (typeof RECIPES !== 'undefined') {
      for (const r of RECIPES) {
        let inputs = [];
        if (r.type === 'shaped') {
          const set = new Set();
          for (const c in r.keys) for (const id of r.keys[c]) set.add(id);
          inputs = [...set].map(id => ({ key: keyOf(id), count: 1 }));
        } else inputs = r.ing.flat().map(id => ({ key: keyOf(id), count: 1 }));
        if (!keyOf(r.result)) continue;
        E.push({ kind: '合成', station: '工作台', raw: r, inputs, outputs: [{ key: keyOf(r.result), count: r.count }] });
      }
    }
    if (typeof SMELTING !== 'undefined') {
      for (const id in SMELTING) {
        const r = SMELTING[id];
        if (!ITEMS[+id] || !ITEMS[r.result]) continue;
        E.push({ kind: '熔炼', station: '熔炉', inputs: [{ key: ITEMS[+id].key, count: 1 }], outputs: [{ key: ITEMS[r.result].key, count: 1 }] });
      }
    }
    for (const key in M.MELTING) {
      if (idOf(key) === undefined) continue;
      const rec = M.MELTING[key];
      E.push({ kind: '熔化', station: '冶炼炉', inputs: [{ key, count: 1 }], outputs: [], note: (M.get(rec[0]) || {}).cn + ' ' + rec[1] + 'mB' });
    }
    for (const a of M.ALLOYS) {
      E.push({
        kind: '合金', station: '冶炼炉',
        inputs: Object.keys(a.ratio).map(id => ({ text: (M.get(id) || {}).cn + '×' + a.ratio[id] })),
        outputs: [], note: '→ ' + (M.get(a.id) || {}).cn,
      });
    }
    for (const [p, cn] of TC.META.PARTS) {
      E.push({ kind: '部件', station: '部件加工台', inputs: [{ key: 'pattern_' + p, count: 1 }, { text: '任意材料' }], outputs: [{ key: 'part_' + p, count: 1 }] });
    }
    const HEAD = { sword: 'blade', pickaxe: 'pickaxe_head', axe: 'axe_head', shovel: 'shovel_head', hoe: 'wide_plate' };
    for (const [key] of TC.META.TOOLS) {
      const type = key.slice(3);
      E.push({
        kind: '组装', station: '工具站',
        inputs: [{ key: 'part_' + HEAD[type] }, { key: 'part_tool_handle' }, { key: 'part_tough_binding' }],
        outputs: [{ key, count: 1 }],
      });
    }
    E.push({ kind: '铸造', station: '铸台', inputs: [{ key: 'mold_ingot' }, { text: '金属 90mB' }], outputs: [{ text: '对应金属锭' }] });
    for (const [p] of TC.META.PARTS) {
      E.push({ kind: '铸造', station: '铸台', inputs: [{ key: 'mold_' + p }, { text: '金属 90mB' }], outputs: [{ key: 'part_' + p }] });
    }
    E.push({ kind: '铸模', station: '铸台', inputs: [{ text: '任意图案' }, { text: '金 90mB' }], outputs: [{ text: '对应金属铸模' }] });
    return E;
  }

  class JeiScreen {
    constructor(game, focusKey, mode) {
      this.game = game;
      this.query = '';
      this.mode = mode === 'use' ? 'use' : 'make';
      this.sel = focusKey || null;
      this.scroll = 0;
      this.page = 0;
      this.prev = null;
      if (!TC.JEI._index) TC.JEI._index = J.build(compile());
      this.idx = TC.JEI._index;
    }

    layout() {
      const u = this.game.ui;
      const w = Math.min(310, u.w - 6), h = Math.min(200, u.h - 6);
      this.x = Math.floor((u.w - w) / 2); this.y = Math.floor((u.h - h) / 2);
      this.w = w; this.h = h;
      this.cols = 9; this.rows = 5;
      this.cell = 18;
      this.gridX = this.x + 6; this.gridY = this.y + 22;
      this.rightX = this.gridX + this.cols * this.cell + 6;
      this.rightW = this.w - (this.rightX - this.x) - 6;
    }

    list() {
      const out = [];
      for (let id = 0; id < ITEMS.length; id++) {
        const d = ITEMS[id];
        if (!d) continue;
        out.push(id);
      }
      const q = this.query.trim().toLowerCase();
      if (!q) return out;
      return out.filter(id => ITEMS[id].cn.includes(q) || ITEMS[id].key.includes(q));
    }

    draw(ui) {
      const c = ui.ctx;
      ui.dim(0.78);
      c.fillStyle = '#2b2b2b'; c.fillRect(this.x, this.y, this.w, this.h);
      c.strokeStyle = '#5a5a5a'; c.strokeRect(this.x + 0.5, this.y + 0.5, this.w - 1, this.h - 1);
      Font.draw(c, 'JEI ' + (this.query ? '搜索: ' + this.query : '输入字母搜索 / J 关闭'), this.x + 6, this.y + 6, '#DDDDDD');

      // 物品网格
      const items = this.list();
      const per = this.cols * this.rows;
      const maxScroll = Math.max(0, Math.ceil(items.length / this.cols) - this.rows);
      this.scroll = Math.min(this.scroll, maxScroll);
      const start = this.scroll * this.cols;
      for (let i = 0; i < per; i++) {
        const id = items[start + i];
        if (id === undefined) break;
        const gx = this.gridX + (i % this.cols) * this.cell;
        const gy = this.gridY + Math.floor(i / this.cols) * this.cell;
        ui.drawItem({ id, count: 1 }, gx, gy);
        if (this.sel !== null && keyOf(id) === this.sel) {
          c.strokeStyle = '#FFFFFF'; c.strokeRect(gx - 0.5, gy - 0.5, 17, 17);
        }
        if (ui.hit({ x: gx, y: gy, w: 16, h: 16 })) {
          ui.tooltip(ui.itemLines({ id, count: 1, dmg: 0 }), ui.mouse.x, ui.mouse.y);
        }
      }
      // 滚动条
      c.fillStyle = '#1a1a1a'; c.fillRect(this.gridX + this.cols * this.cell - 2, this.gridY, 4, this.rows * this.cell);
      if (maxScroll > 0) {
        const sh = Math.max(10, this.rows * this.cell * (this.rows / (maxScroll + this.rows)));
        const sy = this.gridY + (this.rows * this.cell - sh) * (this.scroll / maxScroll);
        c.fillStyle = '#8a8a8a'; c.fillRect(this.gridX + this.cols * this.cell - 2, sy, 4, sh);
      }

      // 右侧详情
      const rx = this.rightX;
      c.fillStyle = '#202020'; c.fillRect(rx - 4, this.y + 18, this.rightW + 4, this.h - 24);
      if (this.sel) {
        const sid = idOf(this.sel);
        if (sid !== undefined) ui.drawItem({ id: sid, count: 1, dmg: 0 }, rx, this.y + 22);
        Font.draw(c, sid !== undefined ? ITEMS[sid].cn : this.sel, rx + 20, this.y + 26, '#FFFFFF');
        const tabY = this.y + 42;
        c.fillStyle = this.mode === 'make' ? '#4a6a4a' : '#333';
        c.fillRect(rx, tabY, 44, 12);
        c.fillStyle = this.mode === 'use' ? '#4a4a7a' : '#333';
        c.fillRect(rx + 48, tabY, 44, 12);
        Font.draw(c, 'R 配方', rx + 6, tabY + 2, this.mode === 'make' ? '#FFFFFF' : '#AAAAAA');
        Font.draw(c, 'U 用途', rx + 52, tabY + 2, this.mode === 'use' ? '#FFFFFF' : '#AAAAAA');

        const list = this.mode === 'make' ? J.make(this.idx, this.sel) : J.use(this.idx, this.sel);
        let y = tabY + 18;
        const maxRows = Math.floor((this.y + this.h - 8 - y) / 22);
        this.rows_list = list.slice(this.page * maxRows, this.page * maxRows + maxRows);
        this.rowRects = [];
        if (!this.rows_list.length) Font.draw(c, '没有记录', rx, y, '#888888');
        for (let i = 0; i < this.rows_list.length; i++) {
          const e = this.rows_list[i];
          this.rowRects.push({ x: rx - 2, y: y - 2, w: this.rightW, h: 21, entry: e });
          Font.draw(c, e.kind + ' · ' + e.station, rx, y, '#88CC88');
          let ix = rx;
          const n = Math.min(3, e.inputs.length);
          for (let k = 0; k < n; k++) {
            const ref = e.inputs[k];
            const id = ref.key !== undefined ? idOf(ref.key) : undefined;
            if (id !== undefined) ui.drawItem({ id, count: 1, dmg: 0 }, ix, y + 10);
            else { c.fillStyle = '#333'; c.fillRect(ix, y + 10, 16, 16); Font.draw(c, (ref.text || '?').slice(0, 1), ix + 4, y + 14, '#AAAAAA'); }
            ix += 18;
          }
          Font.draw(c, '→', ix + 2, y + 14, '#FFFFFF');
          ix += 12;
          for (let k = 0; k < Math.min(2, e.outputs.length); k++) {
            const ref = e.outputs[k];
            const id = ref.key !== undefined ? idOf(ref.key) : undefined;
            if (id !== undefined) ui.drawItem({ id, count: ref.count || 1, dmg: 0 }, ix, y + 10);
            else { c.fillStyle = '#333'; c.fillRect(ix, y + 10, 16, 16); Font.draw(c, (ref.text || '?').slice(0, 1), ix + 4, y + 14, '#AAAAAA'); }
            ix += 18;
          }
          if (e.note) Font.draw(c, e.note, ix + 2, y + 14, '#DDDD88');
          y += 22;
        }
        if (list.length > maxRows) Font.draw(c, (this.page + 1) + '/' + (Math.ceil(list.length / maxRows)), rx, this.y + this.h - 12, '#888888');
      } else {
        Font.draw(c, '选择一个物品', rx, this.y + 26, '#888888');
      }
    }

    wheel(ui, dy) {
      this.scroll = Math.max(0, this.scroll + Math.sign(dy));
    }

    key(ui, ev) {
      const k = ev.key;
      if (k === 'Escape' || k === 'j' || k === 'J') {
        if (this.prev) ui.open(this.prev); else ui.close();
        return true;
      }
      if (k === 'r' || k === 'R') { this.mode = 'make'; this.page = 0; return true; }
      if (k === 'u' || k === 'U') { this.mode = 'use'; this.page = 0; return true; }
      if (k === 'Backspace') { this.query = this.query.slice(0, -1); this.scroll = 0; return true; }
      if (k && k.length === 1 && /[a-zA-Z0-9_\- ]/.test(k)) { this.query += k; this.scroll = 0; return true; }
      return true;
    }

    mouseDown(ui, mx, my, button) {
      const items = this.list();
      const per = this.cols * this.rows;
      for (let i = 0; i < per; i++) {
        const id = items[this.scroll * this.cols + i];
        if (id === undefined) break;
        const gx = this.gridX + (i % this.cols) * this.cell;
        const gy = this.gridY + Math.floor(i / this.cols) * this.cell;
        if (mx >= gx && mx < gx + 16 && my >= gy && my < gy + 16) {
          this.sel = keyOf(id); this.page = 0;
          return;
        }
      }
      // 点击右侧产物的图标进行跳转
      if (this.rows_list && this.sel) {
        let y = this.y + 60;
        for (const e of this.rows_list) {
          let ix = this.rightX + 18 * Math.min(3, e.inputs.length) + 12;
          for (let k = 0; k < Math.min(2, e.outputs.length); k++) {
            if (mx >= ix && mx < ix + 16 && my >= y + 10 && my < y + 26 && e.outputs[k].key) {
              this.sel = e.outputs[k].key; this.page = 0; return;
            }
            ix += 18;
          }
          y += 22;
        }
      }
      // 点击整行：若上一个是合成界面，则一键填充
      if (this.rowRects) {
        for (const r of this.rowRects) {
          if (mx >= r.x && mx < r.x + r.w && my >= r.y && my < r.y + r.h) {
            this.tryFill(r.entry, false);
            return;
          }
        }
      }
    }

    tryFill(e, shift) {
      const prev = this.prev;
      if (!prev || !e || !e.raw || typeof prev.fillRecipe !== 'function') return false;
      const size = prev.size || 2;
      const r = e.raw;
      if (r.type === 'shaped' && (r.w > size || r.h > size)) {
        this.game.ui.message('该配方需要更大的合成格（3×3 工作台）', '#FF5555');
        return false;
      }
      if (r.type === 'shapeless' && r.ing.length > size * size) {
        this.game.ui.message('该配方需要更大的合成格（3×3 工作台）', '#FF5555');
        return false;
      }
      prev.fillRecipe({ r }, !!shift);
      this.game.ui.message('已填入合成格（J 返回查看）', '#55FF55');
      return true;
    }
  }

  const JEI = {
    open(game, key, mode, prev) {
      const s = new JeiScreen(game, key, mode);
      if (prev) s.prev = prev;
      game.ui.open(s);
    },
    Screen: JeiScreen,
    compile,
  };
  root.TC.JEI = JEI;

  // ---- 入口按键 ----------------------------------------------------------
  const origKey = UI.prototype.key;
  UI.prototype.key = function (ev) {
    const s = this.screen;
    if (s && s.slotAt && !(s instanceof JeiScreen) && (ev.code === 'KeyU' || ev.code === 'KeyR')) {
      const sl = s.slotAt(this.mouse.x, this.mouse.y);
      const st = sl && sl.get();
      if (st) { JEI.open(this.game, ITEMS[st.id].key, ev.code === 'KeyU' ? 'use' : 'make', s); return true; }
    }
    return origKey.call(this, ev);
  };

  window.addEventListener('keydown', (e) => {
    const g = window.game;
    if (!g || g.state !== 'play' || g.ui.screen) return;
    const held = g.player.inv.held;
    if (e.code === 'KeyJ') JEI.open(g, held ? ITEMS[held.id].key : null, 'make');
    else if ((e.code === 'KeyU' || e.code === 'KeyR') && held) JEI.open(g, ITEMS[held.id].key, e.code === 'KeyU' ? 'use' : 'make');
  });
})(typeof window !== 'undefined' ? window : globalThis);
