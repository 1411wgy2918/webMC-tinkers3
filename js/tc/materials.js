'use strict';
// ---------------------------------------------------------------------------
// 匠魂3 材料表（纯数据 + 纯函数，无 DOM 依赖）
// 数值参考 Tinkers' Construct 3 (MC 1.20.1) 公开 wiki，并按本复刻版的
// 原版工具数值（木/石/铁/金/钻石）做了同量级校准。
// ---------------------------------------------------------------------------
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.TC = root.TC || {};
  root.TC.Materials = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {

  // 流体单位：匠魂3 一锭 = 90mB，一块 = 810mB，一粒 = 10mB
  const MB = { nugget: 10, ingot: 90, block: 810, plate: 90, gear: 360, ore: 180 };

  // head: 头部部件属性；handle: 手柄耐久倍率；tier: 采掘等级
  const MATERIALS = {
    wood:      { cn: '木',     color: '#9c7f4e', melt: null, tier: 0, fluid: false, head: { dur: 60,  speed: 2,   atk: 0    }, handle: 1.00, traits: ['ecological'] },
    stone:     { cn: '石',     color: '#8a8a8a', melt: null, tier: 1, fluid: false, head: { dur: 120, speed: 4,   atk: 1    }, handle: 0.90, traits: ['stonebound'] },
    flint:     { cn: '燧石',   color: '#4a4a4a', melt: null, tier: 1, fluid: false, head: { dur: 150, speed: 5,   atk: 1.25 }, handle: 0.85, traits: ['jagged'] },

    copper:    { cn: '铜',     color: '#e07b45', melt: 1085, tier: 1, fluid: true,  head: { dur: 180, speed: 5,   atk: 1.5  }, handle: 1.05, traits: ['experienced'] },
    iron:      { cn: '铁',     color: '#d8d8d8', melt: 1538, tier: 2, fluid: true,  head: { dur: 250, speed: 6,   atk: 2    }, handle: 1.00, traits: ['magnetic'] },
    gold:      { cn: '金',     color: '#f7d94c', melt: 1064, tier: 1, fluid: true,  head: { dur: 250, speed: 12,  atk: 0.5  }, handle: 1.10, traits: ['soft'] },
    silver:    { cn: '银',     color: '#dfe3e8', melt: 961,  tier: 1, fluid: true,  head: { dur: 150, speed: 7,   atk: 1.5  }, handle: 1.05, traits: ['holy'] },
    lead:      { cn: '铅',     color: '#6f7a86', melt: 327,  tier: 1, fluid: true,  head: { dur: 300, speed: 4,   atk: 1.5  }, handle: 0.95, traits: ['heavy'] },
    tin:       { cn: '锡',     color: '#c9d4d4', melt: 232,  tier: 1, fluid: true,  head: { dur: 100, speed: 3,   atk: 1    }, handle: 1.00, traits: [] },
    zinc:      { cn: '锌',     color: '#b7c4c9', melt: 419,  tier: 1, fluid: true,  head: { dur: 120, speed: 3.5, atk: 1    }, handle: 1.00, traits: [] },
    aluminium: { cn: '铝',     color: '#cfd8dc', melt: 660,  tier: 1, fluid: true,  head: { dur: 200, speed: 6,   atk: 1.5  }, handle: 1.00, traits: ['lightweight'] },

    bronze:    { cn: '青铜',   color: '#c08a4a', melt: 950,  tier: 2, fluid: true,  head: { dur: 420, speed: 6.5, atk: 2.5  }, handle: 1.00, traits: ['dense'] },
    brass:     { cn: '黄铜',   color: '#d6b44a', melt: 900,  tier: 2, fluid: true,  head: { dur: 300, speed: 7,   atk: 1.5  }, handle: 1.00, traits: [] },
    electrum:  { cn: '琥珀金', color: '#f2e07a', melt: 1000, tier: 2, fluid: true,  head: { dur: 300, speed: 9,   atk: 1    }, handle: 1.05, traits: [] },
    rose_gold: { cn: '玫瑰金', color: '#e8a08a', melt: 900,  tier: 2, fluid: true,  head: { dur: 250, speed: 8,   atk: 1.5  }, handle: 1.10, traits: ['gilded'] },
    steel:     { cn: '钢',     color: '#9aa4ad', melt: 1500, tier: 3, fluid: true,  head: { dur: 540, speed: 7,   atk: 3    }, handle: 0.95, traits: ['sturdy'] },
    cobalt:    { cn: '钴',     color: '#3f7fbf', melt: 1495, tier: 4, fluid: true,  head: { dur: 750, speed: 8,   atk: 3    }, handle: 0.95, traits: ['lightweight', 'momentum'] },
    ardite:    { cn: '阿迪特', color: '#b8532a', melt: 1500, tier: 4, fluid: true,  head: { dur: 600, speed: 7.5, atk: 3.5  }, handle: 0.90, traits: ['stonebound'] },
    manyullyn: { cn: '玛玉灵', color: '#9a5fc4', melt: 1750, tier: 4, fluid: true,  head: { dur: 900, speed: 8.5, atk: 4    }, handle: 1.00, traits: ['insatiable'] },
    slimesteel:{ cn: '黏钢',   color: '#8fbf6a', melt: 1200, tier: 3, fluid: true,  head: { dur: 620, speed: 6.5, atk: 2.5  }, handle: 1.05, traits: ['slimy'] },
    obsidian:  { cn: '黑曜石', color: '#3a2a5a', melt: 1200, tier: 3, fluid: true,  head: { dur: 350, speed: 5,   atk: 2    }, handle: 0.90, traits: ['duritos'] },
    slime:     { cn: '黏液',   color: '#7fc45a', melt: 300,  tier: 0, fluid: true,  head: { dur: 500, speed: 3,   atk: 0    }, handle: 1.20, traits: ['slimy'] },
  };

  // 合金配方：ratio 以「锭」为单位（3 铜 + 1 锡 = 4 锭青铜）
  const ALLOYS = [
    { id: 'bronze',    ratio: { copper: 3, tin: 1 } },
    { id: 'brass',     ratio: { copper: 3, zinc: 1 } },
    { id: 'electrum',  ratio: { gold: 1, silver: 1 } },
    { id: 'rose_gold', ratio: { copper: 3, gold: 1 } },
    { id: 'manyullyn', ratio: { cobalt: 1, ardite: 1 } },
    { id: 'steel',     ratio: { iron: 1, obsidian: 1 } },
    { id: 'slimesteel', ratio: { iron: 1, slime: 1 } },
  ];

  // 可熔化物品 → 流体
  const MELTING = {
    raw_iron: ['iron', MB.ingot], iron_ingot: ['iron', MB.ingot], iron_block: ['iron', MB.block],
    raw_gold: ['gold', MB.ingot], gold_ingot: ['gold', MB.ingot], gold_block: ['gold', MB.block],
    raw_copper: ['copper', MB.ingot], copper_ingot: ['copper', MB.ingot], copper_block: ['copper', MB.block],
    raw_tin: ['tin', MB.ingot], tin_ingot: ['tin', MB.ingot],
    raw_silver: ['silver', MB.ingot], silver_ingot: ['silver', MB.ingot],
    raw_lead: ['lead', MB.ingot], lead_ingot: ['lead', MB.ingot],
    raw_zinc: ['zinc', MB.ingot], zinc_ingot: ['zinc', MB.ingot],
    raw_aluminium: ['aluminium', MB.ingot], aluminium_ingot: ['aluminium', MB.ingot],
    bronze_ingot: ['bronze', MB.ingot], brass_ingot: ['brass', MB.ingot],
    electrum_ingot: ['electrum', MB.ingot], rose_gold_ingot: ['rose_gold', MB.ingot],
    steel_ingot: ['steel', MB.ingot], cobalt_ingot: ['cobalt', MB.ingot],
    ardite_ingot: ['ardite', MB.ingot], manyullyn_ingot: ['manyullyn', MB.ingot],
    obsidian: ['obsidian', MB.ingot * 2],
    slime_ball: ['slime', MB.ingot],
    // 矿石方块直接入炉（掉落物之外的便捷入口）
    iron_ore: ['iron', MB.ore], deepslate_iron_ore: ['iron', MB.ore],
    gold_ore: ['gold', MB.ore], deepslate_gold_ore: ['gold', MB.ore],
    copper_ore: ['copper', MB.ore], deepslate_copper_ore: ['copper', MB.ore],
    tin_ore: ['tin', MB.ore], deepslate_tin_ore: ['tin', MB.ore],
    silver_ore: ['silver', MB.ore], deepslate_silver_ore: ['silver', MB.ore],
    lead_ore: ['lead', MB.ore], deepslate_lead_ore: ['lead', MB.ore],
    zinc_ore: ['zinc', MB.ore], deepslate_zinc_ore: ['zinc', MB.ore],
    aluminium_ore: ['aluminium', MB.ore], deepslate_aluminium_ore: ['aluminium', MB.ore],
  };

  const FLUID_IDS = Object.keys(MATERIALS).filter(k => MATERIALS[k].fluid);

  function get(mat) { return MATERIALS[mat] || null; }
  function isFluid(mat) { const m = MATERIALS[mat]; return !!(m && m.fluid); }
  function meltTemp(mat) { const m = MATERIALS[mat]; return m ? m.melt : null; }
  function meltable(key) { return MELTING[key] || null; }

  // 按合金表把流体池合并；返回 { tank, changed }
  // tank: { matId: mB }（返回新对象，不修改入参）
  function alloyTick(tank, alloyDefs) {
    const out = Object.assign({}, tank);
    let changed = false;
    const defs = alloyDefs || ALLOYS;
    for (let pass = 0; pass < 8; pass++) {
      let did = false;
      for (const a of defs) {
        const ids = Object.keys(a.ratio);
        let batches = Infinity;
        for (const id of ids) {
          const need = a.ratio[id] * MB.ingot;
          batches = Math.min(batches, Math.floor((out[id] || 0) / need));
        }
        if (!isFinite(batches) || batches <= 0) continue;
        let total = 0;
        for (const id of ids) {
          const use = a.ratio[id] * MB.ingot * batches;
          out[id] -= use;
          if (out[id] <= 0) delete out[id];
          total += use;
        }
        out[a.id] = (out[a.id] || 0) + total;
        did = true; changed = true;
      }
      if (!did) break;
    }
    return { tank: out, changed };
  }

  // 工具头部属性 → 由三部件合成的工具属性
  // parts: { head: matId, handle?: matId, extra?: matId }
  function toolStats(parts) {
    const h = get(parts.head);
    if (!h) return null;
    const hd = parts.handle ? get(parts.handle) : null;
    const ex = parts.extra ? get(parts.extra) : null;
    const handleMul = hd ? hd.handle : 1;
    const durMul = ex ? 1 + (ex.head.dur / h.head.dur) * 0.1 : 1;
    return {
      durability: Math.round(h.head.dur * handleMul * durMul),
      speed: +(h.head.speed * (hd ? 1 : 1)).toFixed(2),
      attack: +(h.head.atk + (ex ? ex.head.atk * 0.25 : 0)).toFixed(2),
      tier: h.tier,
      traits: [].concat(h.traits, hd ? hd.traits : [], ex ? ex.traits : []).filter((v, i, a) => a.indexOf(v) === i),
    };
  }

  return {
    MB, MATERIALS, ALLOYS, MELTING, FLUID_IDS,
    get, isFluid, meltTemp, meltable, alloyTick, toolStats,
  };
});
