'use strict';
// ---------------------------------------------------------------------------
// /tc 命令：帮助、查看、导出/导入、性能开关、调试发放
// ---------------------------------------------------------------------------
(function (root) {
  function b64encode(str) {
    return btoa(unescape(encodeURIComponent(str)));
  }
  function b64decode(str) {
    return decodeURIComponent(escape(atob(str)));
  }

  function handle(game, text) {
    const ui = game.ui;
    const args = text.trim().split(/\s+/);
    const sub = (args[1] || 'help').toLowerCase();
    const T = root.TC;

    if (sub === 'help') {
      ui.message('匠魂命令: /tc help | info | check | export | import <数据> | perf on|off | give <物品> [数量] [材料]', '#FFFF55');
      return;
    }
    if (sub === 'info') {
      const map = T.Runtime.mapOf(game);
      let lines = 0, fluid = 0;
      for (const [, e] of map) { lines++; fluid += T.Smeltery.totalFluid(e.state); }
      ui.message('冶炼炉 ' + lines + ' 座，流体合计 ' + fluid + 'mB；工具用 U/R 查看配方', '#AAAAAA');
      return;
    }
    if (sub === 'check') {
      const out = [];
      out.push(BLOCKS[T.BLOCK_IDS.scorched] && BLOCKS[T.BLOCK_IDS.scorched].key === 'scorched_brick' ? '方块✓' : '方块✗');
      out.push(ITEM_KEY['part_blade'] !== undefined && ITEM_KEY['tc_pickaxe'] !== undefined ? '物品✓' : '物品✗');
      out.push(Object.keys(ASSETS.tiles).filter(k => k.startsWith('tc_')).length >= 15 ? '纹理✓' : '纹理✗');
      out.push(Game.prototype.__tcHooked ? '工具钩子✓' : '工具钩子✗');
      out.push(T.PartBuilderScreen && T.TinkerStationScreen && T.CastingScreen && T.SmelteryScreen ? '界面✓' : '界面✗');
      out.push(T.JEI && T.JEI.compile().length > 100 ? 'JEI✓' : 'JEI✗');
      out.push(typeof T.Perf !== 'undefined' ? '优化✓' : '优化✗');
      ui.message('[匠魂自检] ' + out.join('  '), out.every(s => s.endsWith('✓')) ? '#55FF55' : '#FFAA55');
      return;
    }
    if (sub === 'export') {
      try {
        const data = { v: 1, tinkers: T.Runtime.serialize(game) };
        const s = b64encode(JSON.stringify(data));
        ui.message('匠魂存档数据（复制保存）:', '#55FF55');
        ui.message(s, '#AAAAAA');
      } catch (e) { ui.message('导出失败: ' + e.message, '#FF5555'); }
      return;
    }
    if (sub === 'import') {
      const raw = args.slice(2).join('');
      if (!raw) return ui.message('用法: /tc import <导出的数据>', '#FF5555');
      try {
        const obj = JSON.parse(b64decode(raw));
        if (obj && obj.tinkers) T.Runtime.deserialize(game, obj.tinkers);
        ui.message('匠魂数据已导入', '#55FF55');
      } catch (e) { ui.message('导入失败: ' + e.message, '#FF5555'); }
      return;
    }
    if (sub === 'perf') {
      const on = (args[2] || '').toLowerCase() !== 'off';
      T.Perf.setEnabled(on);
      ui.message('[钠] 自适应视距已' + (on ? '开启' : '关闭'), '#88CCFF');
      return;
    }
    if (sub === 'give') {
      const key = args[2];
      const n = Math.max(1, Math.min(64, parseInt(args[3] || '1', 10) || 1));
      if (!key || ITEM_KEY[key] === undefined) return ui.message('未知物品: ' + key, '#FF5555');
      const stack = makeStack(key, n);
      const mat = args[4];
      if (mat) {
        const d = ITEMS[stack.id];
        if (!T.Materials.get(mat)) return ui.message('未知材料: ' + mat, '#FF5555');
        if (d.tcPart || d.tcPattern || d.tcMold) stack.mat = mat;
      }
      const left = game.player.inv.add(stack);
      if (left) game.dropFromPlayer({ ...stack, count: left });
      ui.message('已发放 ' + n + ' × ' + key + (stack.mat ? '（' + T.Materials.get(stack.mat).cn + '）' : ''), '#55FF55');
      return;
    }
    ui.message('未知子命令: ' + sub + '（/tc help）', '#FF5555');
  }

  function install() {
    if (typeof window.runCommand !== 'function' || window.runCommand.__tc) return;
    const orig = window.runCommand;
    const wrapped = function (g, text) {
      if (text && text.startsWith('/tc')) { handle(g, text); return; }
      return orig(g, text);
    };
    wrapped.__tc = true;
    window.runCommand = wrapped;
  }

  root.TC = root.TC || {};
  root.TC.Commands = { handle, install };
})(typeof window !== 'undefined' ? window : globalThis);
