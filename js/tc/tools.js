'use strict';
// ---------------------------------------------------------------------------
// 工具体系接入：采掘等级、挖掘速度、攻击伤害、耐久消耗、耐久条
// ---------------------------------------------------------------------------
(function (root) {
  const M = root.TC.Materials;
  const T = root.TC.Tables;

  const TYPE_CN = { sword: '剑', pickaxe: '镐', axe: '斧', shovel: '锹', hoe: '锄' };

  function toolTypeOf(stack) {
    if (!stack || !stack.tc || !stack.tc.type) return null;
    return stack.tc.type;
  }

  // 返回 true/false 表示匠魂工具裁决；null 表示交给原版逻辑
  function canHarvest(id, held) {
    if (!held || !held.tc || !held.tc.stats) return null;
    return T.canHarvestBlock(BLOCKS[id], held);
  }

  function hydrate(stack) {
    if (!stack) return stack;
    const d = ITEMS[stack.id];
    if (!d) return stack;
    if (d.tcTool && !stack.tc) {
      const type = d.tcTool.slice(3);
      stack.tc = {
        v: 1, type, parts: { head: 'iron', handle: 'wood', extra: 'iron' },
        stats: M.toolStats({ head: 'iron', handle: 'wood', extra: 'iron' }), mods: [],
      };
    }
    if (d.tcPart && !stack.mat) stack.mat = 'iron';
    return stack;
  }

  function installHooks() {
    if (typeof Game === 'undefined' || Game.prototype.__tcHooked) return;
    Game.prototype.__tcHooked = true;

    // 背包收纳：保留 mat/tc 字段，并给创造模式取出的匠魂物品补默认状态
    const origAdd = Inventory.prototype.add;
    Inventory.prototype.add = function (stack) {
      if (!stack) return 0;
      hydrate(stack);
      if (stack.mat === undefined && !stack.tc) return origAdd.call(this, stack);
      let n = stack.count;
      const ms = maxStack(stack.id);
      for (let i = 0; i < 36 && n > 0; i++) {
        const s = this.slots[i];
        if (s && s.id === stack.id && s.mat === stack.mat && !ITEMS[s.id].durability && s.count < ms) {
          const k = Math.min(n, ms - s.count); s.count += k; n -= k;
        }
      }
      for (let i = 0; i < 36 && n > 0; i++) {
        if (!this.slots[i]) { const k = Math.min(n, ms); this.slots[i] = Object.assign({}, stack, { count: k }); n -= k; }
      }
      return n;
    };

    // 采掘判定
    const origHarvest = Game.prototype.canHarvest;
    Game.prototype.canHarvest = function (id, held) {
      const r = canHarvest(id, held);
      return r === null ? origHarvest.call(this, id, held) : r;
    };

    // 耐久消耗（匠魂工具用 tc.stats.durability 作为上限）
    const origDamage = Game.prototype.damageHeld;
    Game.prototype.damageHeld = function (n) {
      const p = this.player, h = p && p.inv.held;
      if (h && h.tc && h.tc.stats) {
        if (this.mode === 'creative') return;
        h.dmg = (h.dmg || 0) + n;
        if (h.dmg >= h.tc.stats.durability) {
          p.inv.slots[p.inv.sel] = null;
          if (typeof Sound !== 'undefined') Sound.block('break', 'wood', p.pos);
          this.ui.actionBar = { text: ITEMS[h.id].cn + ' 损坏了', t: performance.now(), color: '#FF5555' };
        }
        return;
      }
      return origDamage.call(this, n);
    };

    // 耐久条按实际上限绘制
    const origDraw = UI.prototype.drawItem;
    UI.prototype.drawItem = function (stack, x, y, opts) {
      const def = stack && ITEMS[stack.id];
      if (def && stack.tc && stack.tc.stats) {
        const saved = def.durability;
        def.durability = stack.tc.stats.durability;
        try { return origDraw.call(this, stack, x, y, opts); }
        finally { def.durability = saved; }
      }
      return origDraw.call(this, stack, x, y, opts);
    };

    // tooltip 去掉错误的原版耐久行
    const origLines = UI.prototype.itemLines;
    UI.prototype.itemLines = function (stack) {
      const lines = origLines.call(this, stack);
      if (stack && stack.tc) {
        for (let i = lines.length - 1; i >= 0; i--) if (lines[i].text.startsWith('耐久度:')) lines.splice(i, 1);
      }
      return lines;
    };
  }

  root.TC = root.TC || {};
  root.TC.Tools = { installHooks, canHarvest, toolTypeOf, hydrate, TYPE_CN };
})(typeof window !== 'undefined' ? window : globalThis);
