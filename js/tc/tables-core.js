'use strict';
// ---------------------------------------------------------------------------
// 部件加工台 / 工具站 配方逻辑（纯函数）
// ---------------------------------------------------------------------------
(function (root, factory) {
  const M = (typeof module !== 'undefined' && module.exports) ? require('./materials.js') : root.TC.Materials;
  const api = factory(M);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.TC = root.TC || {};
  root.TC.Tables = api;
})(typeof window !== 'undefined' ? window : globalThis, function (M) {

  // 可加工的材料来源：金属锭 / 部分原版材料
  const VANILLA_MATS = { oak_planks: 'wood', cobblestone: 'stone', flint: 'flint' };

  function materialOf(key) {
    if (!key) return null;
    if (VANILLA_MATS[key]) return VANILLA_MATS[key];
    if (/_ingot$/.test(key)) {
      const mat = key.slice(0, -6);
      return M.get(mat) ? mat : null;
    }
    return null;
  }

  // 图案 → 部件类型
  function partBuilder(patternKey, materialKey) {
    if (!patternKey || !patternKey.startsWith('pattern_')) return null;
    const part = patternKey.slice(8);
    if (!part) return null;
    const mat = materialOf(materialKey);
    if (!mat) return null;
    return { part, mat };
  }

  // 头部部件 → 工具类型
  const HEAD_TOOL = { blade: 'sword', pickaxe_head: 'pickaxe', shovel_head: 'shovel', axe_head: 'axe', wide_plate: 'hoe' };

  // parts: [{ type: 'blade'|'pickaxe_head'|...|'tool_handle'|'tough_binding', mat }]
  function combine(parts) {
    if (!Array.isArray(parts) || parts.length !== 3) return null;
    let head = null, handle = null, binding = null;
    for (const p of parts) {
      if (!p || !p.mat) return null;
      if (HEAD_TOOL[p.type]) { if (head) return null; head = p; }
      else if (p.type === 'tool_handle') { if (handle) return null; handle = p; }
      else if (p.type === 'tough_binding') { if (binding) return null; binding = p; }
      else return null;
    }
    if (!head || !handle || !binding) return null;
    const toolType = HEAD_TOOL[head.type];
    const stats = M.toolStats({ head: head.mat, handle: handle.mat, extra: binding.mat });
    if (!stats) return null;
    return {
      toolType,
      parts: { head: head.mat, handle: handle.mat, extra: binding.mat },
      stats,
    };
  }

  // ---- 铸造 --------------------------------------------------------------
  const CAST_COST = 90;      // 铸台：一件
  const BASIN_COST = 810;    // 铸盆：一块（9 锭）

  // moldKey: 'pattern_ingot' | 'mold_blade' ... ; mat: 流体材料
  // 返回物品描述数组，或 null
  function castResult(moldKey, mat) {
    if (!moldKey || !mat || !M.get(mat)) return null;
    const isPattern = moldKey.startsWith('pattern_');
    const isMold = moldKey.startsWith('mold_');
    if (!isPattern && !isMold) return null;
    const kind = moldKey.slice(isPattern ? 8 : 5);
    if (isPattern) {
      // 图案 + 金 → 金属铸模
      if (mat !== 'gold') return null;
      return { cost: CAST_COST, items: [{ key: 'mold_' + kind, count: 1 }], consumeMold: false };
    }
    if (kind === 'ingot') {
      if (!M.MELTING[mat + '_ingot']) return null;
      return { cost: CAST_COST, items: [{ key: mat + '_ingot', count: 1 }], consumeMold: false };
    }
    return { cost: CAST_COST, items: [{ key: 'part_' + kind, count: 1, mat }], consumeMold: false };
  }

  function basinResult(mat) {
    if (!mat || !M.get(mat)) return null;
    if (mat === 'iron') return { cost: BASIN_COST, items: [{ key: 'iron_block', count: 1 }] };
    if (mat === 'gold') return { cost: BASIN_COST, items: [{ key: 'gold_block', count: 1 }] };
    if (M.MELTING[mat + '_ingot']) return { cost: BASIN_COST, items: [{ key: mat + '_ingot', count: 9 }] };
    return null;
  }

  // ---- 工具强化 ----------------------------------------------------------
  const UPGRADES = {
    redstone: { name: '迅捷', stat: 'speed', mul: 1.15, color: '#FF3B3B' },
    diamond: { name: '坚韧', stat: 'durability', mul: 1.3, color: '#55FFFF' },
    emerald: { name: '锋利', stat: 'attack', add: 1, color: '#55FF55' },
  };
  const MAX_MODS = 3;

  // 修理：用与头部相同材料的锭修复 25% 耐久上限
  function repairAmount(tc, key) {
    if (!tc || !tc.stats || !tc.parts) return 0;
    const mat = materialOf(key);
    if (!mat || mat !== tc.parts.head) return 0;
    return Math.max(1, Math.round(tc.stats.durability * 0.25));
  }

  function applyUpgrade(tc, key) {
    if (!tc || !tc.stats) return null;
    const up = UPGRADES[key];
    if (!up) return null;
    const mods = (tc.mods || []).slice();
    if (mods.length >= MAX_MODS || mods.includes(key)) return null;
    const stats = Object.assign({}, tc.stats);
    if (up.mul) stats[up.stat] = +(stats[up.stat] * up.mul).toFixed(2);
    if (up.add) stats[up.stat] = +(stats[up.stat] + up.add).toFixed(2);
    if (up.stat === 'durability') stats.durability = Math.round(stats.durability);
    mods.push(key);
    return Object.assign({}, tc, { stats, mods });
  }

  // 采掘裁决（纯函数）：true/false 为匠魂工具结论，null 交给原版
  function canHarvestBlock(b, held) {
    if (!held || !held.tc || !held.tc.stats) return null;
    if (!b) return null;
    if (!b.needsTool || b.tool === 'shears') return true;
    if (b.tool !== (held.tc.type || null)) return false;
    return held.tc.stats.tier >= (b.level || 0);
  }

  function toolName(parts, type) {
    const CN = { sword: '剑', pickaxe: '镐', axe: '斧', shovel: '锹', hoe: '锄' };
    const h = parts && M.get(parts.head);
    return (h ? h.cn : '') + '匠魂' + (CN[type] || '工具');
  }

  return {
    VANILLA_MATS, materialOf, partBuilder, combine, canHarvestBlock, toolName, HEAD_TOOL,
    CAST_COST, BASIN_COST, castResult, basinResult, UPGRADES, MAX_MODS, applyUpgrade, repairAmount,
  };
});
