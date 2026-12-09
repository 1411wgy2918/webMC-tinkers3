'use strict';
// ---------------------------------------------------------------------------
// 冶炼炉界面：输入槽 / 燃料槽 / 温度条 / 流体池
// ---------------------------------------------------------------------------
(function (root) {
  const M = root.TC.Materials;

  class SmelteryScreen extends ContainerScreen {
    constructor(game, entry) {
      super(game, 'furnace', 176, 166, '冶炼炉');
      this.entry = entry;
      const st = entry.state;
      this.slots.push({
        x: 56, y: 17, group: 'container',
        accept: (s) => { const d = ITEMS[s.id]; return !!(d && M.meltable(d.key)); },
        get: () => st.input, set: (v) => { st.input = v; },
      });
      this.slots.push({
        x: 56, y: 53, group: 'container',
        accept: (s) => fuelValue(s.id) > 0,
        get: () => st.fuelStack, set: (v) => { st.fuelStack = v; },
      });
      this.addPlayerSlots(84, 142);
    }

    quickMove(s) {
      const st = s.get(); if (!st) return;
      if (s.group === 'main' || s.group === 'hotbar') {
        const d = ITEMS[st.id];
        const tgt = (d && M.meltable(d.key)) ? this.slots[0] : fuelValue(st.id) > 0 ? this.slots[1] : null;
        if (tgt) {
          const ts = tgt.get();
          if (!ts) { tgt.set(st); s.set(null); return; }
          if (ts.id === st.id) { const k = Math.min(st.count, maxStack(st.id) - ts.count); ts.count += k; st.count -= k; if (!st.count) s.set(null); return; }
        }
      }
      super.quickMove(s);
    }

    drawExtra(ui) {
      const st = this.entry.state, c = ui.ctx, x = this.x, y = this.y;

      // 温度条
      const tMax = 2000;
      const th = Math.round(52 * Math.min(1, st.temp / tMax));
      c.fillStyle = '#222'; c.fillRect(x + 80, y + 17, 8, 52);
      c.fillStyle = st.temp >= 1500 ? '#ff5a2a' : st.temp >= 800 ? '#ff9d3c' : '#ffd23c';
      c.fillRect(x + 81, y + 17 + (52 - th), 6, th);
      c.fillStyle = '#000'; c.fillRect(x + 80, y + 17, 8, 1); c.fillRect(x + 80, y + 68, 8, 1);

      // 流体池
      const cap = st.capacity || 810;
      c.fillStyle = '#1a1a1a'; c.fillRect(x + 116, y + 17, 52, 52);
      let acc = 0;
      const mats = Object.keys(st.tank).filter(k => st.tank[k] > 0).sort((a, b) => st.tank[b] - st.tank[a]);
      for (const mat of mats) {
        const mb = st.tank[mat];
        const h = Math.round(52 * mb / cap);
        const yy = y + 17 + 52 - acc - h;
        c.fillStyle = (M.get(mat) || {}).color || '#888';
        c.fillRect(x + 117, yy, 50, h);
        acc += h;
      }
      c.strokeStyle = '#000'; c.lineWidth = 1;
      c.strokeRect(x + 116.5, y + 17.5, 51, 51);

      // 文字
      Font.draw(c, '温度 ' + Math.round(st.temp) + '°', x + 92, y + 24, '#FFFFFF');
      if (st.fuel > 0) Font.draw(c, '燃料 ' + Math.round(st.fuel / 20) + 's', x + 92, y + 36, '#AAAAAA');
      let ty = y + 72;
      for (let i = 0; i < mats.length && i < 4; i++) {
        const mat = mats[i], mm = M.get(mat);
        Font.draw(c, (mm ? mm.cn : mat) + ' ' + st.tank[mat] + 'mB', x + 116, ty, (mm || {}).color || '#FFF');
        ty += 9;
      }
      if (!mats.length) Font.draw(c, '空', x + 116, ty, '#777777');
      if (st.queue.length) Font.draw(c, '熔化中 x' + st.queue.length, x + 92, y + 48, '#55FF55');
      Font.draw(c, '容量 ' + cap + 'mB', x + 116, y + 62, '#777777');
    }
  }

  root.TC = root.TC || {};
  root.TC.SmelteryScreen = SmelteryScreen;
})(typeof window !== 'undefined' ? window : globalThis);
