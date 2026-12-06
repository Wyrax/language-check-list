/* Language registry. Each lang/<code>.js file fills its own levels with GP.defineLang(). */
window.GP = window.GP || {};

GP.LANGS = [
  { code: 'en', name: 'English',  nativeName: 'English',  levels: [], topics: [], byId: {} },
  { code: 'hr', name: 'Croatian', nativeName: 'Hrvatski', levels: [], topics: [], byId: {} },
  { code: 'sq', name: 'Albanian', nativeName: 'Shqip',    levels: [], topics: [], byId: {} },
];

GP.slug = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);

/* levels: [{id:'A0', name:'Absolute Beginner', topics:[[title, symbol, seed?]], extras:[[title, symbol]]}]
   seed: 0 none, 1 learned, 2 practiced, 3 fluent (only used when a viewer has no saved progress).
   Ids come from the title, so inserting a topic later does not shift anyone's progress. */
GP.defineLang = (code, levels) => {
  const L = GP.LANGS.find(l => l.code === code);
  if (!L) return;
  const seen = new Set();
  let n = 0;
  const make = (lv, row, extra) => {
    const [t, sym, seed = 0] = row;
    let id = lv.id.toLowerCase() + '-' + GP.slug(t);
    while (seen.has(id)) id += '-2';
    seen.add(id);
    return { id, t, sym, seed, extra, lvl: lv.id, n: ++n };
  };
  L.levels = levels.map(lv => ({
    id: lv.id,
    name: lv.name,
    topics: [
      ...(lv.topics || []).map(r => make(lv, r, false)),
      ...(lv.extras || []).map(r => make(lv, r, true)),
    ],
  }));
  L.topics = L.levels.flatMap(l => l.topics);
  L.byId = Object.fromEntries(L.topics.map(t => [t.id, t]));
};
