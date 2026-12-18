/* Language registry. Each lang/<code>.js file fills its own levels with GP.defineLang(). */
window.GP = window.GP || {};

GP.LANGS = [
  { code: 'en', name: 'English',  nativeName: 'English',  levels: [], topics: [], byId: {} },
  { code: 'hr', name: 'Croatian', nativeName: 'Hrvatski', levels: [], topics: [], byId: {} },
  { code: 'sq', name: 'Albanian', nativeName: 'Shqip',    levels: [], topics: [], byId: {} },
];

GP.slug = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);

/* levels: [{id:'A0', name:'Absolute Beginner', topics:[[title, symbol]], extras:[[title, symbol]]}]
   Ids come from the title, so inserting a topic later does not shift anyone's progress.
   moved: {oldId: newId} for topics a newer list replaced; their saved progress moves to the new id. */
GP.defineLang = (code, levels, { moved = {} } = {}) => {
  const L = GP.LANGS.find(l => l.code === code);
  if (!L) return;
  const seen = new Set();
  let n = 0;
  const make = (lv, row, extra) => {
    const [t, sym] = row;
    let id = lv.id.toLowerCase() + '-' + GP.slug(t);
    while (seen.has(id)) id += '-2';
    seen.add(id);
    return { id, t, sym, extra, lvl: lv.id, n: ++n };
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
  L.moved = moved;
};
