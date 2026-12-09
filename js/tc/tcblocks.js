'use strict';
// ---------------------------------------------------------------------------
// 匠魂方块注册：id 160-174（OpusMC 已用 0-118，256 为纯物品起始）
// meta 低 3 位记录朝向（facing）
// ---------------------------------------------------------------------------
(function (root) {
  const M = root.TC.Materials;
  const A = root.TC.Atlas;

  // 方块纹理必须先于 defBlock 登记（defBlock 会立即解析图层号）
  A.blockTiles();

  A.blockTiles();

  // 矿石纹理
  const ORES = [
    ['copper', 169], ['tin', 170], ['silver', 171],
    ['lead', 172], ['zinc', 173], ['aluminium', 174],
  ];
  for (const [m] of ORES) A.oreTile('tc_ore_' + m, M.get(m).color);

  // ---- 冶炼炉与加工方块 --------------------------------------------------
  defBlock(160, 'scorched_brick', '焦黑砖', {
    tex: 'tc_scorched_brick', hardness: 3, tool: 'pickaxe', level: 1, needsTool: true, sound: 'stone',
  });
  defBlock(161, 'seared_glass', '焦黑玻璃', {
    tex: 'tc_seared_glass', render: 'cutout', opaque: false, cullSame: true,
    hardness: 0.6, sound: 'glass', drops: nothing,
  });
  defBlock(162, 'smeltery_controller', '冶炼炉控制器', {
    tex: { side: 'tc_scorched_brick', top: 'tc_scorched_brick', front: 'tc_controller_face' },
    facing: true, hardness: 3.5, tool: 'pickaxe', level: 1, needsTool: true, sound: 'metal',
    onUse: 'tc:controller',
  });
  defBlock(163, 'seared_drain', '冶炼炉排液口', {
    tex: { side: 'tc_scorched_brick', top: 'tc_scorched_brick', front: 'tc_drain_face' },
    facing: true, hardness: 3.5, tool: 'pickaxe', level: 1, needsTool: true, sound: 'metal',
    onUse: 'tc:drain',
  });
  defBlock(164, 'seared_tank', '冶炼炉储罐', {
    tex: 'tc_tank_face', hardness: 3, tool: 'pickaxe', level: 1, needsTool: true, sound: 'metal',
  });
  defBlock(165, 'casting_table', '铸台', {
    tex: { side: 'tc_scorched_brick', top: 'tc_casting_table_top' },
    hardness: 3, tool: 'pickaxe', needsTool: true, sound: 'stone',
    onUse: 'tc:casting_table',
  });
  defBlock(166, 'casting_basin', '铸盆', {
    tex: { side: 'tc_scorched_brick', top: 'tc_casting_basin_top' },
    hardness: 3, tool: 'pickaxe', needsTool: true, sound: 'stone',
    onUse: 'tc:casting_basin',
  });
  defBlock(167, 'part_builder', '部件加工台', {
    tex: { side: 'oak_planks', top: 'tc_part_builder' },
    hardness: 2, tool: 'axe', sound: 'wood', fuel: 300, flammable: true,
    onUse: 'tc:part_builder',
  });
  defBlock(168, 'tinker_station', '工匠工具站', {
    tex: { side: 'tc_scorched_brick', top: 'tc_tinker_station' },
    hardness: 2.5, tool: 'axe', sound: 'wood', fuel: 300, flammable: true,
    onUse: 'tc:tinker_station',
  });

  // ---- 六种基础矿石 ------------------------------------------------------
  for (const [m, id] of ORES) {
    const cn = M.get(m).cn;
    defBlock(id, m + '_ore', cn + '矿石', {
      tex: 'tc_ore_' + m, hardness: 3, tool: 'pickaxe', level: 1, needsTool: true,
      sound: 'stone', drops: drop('raw_' + m, 2),
    });
  }

  TC.BLOCK_IDS = {
    scorched: 160, glass: 161, controller: 162, drain: 163, tank: 164,
    casting_table: 165, casting_basin: 166, part_builder: 167, tinker_station: 168,
    ores: Object.fromEntries(ORES.map(([m, id]) => [m, id])),
  };
})(typeof window !== 'undefined' ? window : globalThis);
