'use strict';
// ---------------------------------------------------------------------------
// 匠魂3 (Tinkers' Construct 3) for OpusMC — 模组入口
// 仅单人。所有机制逻辑放在 tc/*-core.js（无 DOM 依赖），本文件只做宿主适配。
// ---------------------------------------------------------------------------
(function () {
  const VERSION = '0.1.0-m0';

  const Tinkers = {
    version: VERSION,
    game: null,
    booted: false,

    // ---- 生命周期 -------------------------------------------------------
    boot(game) {
      if (this.booted) return;
      this.game = game;
      this.booted = true;
      if (this.runtimeReady()) {
        TC.Tools.installHooks();
        TC.toolName = (tc, key) => TC.Tables.toolName(tc && tc.parts, (tc && tc.type) || (key || '').slice(3));
      }
      // 记录用户设置的视距基准，供自适应使用
      if (!Game.prototype.__tcPerfHook) {
        Game.prototype.__tcPerfHook = true;
        const o = Game.prototype.applySettings;
        Game.prototype.applySettings = function () { o.call(this); this.__tcBaseRD = this.settings.renderDist; };
        game.__tcBaseRD = game.settings.renderDist;
      }
      if (TC.Commands) TC.Commands.install();
      console.info('[Tinkers] 匠魂3 v' + VERSION + ' 已加载');
      this.chat('匠魂3 v' + VERSION + ' 已加载');
    },

    chat(msg, color) {
      const g = this.game;
      if (g && g.ui && g.ui.message) g.ui.message(msg, color || '#FFFFFF');
    },

    // ---- 埋点 1：每 20TPS tick -----------------------------------------
    tick(game) {
      this.game = game;
      if (this.runtimeReady()) TC.Runtime.tick(game);
      if (window.TC && TC.Perf) TC.Perf.tick(game);
    },

    runtimeReady() {
      return !!(window.TC && TC.Runtime && TC.SmelteryScreen && TC.BLOCK_IDS &&
        TC.Tables && TC.Tools && TC.PartBuilderScreen && TC.TinkerStationScreen && TC.CastingScreen);
    },
    // ---- 埋点 2：方块交互分发 ------------------------------------------
    onUseBlock(game, action, x, y, z) {
      if (!this.runtimeReady()) return;
      if (action === 'tc:controller' || action === 'tc:drain') { TC.Runtime.open(game, x, y, z); return; }
      if (action === 'tc:part_builder') { game.ui.open(new TC.PartBuilderScreen(game)); return; }
      if (action === 'tc:tinker_station') { game.ui.open(new TC.TinkerStationScreen(game)); return; }
      if (action === 'tc:casting_table') { TC.Runtime.openCasting(game, x, y, z, false); return; }
      if (action === 'tc:casting_basin') { TC.Runtime.openCasting(game, x, y, z, true); return; }
      this.chat('该方块功能将在后续版本开放', '#AAAAAA');
    },

    // ---- 埋点 3：攻击伤害 ----------------------------------------------
    modifyAttack(game, dmg, held) {
      if (held && held.tc && held.tc.stats) return held.tc.stats.attack;
      return dmg;
    },

    // ---- 埋点 4：挖掘速度 ----------------------------------------------
    modifyBreakSpeed(game, speed, blockId, held) {
      if (held && held.tc && held.tc.stats) {
        const b = BLOCKS[blockId];
        if (!b || b.hardness === 0) return speed;
        const ok = TC.Tables.canHarvestBlock(b, held) !== false;
        return held.tc.stats.speed / b.hardness / (ok ? 30 : 100);
      }
      return speed;
    },

    // ---- 埋点 5：存档附加数据 ------------------------------------------
    serialize(game) {
      return this.runtimeReady() ? TC.Runtime.serialize(game) : null;
    },

    deserialize(game, data) {
      if (this.runtimeReady()) TC.Runtime.deserialize(game, data);
    },
  };

  window.Tinkers = Tinkers;

  // main.js 已先执行并创建 window.game；这里直接 boot（若尚未创建则轮询等待）
  if (window.game) Tinkers.boot(window.game);
  else {
    const t = setInterval(() => {
      if (window.game) { clearInterval(t); Tinkers.boot(window.game); }
    }, 50);
  }
})();
