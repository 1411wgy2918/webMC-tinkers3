'use strict';
// ---------------------------------------------------------------------------
// 图集扩展：在 Renderer 建图集前，向 ASSETS.strip 追加程序化 16x16 图块。
// 这样不需要外部素材，也不改动渲染管线。
// ---------------------------------------------------------------------------
(function (root) {
  const A = { drawers: {}, installed: false, readyPromise: null };

  // 同步登记图层（立即分配层号，绘制延后到 ready）
  A.register = function (name, drawFn) {
    if (ASSETS.tiles[name] !== undefined) return ASSETS.tiles[name];
    const idx = ASSETS.count++;
    ASSETS.tiles[name] = idx;
    A.drawers[idx] = drawFn;
    return idx;
  };

  // ---- 像素遮罩工具 ------------------------------------------------------
  const MASK = {
    ingot: [
      '................', '................', '................', '................',
      '................', '.....######.....', '....########....', '...##########...',
      '..############..', '..############..', '..############..', '...##########...',
      '................', '................', '................', '................',
    ],
    blob: [
      '................', '................', '......####......', '....########....',
      '...##########...', '...##########...', '..############..', '..############..',
      '..############..', '...##########...', '....########....', '.....######.....',
      '................', '................', '................', '................',
    ],
    nugget: [
      '................', '................', '................', '................',
      '................', '................', '.....####.......', '....######......',
      '....######......', '.....####.......', '................', '................',
      '................', '................', '................', '................',
    ],
    blade: [
      '................', '.............##.', '............###.', '...........###..',
      '..........###...', '.........###....', '........###.....', '.......###......',
      '......###.......', '.....###........', '....###.........', '...###..........',
      '..###...........', '..##............', '................', '................',
    ],
    pickaxe_head: [
      '................', '..##........##..', '.####......####.', '.#####....#####.',
      '..####....####..', '...###....###...', '....##....##....', '.....#....#.....',
      '......####......', '.......##.......', '.......##.......', '................',
      '................', '................', '................', '................',
    ],
    shovel_head: [
      '................', '................', '.......##.......', '......####......',
      '......####......', '.....######.....', '.....######.....', '......####......',
      '.......##.......', '.......##.......', '.......##.......', '................',
      '................', '................', '................', '................',
    ],
    axe_head: [
      '................', '.....######.....', '....########....', '...########.....',
      '...########.....', '...#######......', '...######.......', '...#####........',
      '...####.........', '...###..........', '...##...........', '................',
      '................', '................', '................', '................',
    ],
    handle: [
      '................', '.............##.', '.............##.', '............##..',
      '...........##...', '..........##....', '.........##.....', '........##......',
      '.......##.......', '......##........', '.....##.........', '....##..........',
      '...##...........', '..##............', '..##............', '................',
    ],
    binding: [
      '................', '................', '................', '................',
      '....########....', '...##......##...', '...##......##...', '...##......##...',
      '...##......##...', '...##......##...', '....########....', '................',
      '................', '................', '................', '................',
    ],
    plate: [
      '................', '................', '................', '................',
      '....########....', '...##########...', '...##########...', '...##########...',
      '...##########...', '...##########...', '...##########...', '....########....',
      '................', '................', '................', '................',
    ],
    sword: [
      '................', '.............##.', '............###.', '...........###..',
      '..........###...', '.........###....', '........###.....', '.......###......',
      '......###.......', '.....######.....', '....###..###....', '...##......##...',
      '................', '................', '................', '................',
    ],
  };

  // 在 16x16 上画遮罩
  function paintMask(ctx, mask, color, shadeColor) {
    for (let y = 0; y < 16; y++) {
      const row = mask[y] || '';
      for (let x = 0; x < 16; x++) {
        if (row[x] !== '#') continue;
        ctx.fillStyle = (shadeColor && x + y > 18) ? shadeColor : color;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.min(255, Math.max(0, ((n >> 16) & 255) * f | 0));
    const g = Math.min(255, Math.max(0, ((n >> 8) & 255) * f | 0));
    const b = Math.min(255, Math.max(0, (n & 255) * f | 0));
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }
  A.shade = shade;

  // 物品图标：遮罩 + 主色
  A.iconShape = function (name, shape, color, bg) {
    A.register(name, (ctx) => {
      if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, 16, 16); }
      paintMask(ctx, MASK[shape] || MASK.blob, color, shade(color, 0.7));
    });
  };

  // 模具/图案：同形状但灰/木色底
  A.iconTool = function (name, toolType, color) {
    A.register(name, (ctx) => {
      paintMask(ctx, MASK[toolType] || MASK.blade, color, shade(color, 0.65));
    });
  };

  // 矿石纹理：石头底 + 金属色斑
  A.oreTile = function (name, color) {
    A.register(name, (c) => {
      c.fillStyle = '#7a7a7a'; c.fillRect(0, 0, 16, 16);
      c.fillStyle = '#6a6a6a';
      for (let i = 0; i < 16; i += 4) { c.fillRect(0, i, 16, 1); c.fillRect(i, 0, 1, 16); }
      c.fillStyle = color;
      const spots = [[3, 3], [9, 2], [5, 8], [11, 9], [7, 12], [2, 11], [12, 5], [8, 6]];
      for (const [x, y] of spots) { c.fillRect(x, y, 2, 2); c.fillRect(x + 1, y + 1, 1, 1); }
    });
  };

  // ---- 方块纹理 ----------------------------------------------------------
  function bricks(ctx, base, mortar, light) {
    ctx.fillStyle = mortar; ctx.fillRect(0, 0, 16, 16);
    for (let row = 0; row < 4; row++) {
      const y = row * 4;
      const off = row % 2 ? 0 : 4;
      for (let i = -1; i < 3; i++) {
        const x = off + i * 8;
        ctx.fillStyle = ((i + row) % 3 === 0) ? light : base;
        ctx.fillRect(Math.max(0, x + 1), y + 1, Math.min(7, 16 - x - 1), 3);
      }
    }
  }

  A.blockTiles = function () {
    A.register('tc_scorched_brick', (c) => {
      bricks(c, '#4a4038', '#2a241e', '#5d5246');
    });
    A.register('tc_seared_glass', (c) => {
      c.fillStyle = '#2a241e'; c.fillRect(0, 0, 16, 16);
      c.fillStyle = 'rgba(160,220,255,0.30)'; c.fillRect(2, 2, 12, 12);
      c.fillStyle = 'rgba(220,245,255,0.65)'; c.fillRect(3, 3, 2, 10); c.fillRect(5, 3, 1, 6);
      c.fillStyle = '#4a4038'; c.fillRect(0, 0, 16, 1); c.fillRect(0, 15, 16, 1);
      c.fillRect(0, 0, 1, 16); c.fillRect(15, 0, 1, 16);
    });
    A.register('tc_controller_face', (c) => {
      bricks(c, '#4a4038', '#2a241e', '#5d5246');
      c.fillStyle = '#8a5a2a'; c.fillRect(3, 3, 10, 10);
      c.fillStyle = '#1a1410'; c.fillRect(4, 5, 2, 2); c.fillRect(7, 5, 2, 2); c.fillRect(10, 5, 2, 2);
      c.fillStyle = '#ff9d3c'; c.fillRect(4, 9, 8, 2);
    });
    A.register('tc_drain_face', (c) => {
      bricks(c, '#4a4038', '#2a241e', '#5d5246');
      c.fillStyle = '#1a1410'; c.fillRect(5, 6, 6, 6);
      c.fillStyle = '#8a5a2a'; c.fillRect(4, 5, 8, 1); c.fillRect(4, 12, 8, 1);
    });
    A.register('tc_tank_face', (c) => {
      c.fillStyle = '#3a332c'; c.fillRect(0, 0, 16, 16);
      c.fillStyle = '#2a241e'; c.fillRect(0, 0, 16, 2); c.fillRect(0, 14, 16, 2);
      c.fillStyle = 'rgba(255,140,60,0.75)'; c.fillRect(2, 5, 12, 8);
      c.fillStyle = 'rgba(255,200,120,0.55)'; c.fillRect(3, 6, 3, 2);
    });
    A.register('tc_casting_table_top', (c) => {
      c.fillStyle = '#6b6259'; c.fillRect(0, 0, 16, 16);
      c.fillStyle = '#857a6e'; c.fillRect(1, 1, 14, 14);
      c.fillStyle = '#5a5148'; c.fillRect(4, 4, 8, 8);
      c.fillStyle = '#3f372f'; c.fillRect(5, 5, 6, 6);
    });
    A.register('tc_casting_basin_top', (c) => {
      c.fillStyle = '#4a4038'; c.fillRect(0, 0, 16, 16);
      c.fillStyle = '#5d5246'; c.fillRect(1, 1, 14, 2);
      c.fillStyle = '#1a1410'; c.fillRect(2, 4, 12, 10);
      c.fillStyle = '#2a241e'; c.fillRect(3, 5, 10, 8);
    });
    A.register('tc_part_builder', (c) => {
      c.fillStyle = '#9c7f4e'; c.fillRect(0, 0, 16, 16);
      c.fillStyle = '#7a6138'; for (let i = 0; i < 16; i += 4) c.fillRect(0, i, 16, 1);
      c.fillStyle = '#5a4a2a'; c.fillRect(2, 10, 12, 4);
      c.fillStyle = '#2a241e'; c.fillRect(4, 11, 8, 1);
    });
    A.register('tc_tinker_station', (c) => {
      c.fillStyle = '#8a7a5a'; c.fillRect(0, 0, 16, 16);
      c.fillStyle = '#6b5c40'; c.fillRect(0, 0, 16, 3);
      c.fillStyle = '#3a3a3a'; c.fillRect(3, 5, 10, 6);
      c.fillStyle = '#6a6a6a'; c.fillRect(4, 6, 8, 2);
      c.fillStyle = '#8a5a2a'; c.fillRect(6, 10, 4, 3);
    });
  };

  // ---- 装配 --------------------------------------------------------------
  A.ready = function () {
    if (A.readyPromise) return A.readyPromise;
    A.readyPromise = (async () => {
      const img = await loadImage(ASSETS.strip);
      const n = ASSETS.count;
      const cv = document.createElement('canvas');
      cv.width = 16; cv.height = 16 * n;
      const cx = cv.getContext('2d');
      cx.imageSmoothingEnabled = false;
      cx.drawImage(img, 0, 0);
      for (const idx in A.drawers) {
        cx.save();
        cx.translate(0, (+idx) * 16);
        try { A.drawers[idx](cx); } catch (e) { console.warn('[Tinkers] tile draw failed', idx, e); }
        cx.restore();
      }
      ASSETS.strip = cv.toDataURL('image/png');
    })();
    return A.readyPromise;
  };

  A.install = function () {
    if (A.installed || typeof Renderer === 'undefined') return;
    A.installed = true;
    const orig = Renderer.prototype.init;
    Renderer.prototype.init = async function () {
      try { await A.ready(); } catch (e) { console.warn('[Tinkers] atlas build failed', e); }
      return orig.apply(this, arguments);
    };
  };

  root.TC = root.TC || {};
  root.TC.Atlas = A;
  A.install();
})(typeof window !== 'undefined' ? window : globalThis);
