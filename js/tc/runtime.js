'use strict';
// ---------------------------------------------------------------------------
// 冶炼炉运行时：结构缓存、每 tick 推进、存档序列化
// ---------------------------------------------------------------------------
(function (root) {
  const S = root.TC.Smeltery;
  const M = root.TC.Materials;

  const SCAN_EVERY = 40;   // 每 2 秒重校验一次结构
  const CAP_PER_BLOCK = 810; // 每格内腔 9 锭容量

  function ids() {
    const B = root.TC.BLOCK_IDS;
    return {
      shell: [B.scorched, B.glass, B.controller, B.drain, B.tank],
      controller: [B.controller],
      drain: [B.drain],
    };
  }

  function mapOf(game) {
    if (!game.__tcSmeltery) game.__tcSmeltery = new Map();
    return game.__tcSmeltery;
  }

  function key(x, y, z) { return x + ',' + y + ',' + z; }

  function scanAt(game, cx, cy, cz) {
    if (!game || !game.world) return { ok: false, reason: 'no-world' };
    return S.scanSmeltery(game.world, cx, cy, cz, ids());
  }

  // 找到入口方块（控制器或排液口）对应的冶炼炉
  function findEntry(game, x, y, z) {
    const B = root.TC.BLOCK_IDS;
    const id = game.world.getBlock(x, y, z);
    let ctrl = null;
    if (id === B.controller) ctrl = [x, y, z];
    else {
      // 在附近找控制器
      for (let dx = -8; dx <= 8 && !ctrl; dx++)
        for (let dy = -4; dy <= 4 && !ctrl; dy++)
          for (let dz = -8; dz <= 8 && !ctrl; dz++)
            if (game.world.getBlock(x + dx, y + dy, z + dz) === B.controller) ctrl = [x + dx, y + dy, z + dz];
    }
    if (!ctrl) return null;
    const k = key(ctrl[0], ctrl[1], ctrl[2]);
    const map = mapOf(game);
    let entry = map.get(k);
    const st = scanAt(game, ctrl[0], ctrl[1], ctrl[2]);
    if (!entry) {
      if (!st.ok) return { ok: false, reason: st.reason };
      const state = S.createState();
      state.capacity = CAP_PER_BLOCK * st.volume;
      entry = { key: k, ctrl, state, structure: st, valid: true, checked: 0 };
      map.set(k, entry);
    } else {
      entry.structure = st;
      entry.valid = st.ok;
      if (st.ok) entry.state.capacity = CAP_PER_BLOCK * st.volume;
    }
    return entry;
  }

  function open(game, x, y, z) {
    const entry = findEntry(game, x, y, z);
    if (!entry) return game.ui.message('这里不是冶炼炉控制器', '#FF5555');
    if (entry.ok === false) {
      const why = { 'no-cavity': '内腔未形成', 'no-floor': '底部不是焦黑砖', 'invalid-seed': '结构不完整', 'no-controller': '缺少控制器', 'no-drain': '缺少排液口' }[entry.reason] || '结构错误';
      return game.ui.message('冶炼炉无效：' + why, '#FF5555');
    }
    if (!entry.valid) return game.ui.message('冶炼炉结构已损坏', '#FF5555');
    game.ui.open(new root.TC.SmelteryScreen(game, entry));
  }

  function openCasting(game, x, y, z, basin) {
    const entry = findEntry(game, x, y, z);
    if (!entry) return game.ui.message('8 格内没有找到冶炼炉控制器', '#FF5555');
    if (entry.ok === false) return game.ui.message('附近冶炼炉结构无效', '#FF5555');
    if (!entry.valid) return game.ui.message('附近冶炼炉结构已损坏', '#FF5555');
    game.ui.open(new root.TC.CastingScreen(game, entry, basin));
  }

  function tick(game) {
    const map = mapOf(game);
    if (!map.size) return;
    const t = game.tickCount | 0;
    for (const [k, entry] of map) {
      if (t - entry.checked >= SCAN_EVERY) {
        entry.checked = t;
        const st = scanAt(game, entry.ctrl[0], entry.ctrl[1], entry.ctrl[2]);
        entry.valid = st.ok;
        if (st.ok) { entry.structure = st; entry.state.capacity = CAP_PER_BLOCK * st.volume; }
      }
      if (!entry.valid) continue;
      const state = entry.state;

      // 投放输入
      if (state.input) {
        const def = ITEMS[state.input.id];
        const rec = def && M.meltable(def.key);
        if (rec && totalOf(state) + rec[1] <= state.capacity) {
          state.queue.push({ mat: rec[0], mb: rec[1], progress: 0 });
          state.input.count--;
          if (state.input.count <= 0) state.input = null;
        }
      }
      // 补充燃料
      if (state.fuel <= 0 && state.fuelStack) {
        const v = fuelValue(state.fuelStack.id);
        if (v > 0) {
          state.fuel += v;
          state.fuelStack.count--;
          if (state.fuelStack.count <= 0) state.fuelStack = null;
        } else state.fuelStack = null;
      }
      S.tick(state);
    }
  }

  function totalOf(state) { return S.totalFluid(state); }

  function serialize(game) {
    const map = mapOf(game);
    const out = { v: 1, smelteries: [] };
    for (const [k, e] of map) {
      out.smelteries.push({ key: k, ctrl: e.ctrl, state: {
        tank: e.state.tank, temp: e.state.temp, fuel: e.state.fuel,
        queue: e.state.queue, input: e.state.input, fuelStack: e.state.fuelStack,
      } });
    }
    return out;
  }

  function deserialize(game, data) {
    const map = mapOf(game);
    map.clear();
    if (!data || !data.smelteries) return;
    for (const rec of data.smelteries) {
      const st = S.createState();
      Object.assign(st, rec.state || {});
      if (!st.tank) st.tank = {};
      if (!st.queue) st.queue = [];
      map.set(rec.key, { key: rec.key, ctrl: rec.ctrl, state: st, structure: null, valid: true, checked: -SCAN_EVERY });
    }
  }

  root.TC = root.TC || {};
  root.TC.Runtime = { findEntry, open, openCasting, tick, serialize, deserialize, mapOf, CAP_PER_BLOCK };
})(typeof window !== 'undefined' ? window : globalThis);
