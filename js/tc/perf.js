'use strict';
// ---------------------------------------------------------------------------
// 性能等价物（钠/锂/铁氧体）
// 说明：宿主本身已具备视锥剔除、按区块 VAO 合批、网格构建预算、远处区块卸载；
// 这里补充 FPS 自适应视距（钠风格）与相关开关。
// ---------------------------------------------------------------------------
(function (root) {
  const P = { enabled: true, min: 4, last: 0, bad: 0, good: 0 };

  function reset(game) {
    P.bad = 0; P.good = 0; P.last = 0;
  }

  function tick(game) {
    if (!P.enabled || !game || game.state !== 'play') return;
    const now = performance.now();
    if (now - P.last < 2000) return;
    P.last = now;
    const fps = game.fps || 0;
    if (!fps) return;
    const base = game.__tcBaseRD || game.settings.renderDist;
    let rd = game.settings.renderDist;

    if (fps < 28) P.bad++; else P.bad = 0;
    if (fps >= 55) P.good++; else P.good = 0;

    if (P.bad >= 2 && rd > P.min) { rd--; P.bad = 0; P.good = 0; }
    else if (P.good >= 3 && rd < base) { rd++; P.good = 0; }

    if (rd !== game.settings.renderDist) {
      game.settings.renderDist = rd;
      game.renderer.renderDist = rd;
      game._lastCC = null;
      game.genQueue = [];
      game.ui.message('[钠] FPS ' + fps + '，视距自动调整为 ' + rd + ' 区块', '#88CCFF');
    }
  }

  function setEnabled(v) { P.enabled = !!v; }

  root.TC = root.TC || {};
  root.TC.Perf = { tick, reset, setEnabled, P };
})(typeof window !== 'undefined' ? window : globalThis);
