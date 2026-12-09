'use strict';
// ---------------------------------------------------------------------------
// 匠魂物品注册：矿石/粗矿/金属锭/部件/工具/图案/模具
// 材料信息存放在 stack.mat，工具状态存放在 stack.tc（随物品栏 JSON 存档）
// ---------------------------------------------------------------------------
(function (root) {
  const M = root.TC.Materials;
  const A = root.TC.Atlas;

  const BASE_METALS = ['copper', 'tin', 'silver', 'lead', 'zinc', 'aluminium'];
  const ALLOY_METALS = ['bronze', 'brass', 'electrum', 'rose_gold', 'steel', 'cobalt', 'ardite', 'manyullyn'];
  const ALL_METALS = BASE_METALS.concat(ALLOY_METALS);

  const PARTS = [
    ['blade', '剑刃', 'blade'],
    ['pickaxe_head', '镐头', 'pickaxe_head'],
    ['shovel_head', '铲头', 'shovel_head'],
    ['axe_head', '斧头', 'axe_head'],
    ['wide_plate', '宽板', 'plate'],
    ['tool_handle', '手柄', 'handle'],
    ['tough_binding', '绑定', 'binding'],
  ];
  const TOOLS = [
    ['tc_sword', '剑', 'sword'],
    ['tc_pickaxe', '镐', 'pickaxe_head'],
    ['tc_axe', '斧', 'axe_head'],
    ['tc_shovel', '锹', 'shovel_head'],
    ['tc_hoe', '锄', 'blade'],
  ];

  // ---- 图块 --------------------------------------------------------------
  for (const m of BASE_METALS) {
    const c = M.get(m).color;
    A.iconShape('i_raw_' + m, 'blob', A.shade(c, 0.85));
  }
  for (const m of ALL_METALS) {
    const c = M.get(m).color;
    A.iconShape('i_' + m + '_ingot', 'ingot', c);
  }
  for (const [p, , shape] of PARTS) {
    // 部件图标用中性钢色，实际颜色由材料决定 → 用亮灰
    A.iconShape('i_part_' + p, shape, '#c9c9c9');
    A.iconShape('i_pattern_' + p, shape, '#d8b878', '#efe0b8');
    A.iconShape('i_mold_' + p, shape, '#6f6f6f', '#2e2e2e');
  }
  A.iconShape('i_pattern_ingot', 'ingot', '#d8b878', '#efe0b8');
  A.iconShape('i_mold_ingot', 'ingot', '#6f6f6f', '#2e2e2e');
  for (const [key, , shape] of TOOLS) A.iconTool('i_' + key, shape, '#c9c9c9');

  // ---- 物品 --------------------------------------------------------------
  for (const m of BASE_METALS) defItem('raw_' + m, '粗' + M.get(m).cn);
  for (const m of BASE_METALS) defItem(m + '_ingot', M.get(m).cn + '锭');
  for (const m of ALLOY_METALS) defItem(m + '_ingot', M.get(m).cn + '锭');

  for (const [p, cn] of PARTS) {
    // durability:1 让宿主禁止不同材料/图案的堆叠合并（每件独立）
    defItem('part_' + p, cn, { stack: 64, tcPart: p, durability: 1 });
    defItem('pattern_' + p, cn + '图案', { stack: 64, tcPattern: p, durability: 1 });
    defItem('mold_' + p, cn + '铸模', { stack: 64, tcMold: p, durability: 1 });
  }
  defItem('pattern_ingot', '锭图案', { stack: 64, tcPattern: 'ingot', durability: 1 });
  defItem('mold_ingot', '锭铸模', { stack: 64, tcMold: 'ingot', durability: 1 });

  for (const [key, cn] of TOOLS) {
    const type = key.slice(3);
    // 静态 tool 字段只为让宿主识别"手持工具模型 / 剑不劈方块 / 锄能耕地"，
    // 真正的等级、速度、伤害由 tc.stats 在上层覆盖。
    defItem(key, '匠魂' + cn, { stack: 1, durability: 1, tcTool: key, tool: { type, level: 0, speed: 1 }, attack: 1 });
  }

  // 矿石物品（可入炉直接熔化）
  for (const m of BASE_METALS) {
    // 矿石方块在 tcblocks.js 注册；这里补熔炼/掉落靠方块
  }

  // ---- 合成配方 ----------------------------------------------------------
  shaped('scorched_brick', 4, ['BB', 'BB'], { B: 'brick' });
  shapeless('seared_glass', 1, ['glass', 'scorched_brick']);
  shaped('smeltery_controller', 1, ['SSS', 'SGS', 'SSS'], { S: 'scorched_brick', G: 'glass' });
  shaped('seared_drain', 1, [' S ', 'S S', ' S '], { S: 'scorched_brick' });
  shaped('seared_tank', 1, ['SSS', 'SGS', 'SSS'], { S: 'scorched_brick', G: 'glass' });
  shaped('casting_table', 1, ['SSS', 'PPP'], { S: 'scorched_brick', P: 'oak_planks' });
  shaped('casting_basin', 1, ['S S', 'SSS', 'SSS'], { S: 'scorched_brick' });
  shaped('part_builder', 1, ['PPP', 'S S', 'PPP'], { P: 'oak_planks', S: 'scorched_brick' });
  shaped('tinker_station', 1, ['PPP', 'SSS', 'SSS'], { P: 'oak_planks', S: 'scorched_brick' });

  for (const [p] of PARTS) shaped('pattern_' + p, 1, ['PP', 'P '], { P: 'oak_planks' });
  shaped('pattern_ingot', 1, ['PP'], { P: 'oak_planks' });

  // ---- 创造模式标签页 ----------------------------------------------------
  const tab = { name: '匠魂', icon: 'smeltery_controller', items: [
    'scorched_brick', 'seared_glass', 'smeltery_controller', 'seared_drain', 'seared_tank',
    'casting_table', 'casting_basin', 'part_builder', 'tinker_station',
  ] };
  for (const m of ALL_METALS) tab.items.push(m + '_ingot');
  for (const m of BASE_METALS) tab.items.push('raw_' + m);
  for (const [p] of PARTS) tab.items.push('part_' + p, 'pattern_' + p, 'mold_' + p);
  tab.items.push('pattern_ingot', 'mold_ingot');
  for (const [key] of TOOLS) tab.items.push(key);
  CREATIVE_TABS.splice(CREATIVE_TABS.length - 1, 0, tab);

  // ---- 动态名称 / 提示 ---------------------------------------------------
  TC.itemName = function (stack) {
    if (!stack) return '';
    const d = ITEMS[stack.id];
    if (!d) return '';
    if (d.tcPart && stack.mat) {
      const p = PARTS.find(x => x[0] === d.tcPart);
      const m = M.get(stack.mat);
      if (m && p) return m.cn + p[1];
    }
    if (d.tcPattern && stack.mat) {
      const m = M.get(stack.mat);
      const p = PARTS.find(x => x[0] === d.tcPattern);
      if (m) return m.cn + (p ? p[1] : '锭') + '图案';
    }
    if (d.tcMold && stack.mat) {
      const m = M.get(stack.mat);
      const p = PARTS.find(x => x[0] === d.tcMold);
      if (m) return m.cn + (p ? p[1] : '锭') + '铸模';
    }
    if (d.tcTool && stack.tc) {
      return TC.toolName ? TC.toolName(stack.tc, d.tcTool) : d.cn;
    }
    return d.cn;
  };

  const origLines = typeof UI !== 'undefined' ? UI.prototype.itemLines : null;
  if (origLines) UI.prototype.itemLines = function (stack) {
    const lines = origLines.call(this, stack);
    if (stack) {
      const d0 = ITEMS[stack.id];
      if (d0 && (d0.tcPart || d0.tcPattern || d0.tcMold)) {
        for (let i = lines.length - 1; i >= 0; i--) if (lines[i].text.startsWith('耐久度:')) lines.splice(i, 1);
      }
      const name = TC.itemName(stack);
      if (name && lines.length) lines[0].text = name;
      const d = ITEMS[stack.id];
      if (d && d.tcPart && stack.mat) {
        const s = M.toolStats({ head: stack.mat });
        if (s) {
          lines.push({ text: `耐久 ${s.durability}  速度 ${s.speed}  伤害 ${s.attack}`, color: '#AAAAAA' });
          if (s.traits.length) lines.push({ text: s.traits.join(', '), color: '#55FF55' });
        }
      }
      if (d && d.tcTool && stack.tc && stack.tc.stats) {
        const s = stack.tc.stats;
        lines.push({ text: `耐久 ${s.durability}  速度 ${s.speed}  伤害 ${s.attack}`, color: '#AAAAAA' });
        if (stack.tc.parts) lines.push({ text: Object.values(stack.tc.parts).filter(Boolean).map(k => M.get(k).cn).join(' + '), color: '#55FF55' });
      }
    }
    return lines;
  };

  TC.META = { BASE_METALS, ALLOY_METALS, ALL_METALS, PARTS, TOOLS };
})(typeof window !== 'undefined' ? window : globalThis);
