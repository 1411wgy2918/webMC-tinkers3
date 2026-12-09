'use strict';
// ---------------------------------------------------------------------------
// 世界生成：把匠魂六种矿石加入区块地形（包裹原版 genOres，不改宿主文件）
// ---------------------------------------------------------------------------
(function (root) {
  if (typeof World === 'undefined' || World.prototype.__tcOre) return;
  World.prototype.__tcOre = true;

  const IDS = root.TC && root.TC.BLOCK_IDS && root.TC.BLOCK_IDS.ores;
  if (!IDS) return;

  // [方块id, 每区块矿脉数, 最低y, 最高y, 矿脉大小]
  const ORES = [
    [IDS.copper, 8, 5, 100, 14],
    [IDS.tin, 5, 5, 80, 10],
    [IDS.silver, 3, 5, 64, 9],
    [IDS.lead, 3, 5, 48, 8],
    [IDS.zinc, 3, 5, 64, 8],
    [IDS.aluminium, 4, 5, 90, 10],
  ];

  const orig = World.prototype.genOres;
  World.prototype.genOres = function (ch, rng) {
    orig.call(this, ch, rng);
    const B = ch.blocks, H = B.length / 256;
    const vein = (ore, count, ymin, ymax, size) => {
      for (let n = 0; n < count; n++) {
        let x = rng() * 16, y = ymin + rng() * (ymax - ymin), z = rng() * 16;
        const s = size * (0.6 + rng() * 0.6);
        for (let i = 0; i < s; i++) {
          const ix = x | 0, iy = y | 0, iz = z | 0;
          if (ix >= 0 && ix < 16 && iz >= 0 && iz < 16 && iy > 0 && iy < H) {
            const k = (iy << 8) | (iz << 4) | ix;
            if (B[k] === 1) B[k] = ore;  // 只替换石头
          }
          x += rng() * 2 - 1; y += rng() * 2 - 1; z += rng() * 2 - 1;
        }
      }
    };
    for (const [id, count, ymin, ymax, size] of ORES) vein(id, count, ymin, ymax, size);
  };
})(typeof window !== 'undefined' ? window : globalThis);
