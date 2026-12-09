'use strict';
// ---------------------------------------------------------------------------
// JEI 等价物：配方索引（纯函数）
// entry: { kind, station, inputs:[{key?,text?,count?}], outputs:[...], note? }
// ---------------------------------------------------------------------------
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.TC = root.TC || {};
  root.TC.JeiCore = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {

  function push(map, key, entry) {
    if (!key) return;
    if (!map.has(key)) map.set(key, []);
    const list = map.get(key);
    if (!list.includes(entry)) list.push(entry);
  }

  function build(entries) {
    const byMake = new Map(), byUse = new Map();
    for (const e of entries) {
      for (const o of e.outputs || []) push(byMake, o.key, e);
      for (const i of e.inputs || []) push(byUse, i.key, e);
    }
    return { entries, byMake, byUse };
  }

  function search(entries, query) {
    const q = (query || '').trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(e => {
      const hay = [e.kind, e.station, e.note].concat(
        (e.inputs || []).map(i => i.key || i.text || ''),
        (e.outputs || []).map(o => o.key || o.text || '')
      ).join(' ').toLowerCase();
      return hay.includes(q);
    });
  }

  function make(index, key) { return (index.byMake.get(key) || []).filter(e => (e.outputs || []).length); }
  function use(index, key) { return index.byUse.get(key) || []; }

  return { build, search, make, use };
});
