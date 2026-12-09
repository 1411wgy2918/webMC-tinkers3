'use strict';
// ---------------------------------------------------------------------------
// 冶炼炉核心逻辑（纯函数，无 DOM 依赖）
// - 多方块结构扫描：由控制器锚点推导内腔矩形
// - 冶炼模拟：燃料升温度 → 达到熔点后熔化 → 自动合金
// ---------------------------------------------------------------------------
(function (root, factory) {
  const M = (typeof module !== 'undefined' && module.exports) ? require('./materials.js') : root.TC.Materials;
  const api = factory(M);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.TC = root.TC || {};
  root.TC.Smeltery = api;
})(typeof window !== 'undefined' ? window : globalThis, function (M) {

  const AIR = 0;
  const MAX_SIZE = 5;       // 内腔单边最大格数（外壁 7x7）
  const MAX_HEIGHT = 5;

  // ---- 结构扫描 -----------------------------------------------------------
  // world: { getBlock(x,y,z) -> id }
  // ids: { shell: [id...], controller: [id...], drain: [id...] }
  function scanSmeltery(world, cx, cy, cz, ids) {
    const shell = new Set(ids.shell.concat(ids.controller, ids.drain));
    const ctrl = new Set(ids.controller);
    const drain = new Set(ids.drain);
    const isShell = (id) => shell.has(id);
    const air = (x, y, z) => world.getBlock(x, y, z) === AIR;

    // 1) 从控制器向四个水平方向找内腔第一格空气
    let seed = null;
    for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      let sx = cx + dx, sz = cz + dz;
      for (let step = 0; step < 2; step++, sx += dx, sz += dz) {
        if (air(sx, cy, sz) && isShell(world.getBlock(sx, cy - 1, sz))) { seed = [sx, cy, sz]; break; }
      }
      if (seed) break;
    }
    if (!seed) return { ok: false, reason: 'no-cavity' };
    const [sx, sy, sz] = seed;

    if (!isShell(world.getBlock(sx, sy - 1, sz))) return { ok: false, reason: 'no-floor' };

    // 2) 校验一个候选矩形
    function validate(minX, maxX, minZ, maxZ, floorY, h) {
      // 内腔必须全空
      for (let y = floorY; y < floorY + h; y++)
        for (let x = minX; x <= maxX; x++)
          for (let z = minZ; z <= maxZ; z++)
            if (!air(x, y, z)) return false;
      // 地板
      for (let x = minX; x <= maxX; x++)
        for (let z = minZ; z <= maxZ; z++)
          if (!isShell(world.getBlock(x, floorY - 1, z))) return false;
      // 四周墙壁（含控制器/排液口）
      for (let y = floorY; y < floorY + h; y++) {
        for (let x = minX; x <= maxX; x++) {
          if (!isShell(world.getBlock(x, y, minZ - 1))) return false;
          if (!isShell(world.getBlock(x, y, maxZ + 1))) return false;
        }
        for (let z = minZ; z <= maxZ; z++) {
          if (!isShell(world.getBlock(minX - 1, y, z))) return false;
          if (!isShell(world.getBlock(maxX + 1, y, z))) return false;
        }
      }
      // 顶部开放
      for (let x = minX; x <= maxX; x++)
        for (let z = minZ; z <= maxZ; z++)
          if (!air(x, floorY + h, z)) return false;
      return true;
    }

    // 3) 沿四个方向直线找出内腔边界（内腔必须为开放矩形）
    const walk = (dx, dz) => {
      let x = sx, z = sz;
      while (air(x + dx, sy, z + dz)) { x += dx; z += dz; }
      return [x, z];
    };
    let [minX, minZ] = walk(-1, 0);
    let [maxX] = walk(1, 0);
    let [, maxZ] = walk(0, 1);
    const [, minZ2] = walk(0, -1);
    if (minZ2 < minZ) minZ = minZ2;

    let h = 1;
    if (!validate(minX, maxX, minZ, maxZ, sy, h)) return { ok: false, reason: 'invalid-seed' };
    while (h < MAX_HEIGHT && validate(minX, maxX, minZ, maxZ, sy, h + 1)) h++;

    // 4) 找控制器与排液口
    let hasCtrl = false, hasDrain = false;
    const interior = [];
    for (let y = sy; y < sy + h; y++)
      for (let x = minX; x <= maxX; x++)
        for (let z = minZ; z <= maxZ; z++) interior.push([x, y, z]);
    for (let y = sy; y < sy + h; y++) {
      for (let x = minX - 1; x <= maxX + 1; x++) {
        for (let z = minZ - 1; z <= maxZ + 1; z++) {
          const inRing = (x < minX || x > maxX || z < minZ || z > maxZ) &&
            x >= minX - 1 && x <= maxX + 1 && z >= minZ - 1 && z <= maxZ + 1;
          if (!inRing) continue;
          const id = world.getBlock(x, y, z);
          if (ctrl.has(id)) hasCtrl = true;
          if (drain.has(id)) hasDrain = true;
        }
      }
    }
    if (!hasCtrl) return { ok: false, reason: 'no-controller' };
    if (!hasDrain) return { ok: false, reason: 'no-drain' };

    return {
      ok: true,
      interior,
      volume: interior.length,
      minX, maxX, minZ, maxZ,
      floorY: sy, height: h,
      controller: [cx, cy, cz],
    };
  }

  // ---- 冶炼模拟 -----------------------------------------------------------
  function createState() {
    return { tank: {}, temp: 20, fuel: 0, queue: [], capacity: Infinity, input: null, fuelStack: null };
  }

  function addMelting(state, mat, mb) {
    state.queue.push({ mat, mb, progress: 0 });
  }

  // 按物品名入炉；返回是否成功
  function addItemKey(state, key) {
    const r = M.meltable(key);
    if (!r) return false;
    addMelting(state, r[0], r[1]);
    return true;
  }

  // 每 tick 推进。opts: { heatRate, coolRate, maxTemp }
  function tick(state, opts) {
    const o = Object.assign({ heatRate: 14, coolRate: 3, maxTemp: 2000 }, opts || {});
    const events = [];
    if (state.fuel > 0) {
      state.fuel--;
      state.temp = Math.min(o.maxTemp, state.temp + o.heatRate);
    } else {
      state.temp = Math.max(20, state.temp - o.coolRate);
    }
    // 熔化
    const rest = [];
    for (const q of state.queue) {
      const mt = M.meltTemp(q.mat);
      if (mt == null || state.temp < mt) { rest.push(q); continue; }
      if (totalFluid(state) + q.mb > state.capacity) { rest.push(q); continue; }  // 流体池已满
      const rate = 2 + (state.temp - mt) / 40;   // mB / tick
      q.progress += rate;
      if (q.progress >= q.mb) {
        state.tank[q.mat] = (state.tank[q.mat] || 0) + q.mb;
        events.push({ type: 'melted', mat: q.mat, mb: q.mb });
      } else rest.push(q);
    }
    state.queue = rest;
    // 合金
    const res = M.alloyTick(state.tank);
    if (res.changed) { state.tank = res.tank; events.push({ type: 'alloy' }); }
    return events;
  }

  // 从流体池抽取；返回实际抽取量
  function pour(state, mat, mb) {
    const has = state.tank[mat] || 0;
    const take = Math.min(has, mb);
    if (take <= 0) return 0;
    state.tank[mat] = has - take;
    if (state.tank[mat] <= 0) delete state.tank[mat];
    return take;
  }

  function totalFluid(state) {
    let n = 0;
    for (const k in state.tank) n += state.tank[k];
    return n;
  }

  return { scanSmeltery, createState, addMelting, addItemKey, tick, pour, totalFluid, AIR, MAX_SIZE, MAX_HEIGHT };
});
