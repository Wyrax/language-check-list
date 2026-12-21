/* Core: state, storage (per-person db with localStorage fallback), routing,
   stage changes, spaced review, stats, filters, lesson prompts, export/import. */
{
  const GP = window.GP;

  // App version, shown small beside the title and at the end of the footer. Bump both on every publish.
  // Two numbers, kept as text so that 0.40 doesn't become 0.4.
  GP.VERSION = '0.33';
  GP.RELEASED = '2026-12-22';

  GP.STAGES = ['Not started', 'Learned', 'Practiced', 'Fluent'];
  GP.MODES = {
    learn:    { label: 'Learn',         hint: 'Explanation, form table, examples, 3 check questions' },
    practice: { label: 'Practice',      hint: '10 exercises, one at a time, then a grade from 1 to 5' },
    fluency:  { label: 'Fluency check', hint: 'A role-play that needs it; feedback and a grade at the end' },
    review:   { label: 'Review',        hint: '5-minute refresher with quick questions' },
  };
  GP.MODE_BY_STAGE = ['learn', 'practice', 'fluency', 'review'];
  // These lessons end with a grade from 1 to 5 (5 is best), checked against the learner's goal (Settings).
  GP.GRADED = ['practice', 'fluency'];
  GP.VIEWS = [
    { id: 'workbook', label: 'Workbook' },
    { id: 'transit',  label: 'Transit map' },
    { id: 'tiles',    label: 'Tile grid' },
  ];
  const BOX = [2, 5, 12, 30, 75, 180]; // review intervals in days

  /* ---------- small helpers ---------- */
  const pad = n => String(n).padStart(2, '0');
  const today = GP.today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };
  const dnum = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
  const daysSince = s => Math.round(dnum(today()) - dnum(s));
  GP.fmtDate = s => {
    if (!s) return '';
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  };
  GP.esc = v => String(v ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isDate = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

  /* ---------- state ---------- */
  const S = GP.state = {
    lang: 'en',
    view: 'workbook',
    // Bonus topics start hidden; extrasSet records that the learner chose to show or hide them.
    settings: { explainIn: 'English', native: '', interests: '', showExtras: false, extrasSet: false, ai: 'claude', langs: [], goal: 4, hideLines: false },
    prog: {},                                   // code -> { items: { id: {s, at, rev, box, note} } }
    sel: { workbook: null, transit: null, tiles: null },
    filter: { q: '', status: 'all' },
    storage: 'loading',                         // loading | account | local
    storageNote: '',
    sampleOk: false,
    // Why Claude can or can't teach inside the page, shown in Settings: checking | ok | no_host | unavailable,
    // or the code a call was refused with (not_granted, sampling_disabled, …).
    sampleWhy: 'checking',
  };

  const subs = new Set();
  let queued = false;
  GP.on = fn => subs.add(fn);
  GP.emit = () => {
    if (queued) return;
    queued = true;
    Promise.resolve().then(() => {
      queued = false;
      subs.forEach(fn => { try { fn(S); } catch (e) { console.error(e); } });
    });
  };

  GP.lang = (code = S.lang) => GP.LANGS.find(l => l.code === code) || GP.LANGS[0];
  GP.visible = t => S.settings.showExtras || !t.extra;
  GP.topics = () => GP.lang().topics.filter(GP.visible);
  GP.item = (id, code = S.lang) => (S.prog[code] && S.prog[code].items[id]) || { s: 0 };
  GP.topic = id => GP.lang().byId[id];

  /* ---------- sanitising stored data ---------- */
  const cleanItem = v => {
    if (!v || typeof v !== 'object') return null;
    const s = Math.max(0, Math.min(3, v.s | 0));
    const it = { s };
    if (v.at && typeof v.at === 'object') {
      it.at = {};
      for (const k of [1, 2, 3]) if (k <= s && isDate(v.at[k])) it.at[k] = v.at[k];
    }
    if (s && isDate(v.rev)) { it.rev = v.rev; it.box = Math.max(0, Math.min(BOX.length - 1, v.box | 0)); }
    if (typeof v.note === 'string' && v.note) it.note = v.note.slice(0, 4000);
    // The last grade from each graded lesson: g = { practice: { n: 1..5, at }, fluency: { … } }.
    if (v.g && typeof v.g === 'object') for (const m of GP.GRADED) {
      const x = v.g[m];
      if (x && Number.isInteger(x.n) && x.n >= 1 && x.n <= 5) (it.g || (it.g = {}))[m] = isDate(x.at) ? { n: x.n, at: x.at } : { n: x.n };
    }
    return (it.s || it.note || it.g) ? it : null;
  };
  const cleanProg = p => {
    if (!p || typeof p !== 'object' || !p.items || typeof p.items !== 'object') return null;
    const items = {};
    for (const [id, v] of Object.entries(p.items)) { const c = cleanItem(v); if (c) items[id] = c; }
    return { items };
  };
  // "Explain lessons in" always offers these, in this order (English is the default choice).
  GP.BASE_LANGS = ['English', 'Ukrainian'];
  // Languages the learner added beyond those, newest first; the always-offered ones are never stored.
  const cleanLangs = (list, current) => {
    const out = [], seen = new Set(GP.BASE_LANGS.map(x => x.toLowerCase()));
    for (const x of [current, ...(Array.isArray(list) ? list : [])]) {
      if (typeof x !== 'string') continue;
      const n = x.trim().replace(/\s+/g, ' ').slice(0, 40), k = n.toLowerCase();
      if (n && !seen.has(k)) { seen.add(k); out.push(n); }
    }
    return out.slice(0, 12);
  };
  // Progress on a topic that a newer list replaced moves to its successor (the lang file's "moved"), unless the
  // successor has progress of its own. The old entry stays in the saved data, unseen: nothing saved is thrown away,
  // and a topic that returns under its old title finds its progress again.
  const moveProg = (L, items) => {
    let n = 0;
    for (const [from, to] of Object.entries(L.moved || {})) {
      if (items[from] && !items[to] && L.byId[to]) { items[to] = JSON.parse(JSON.stringify(items[from])); n++; }
    }
    return n > 0;
  };
  const cleanSettings = v => {
    const o = {};
    if (!v || typeof v !== 'object') return o;
    for (const k of ['explainIn', 'native', 'interests']) if (typeof v[k] === 'string') o[k] = v[k].slice(0, 120);
    // Settings saved before v0.21 carry showExtras: true only because that was the default then, so a saved
    // choice counts only once the learner has used the toggle (extrasSet).
    if (typeof v.showExtras === 'boolean' && v.extrasSet === true) { o.showExtras = v.showExtras; o.extrasSet = true; }
    if (Object.hasOwn(GP.AIS, v.ai)) o.ai = v.ai;
    if ([3, 4, 5].includes(Number(v.goal))) o.goal = Number(v.goal);
    if (typeof v.hideLines === 'boolean') o.hideLines = v.hideLines;   // Transit map: the "All lines" list is collapsed
    // Settings saved before the list existed keep their language in it.
    if (Array.isArray(v.langs) || typeof v.explainIn === 'string') o.langs = cleanLangs(v.langs, v.explainIn);
    return o;
  };

  /* ---------- storage ---------- */
  const LS = 'gp1:';
  const lsGet = k => { try { const v = localStorage.getItem(LS + k); return v ? JSON.parse(v) : null; } catch { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch { /* storage may be unavailable */ } };
  GP.lsGet = lsGet; GP.lsSet = lsSet;

  let col = null;                      // the viewer's private db collection, once it works
  const timers = {}, writing = {}, again = {}, hadLocal = {};
  const pending = [];                  // changes made while the account copy is still loading
  const dataFor = key => key === 'settings' ? S.settings : S.prog[key.slice(9)];

  function persist(key) {
    lsSet(key, dataFor(key));
    if (!col) return;
    clearTimeout(timers[key]);
    timers[key] = setTimeout(() => flush(key), 800);
  }
  async function flush(key) {
    if (!col) return;
    if (writing[key]) { again[key] = true; return; }
    writing[key] = true;
    let retry = false;
    try {
      await col.doc(key).set(JSON.parse(JSON.stringify(dataFor(key))));
    } catch (e) {
      const code = e && e.code;
      if (code === 'unavailable') retry = true;
      else if (code === 'quota_exceeded') { S.storageNote = 'Your account storage for this page is full; progress is kept in this browser for now.'; }
      else { col = null; S.storage = 'local'; S.storageNote = 'This page can’t save to your account here, so progress is kept in this browser.'; }
      GP.emit();
    }
    writing[key] = false;
    if (again[key] || retry) {
      again[key] = false;
      setTimeout(() => flush(key), retry ? 1500 + Math.random() * 1500 : 0);
    }
  }
  const flushAll = () => Object.keys(timers).forEach(k => { clearTimeout(timers[k]); delete timers[k]; flush(k); });
  addEventListener('pagehide', flushAll);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushAll(); });

  const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej({ code: 'timeout' }), ms))]);

  async function connect() {
    const c = window.claude;
    if (!c || typeof c.use !== 'function') { S.storage = 'local'; S.sampleWhy = 'no_host'; GP.emit(); return; }

    c.use('sample').then(fn => { GP.sample = fn; S.sampleOk = !!fn; S.sampleWhy = fn ? 'ok' : 'unavailable'; GP.emit(); })
      .catch(() => { S.sampleWhy = 'unavailable'; GP.emit(); });

    try {
      const [db, user] = await withTimeout(Promise.all([c.use('db'), c.use('user')]), 12000);
      const uid = db && user ? await user.id() : null;
      if (!uid) throw { code: 'no_user' };
      const C = db.collection('data/users/' + uid);
      const keys = ['settings', ...GP.LANGS.map(L => 'progress-' + L.code)];
      const snaps = await withTimeout(Promise.all(keys.map(k => C.doc(k).get())), 10000);
      col = C;
      const migrate = [];
      snaps.forEach((snap, i) => {
        const key = keys[i];
        if (snap.exists) {
          const d = snap.data();
          if (key === 'settings') Object.assign(S.settings, cleanSettings(d));
          else {
            const code = key.slice(9), L = GP.LANGS.find(l => l.code === code);
            S.prog[code] = cleanProg(d) || S.prog[code];
            if (L && moveProg(L, S.prog[code].items)) migrate.push(key);   // save the moved progress to the account
          }
          lsSet(key, dataFor(key));
        } else if (hadLocal[key]) {
          migrate.push(key);       // progress made in this browser before the account copy existed
        }
      });
      S.storage = 'account';
      S.storageNote = '';
      const touched = new Set(migrate);
      pending.splice(0).forEach(op => touched.add(op()));
      touched.forEach(persist);
    } catch {
      S.storage = 'local';
      pending.length = 0;
    }
    GP.emit();
  }

  /* ---------- routing: #<lang>-<view> ---------- */
  const parseHash = () => {
    const m = /^#([a-z]{2})-([a-z]+)$/.exec(location.hash);
    if (!m) return null;
    if (!GP.LANGS.some(l => l.code === m[1]) || !GP.VIEWS.some(v => v.id === m[2])) return null;
    return { lang: m[1], view: m[2] };
  };
  const writeHash = (initial = false) => {
    const h = `#${S.lang}-${S.view}`;
    if (location.hash !== h) {
      try { if (initial) location.replace(h); else location.hash = h; } catch { /* hash routing unavailable */ }
    }
    lsSet('last', { lang: S.lang, view: S.view });
  };
  GP.go = (lang = S.lang, view = S.view) => {
    if (lang === S.lang && view === S.view) return;
    S.lang = lang; S.view = view;
    writeHash();
    GP.emit();
  };
  addEventListener('hashchange', () => {
    const r = parseHash();
    if (r && (r.lang !== S.lang || r.view !== S.view)) { S.lang = r.lang; S.view = r.view; lsSet('last', r); GP.emit(); }
  });

  /* ---------- changes ---------- */
  function mutate(id, fn, { silent = false } = {}) {
    const code = S.lang;
    const op = () => {
      const P = S.prog[code] || (S.prog[code] = { items: {} });
      const it = JSON.parse(JSON.stringify(P.items[id] || { s: 0 }));
      fn(it);
      const c = cleanItem(it);
      if (c) P.items[id] = c; else delete P.items[id];
      return 'progress-' + code;
    };
    op();
    if (S.storage === 'loading') pending.push(op);
    persist('progress-' + code);
    if (!silent) GP.emit();
  }

  GP.setStage = (id, s) => mutate(id, it => {
    s = Math.max(0, Math.min(3, s | 0));
    const prev = it.s | 0;
    if (s === prev) return;
    const d = today();
    it.at = it.at || {};
    if (s > prev) for (let k = prev + 1; k <= s; k++) it.at[k] = d;
    else for (let k = s + 1; k <= 3; k++) delete it.at[k];
    it.s = s;
    if (s) { it.rev = d; it.box = 0; } else { delete it.rev; delete it.box; }
  });
  // Tick column k (1..3): ticking sets that stage, unticking a ticked column drops below it.
  GP.tick = (id, k) => { const s = GP.item(id).s | 0; GP.setStage(id, s >= k ? k - 1 : k); };
  GP.review = (id, ok) => mutate(id, it => {
    if (!it.s) return;
    it.rev = today();
    it.box = ok ? Math.min((it.box | 0) + 1, BOX.length - 1) : 0;
  });
  GP.setNote = (id, text) => mutate(id, it => { it.note = String(text).slice(0, 4000); }, { silent: true });
  // n = 1..5 records the grade a lesson gave (today); 0 clears it.
  GP.setGrade = (id, mode, n) => mutate(id, it => {
    if (!GP.GRADED.includes(mode)) return;
    it.g = it.g || {};
    if (n >= 1 && n <= 5) it.g[mode] = { n: n | 0, at: today() }; else delete it.g[mode];
  });
  GP.goal = () => S.settings.goal || 4;
  // The grade at the end of a graded lesson. The prompt asks for exactly "Grade: N/5"; a few translations of
  // "grade" are accepted too, in case the tutor writes it in the explanation language. The last one counts.
  const GRADE_RE = /(?:grade|оцінка|оценка|ocjena|ocena|nota)[^\p{L}\d\n]{0,8}([1-5])\s*(?:\/|out of|з|из|od|su|de)\s*5(?!\d)/giu;
  GP.gradeIn = text => { let n = 0; for (const m of String(text).matchAll(GRADE_RE)) n = +m[1]; return n; };

  GP.setSetting = (k, v) => {
    S.settings[k] = v;
    if (k === 'showExtras') S.settings.extrasSet = true;
    persist('settings');
    GP.emit();
  };
  // The "Explain lessons in" list: English, then the added languages A to Z.
  GP.explainLangs = () => {
    const s = S.settings, cur = s.explainIn.trim();
    const more = cleanLangs(s.langs, cur).sort((a, b) => a.localeCompare(b));
    return [...GP.BASE_LANGS, ...more];
  };
  // Adds a language to the list and explains lessons in it. Returns the name used, or '' if it isn't a name.
  GP.addExplainLang = name => {
    const n = String(name).trim().replace(/\s+/g, ' ');
    if (!/^\p{L}[\p{L}\p{M} '’()-]{0,39}$/u.test(n)) return '';
    const [f, ...r] = [...n], nice = f.toLocaleUpperCase() + r.join('');
    const s = S.settings, have = GP.explainLangs().find(x => x.toLowerCase() === nice.toLowerCase());
    if (!have) s.langs = cleanLangs([nice, ...s.langs]);
    s.explainIn = have || nice;
    persist('settings');
    GP.emit();
    return s.explainIn;
  };
  // Takes a language off the list; if lessons were explained in it, they go back to English.
  GP.removeExplainLang = name => {
    const s = S.settings, k = String(name).trim().toLowerCase();
    s.langs = s.langs.filter(x => x.toLowerCase() !== k);
    if (s.explainIn.trim().toLowerCase() === k) s.explainIn = 'English';
    persist('settings');
    GP.emit();
  };
  GP.setFilter = (k, v) => { S.filter[k] = v; GP.emit(); };
  GP.select = (id, view = S.view) => { S.sel[view] = id; GP.emit(); };

  /* ---------- review & stats ---------- */
  GP.due = it => {
    if (!it || !it.s || !it.rev) return null;
    const iv = BOX[Math.min(it.box | 0, BOX.length - 1)];
    const ago = daysSince(it.rev);
    return { due: ago >= iv, inDays: iv - ago, overdue: ago - iv, iv };
  };

  GP.stats = () => {
    const L = GP.lang();
    const ts = GP.topics();
    const counts = [0, 0, 0, 0];
    const due = [];
    for (const t of ts) {
      const it = GP.item(t.id);
      counts[it.s | 0]++;
      const d = GP.due(it);
      if (d && d.due) due.push({ t, overdue: d.overdue });
    }
    due.sort((a, b) => b.overdue - a.overdue);
    const byLevel = L.levels.map(lv => {
      const lt = lv.topics.filter(GP.visible);
      const c = [0, 0, 0, 0];
      lt.forEach(t => c[GP.item(t.id).s | 0]++);
      const sum = c[1] + 2 * c[2] + 3 * c[3];
      return { id: lv.id, name: lv.name, total: lt.length, counts: c, score: lt.length ? sum / (3 * lt.length) : 0 };
    });
    // Estimated level: every level up to it has >= 80% of its core topics at least practiced.
    let est = null;
    for (const lv of L.levels) {
      const core = lv.topics.filter(t => !t.extra);
      const ok = core.filter(t => (GP.item(t.id).s | 0) >= 2).length;
      if (core.length && ok / core.length >= 0.8) est = lv.id; else break;
    }
    let next = null;
    for (const s of [0, 1, 2]) { next = ts.find(t => (GP.item(t.id).s | 0) === s) || null; if (next) break; }
    const sum = counts[1] + 2 * counts[2] + 3 * counts[3];
    return { total: ts.length, counts, score: ts.length ? sum / (3 * ts.length) : 0, byLevel, est, due, next };
  };

  /* ---------- filters ---------- */
  GP.filtering = () => !!S.filter.q.trim() || S.filter.status !== 'all';
  GP.matches = t => {
    const f = S.filter, it = GP.item(t.id);
    const q = f.q.trim().toLowerCase();
    if (q && !t.t.toLowerCase().includes(q) && !t.sym.toLowerCase().includes(q) &&
        !(it.note || '').toLowerCase().includes(q)) return false;
    if (f.status === 'all') return true;
    if (f.status === 'due') { const d = GP.due(it); return !!(d && d.due); }
    return (it.s | 0) === Number(f.status);
  };

  /* ---------- lesson prompts ---------- */
  const levelLine = () => {
    const est = GP.stats().est;
    return est ? `I'm solid up to ${est}.` : `I'm a beginner.`;
  };
  const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const andList = a => a.length < 3 ? a.join(' and ') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`;
  // The learner's native language, if set and not the one being learned: the only source for translation tasks.
  const nativeOf = L => { const n = S.settings.native.trim(); return n && !same(n, L.name) ? n : ''; };
  // Which languages a lesson may use at all. Left to itself the tutor sometimes sets translation tasks from a
  // language it guesses (German, Spanish...), so every prompt names the allowed ones and rules out the rest.
  const langRule = L => {
    const ex = S.settings.explainIn.trim(), nat = nativeOf(L);
    const ok = [L.name, ...new Set([ex, nat].filter(x => x && !same(x, L.name)))];
    return nat
      ? `Use no language other than ${andList(ok)}; translation tasks only ever go from ${nat} into ${L.name}.`
      : `Use no language other than ${andList(ok)}, and give me no translation tasks.`;
  };
  const personal = (L, withInterests = true) => {
    const s = S.settings, out = [], nat = nativeOf(L);
    if (nat) out.push(`My native language is ${nat}; point out mistakes its speakers typically make.`);
    if (withInterests && s.interests.trim()) out.push(`Use examples about ${s.interests.trim()}.`);
    const ex = s.explainIn.trim();
    if (ex && !same(ex, L.name)) out.push(`Explain in ${ex}, but keep all examples in ${L.name}.`);
    out.push(langRule(L));
    return out.join(' ');
  };

  // What a lesson may build on: the topics before this one in the list (earlier levels, then the earlier main
  // topics of its own level; a bonus topic builds on its whole level). Left to itself the tutor reaches for grammar
  // the learner hasn't met: a first A0 lesson on the alphabet set Present Simple sentences with articles to translate.
  // Up to SCOPE_NAMED earlier topics are named one by one (all of A0 and A1); past that, earlier levels go by name.
  const SCOPE_NAMED = 32;
  const scopeLine = (L, t) => {
    const li = L.levels.findIndex(lv => lv.id === t.lvl), lv = L.levels[li];
    if (!lv) return '';
    const own = (t.extra ? lv.topics : lv.topics.slice(0, lv.topics.indexOf(t))).filter(x => !x.extra);
    const before = L.levels.slice(0, li).flatMap(l => l.topics.filter(x => !x.extra));
    const name = x => (GP.short ? GP.short(x.t) : x.t);
    if (!own.length && !before.length) return 'This is my very first topic, so I know no other grammar yet. ' +
      'Stay on this topic only, with single words and short phrases: no sentences that need tenses, articles or any other grammar.';
    const covered = before.length + own.length <= SCOPE_NAMED
      ? [...before, ...own].map(name).join('; ')
      : `everything up to ${L.levels[li - 1].id}${own.length ? `, plus these ${lv.id} topics: ${own.map(name).join('; ')}` : ''}`;
    return `Grammar I've covered so far: ${covered}. Every explanation, example, question and exercise must stay on this topic ` +
      `and use only grammar from it and from what I've covered, with simple everyday words. Leave out anything that needs more, translation tasks included.`;
  };

  GP.modeFor = id => GP.MODE_BY_STAGE[GP.item(id).s | 0];

  GP.promptFor = (id, mode = GP.modeFor(id)) => {
    const L = GP.lang(), t = GP.topic(id);
    if (!t) return '';
    const topic = `"${t.t}" (CEFR ${t.lvl})`;
    const me = `${levelLine()} ${personal(L)}`.trim(), goal = GP.goal(), scope = scopeLine(L, t);
    if (mode === 'practice') return [
      `You are my ${L.name} grammar coach. I've already learned ${topic} and now want to practise it. ${me}`,
      scope,
      `Give me 10 exercises, ONE at a time, getting harder as we go. Mix exercise types that suit this topic (such as gap-fill, sentence transformation${nativeOf(L) ? `, error correction and short translation from ${nativeOf(L)} into ${L.name}` : ' and error correction'}). Wait for my answer each time, then mark it right or wrong with a one-line explanation.`,
      `After the 10th, give my score and grade the session from 1 to 5 (9–10 right = 5, 7–8 = 4, 5–6 = 3, 3–4 = 2, 0–2 = 1), on its own line, written exactly as "Grade: N/5". I'm aiming for ${goal}/5: say whether I reached it (if so, I'll mark this topic "Practiced"), and name the kind of item I should drill more.`,
    ].join('\n\n');
    if (mode === 'fluency') return [
      `Fluency check in ${L.name} for ${topic}. I know the rules and have practised them; now test whether I use the structure naturally. ${me}`,
      scope,
      `Start a short role-play or conversation on an everyday situation where I'll need this structure, but don't tell me when to use it. Keep your turns short and within the same grammar; about 8 exchanges.`,
      `Don't correct me during the conversation. At the end, list my errors with corrections, then grade my accuracy and naturalness with this structure from 1 to 5 (5 = correct and natural throughout, 4 = a few small slips, 3 = noticeable errors or I avoided it, 2 = frequent errors, 1 = I couldn't use it yet), on its own line, written exactly as "Grade: N/5". I'm aiming for ${goal}/5: say whether I reached it (if so, I'll mark it "Fluent").`,
    ].join('\n\n');
    if (mode === 'review') return [
      `Quick 5-minute ${L.name} refresher on ${topic}. I learned it before and it's due for review. ${me}`,
      scope,
      `Remind me of the key rule in 3 lines, show 3 examples, then ask me 5 quick questions one at a time and correct each answer. Finish with one tip to help me remember it.`,
    ].join('\n\n');
    return [
      `You are my patient ${L.name} grammar tutor. Teach me ${topic}. ${me}`,
      scope,
      `Lesson plan:\n1. What it is and when we use it, in plain words.\n2. The form or the rules as a short table (for a verb form: affirmative, negative, question).\n3. Six natural examples.\n4. Three common mistakes, with corrections.\n5. Then quiz me with 3 short questions, ONE at a time: wait for my answer and correct me before the next.`,
      `Keep it concise and friendly.`,
    ].join('\n\n');
  };
  GP.chatUrl = prompt => 'https://claude.ai/new?q=' + encodeURIComponent(prompt);
  // Where lesson buttons take the learner (Settings → Preferred LLM). Only Claude can teach inside this page;
  // the others open in a new tab: ChatGPT with the prompt filled in, Gemini (no such link) with the prompt copied.
  GP.AIS = {
    claude:  { name: 'Claude',  url: GP.chatUrl },
    chatgpt: { name: 'ChatGPT', url: p => 'https://chatgpt.com/?q=' + encodeURIComponent(p) },
    gemini:  { name: 'Gemini',  url: () => 'https://gemini.google.com/app', paste: true },
  };
  GP.ai = () => GP.AIS[S.settings.ai] || GP.AIS.claude;
  GP.inPage = () => S.settings.ai === 'claude' && S.sampleOk && !!GP.sample;
  GP.lessonUrl = (id, mode) => GP.ai().url(GP.promptFor(id, mode));

  // Settings: can Claude teach inside this page here, and if not, why (in the platform's words, as a code).
  const CHAT_WHY = {
    checking: 'Finding out whether Claude can teach inside this page…',
    ok: 'Lessons and quizzes run right here in the page. The first one may ask you to allow Claude.',
    no_host: 'This page is open outside Claude, so lessons open in a new Claude chat.',
    unavailable: 'This Claude app or account doesn’t offer Claude inside pages, so lessons open in a new Claude chat.',
    not_granted: 'Claude wasn’t allowed for this page (the permission prompt was declined or closed). Close the page, open it again and choose Allow when asked.',
    sampling_disabled: 'Claude is turned off inside pages for this account or its organization, so lessons open in a new Claude chat.',
  };
  GP.chatStatus = () => {
    const why = S.sampleWhy || 'checking';
    return { ok: why === 'ok', why, text: CHAT_WHY[why] || 'Claude can’t run inside this page in this app, so lessons open in a new Claude chat.' };
  };

  GP.draftListPrompt = L =>
    `Create a complete ${L.name} grammar checklist from A0 (absolute beginner) to C2 (proficiency) for an adult learner. ` +
    `Group it by CEFR level (A0, A1, A2, B1, B2, C1, C2) with 12–40 topics per level, one line per topic, as a Markdown checklist ` +
    `("- [ ] Topic (short clarification)"). Cover the grammar that is specific to ${L.name} (for example cases, aspect, ` +
    `word order, clitics) rather than translating an English list, and order topics within each level in a sensible learning sequence.`;

  GP.quizPrompt = id => {
    const L = GP.lang(), t = GP.topic(id), s = GP.item(id).s | 0;
    const focus = ['recognising the basic form and meaning', 'applying it correctly in everyday context',
      'natural use, subtle contrasts and common traps', 'mixed review including tricky cases'][s];
    const ex = S.settings.explainIn.trim();
    const whyLang = ex && ex.toLowerCase() !== 'english' ? ` Write each "why" in ${ex}.` : '';
    return `Write a 5-question multiple-choice quiz testing the ${L.name} grammar topic "${t.t}" (CEFR ${t.lvl}). ` +
      `Focus: ${focus}. Each question has exactly 4 options and exactly one correct answer. Vary the types ` +
      `(gap-fill, choose the correct sentence, spot the error) as far as they suit the topic. Write every question and option in ${L.name}, with no translation questions. Keep questions short.${whyLang}\n\n` +
      `${scopeLine(L, t).replace(/\bI've\b/g, 'the learner has').replace(/\bI know\b/g, 'the learner knows').replace(/\bmy\b/g, 'their')}\n\n` +
      `Reply with only JSON, no other text, in this shape (the example shows the format only):\n` +
      `{"questions":[{"q":"She ___ to work every day.","options":["go","goes","going","gone"],"answer":1,"why":"Third person singular adds -s."}]}`;
  };

  /* ---------- export / import ---------- */
  GP.exportMd = () => {
    const L = GP.lang();
    const mark = ['[ ]', '[L]', '[P]', '⭐'];
    const lines = [`# ${L.name} Grammar Checklist — ${GP.range(L)}`, '',
      `Exported ${today()} from Grammar Path. ⭐ fluent · [P] practiced · [L] learned · [ ] not started`, ''];
    for (const lv of L.levels) {
      lines.push(`## ${lv.id} — ${lv.name}`, '');
      for (const t of lv.topics.filter(GP.visible)) {
        const it = GP.item(t.id);
        const gr = GP.GRADED.filter(m => it.g && it.g[m]).map(m => `${GP.MODES[m].label} ${it.g[m].n}/5`).join(', ');
        lines.push(`- ${mark[it.s | 0]} ${t.t}${t.extra ? ' _(bonus)_' : ''}${gr ? ` · ${gr}` : ''}`);
        if (it.note) lines.push(`  - Note: ${it.note.replace(/\s*\n\s*/g, ' ')}`);
      }
      lines.push('');
    }
    return lines.join('\n');
  };
  GP.exportJson = () => JSON.stringify({
    app: 'grammar-path', v: 1, lang: S.lang, exported: today(), items: (S.prog[S.lang] || { items: {} }).items,
  }, null, 1);
  GP.importJson = txt => {
    let d;
    try { d = JSON.parse(txt); } catch { return { ok: false, msg: 'That isn’t valid JSON.' }; }
    if (!d || d.app !== 'grammar-path' || !d.items || typeof d.items !== 'object')
      return { ok: false, msg: 'This doesn’t look like a Grammar Path backup.' };
    if (d.lang !== S.lang) return { ok: false, msg: `This backup is for ${GP.lang(d.lang).name}. Switch to that language first.` };
    const L = GP.lang(), items = {};
    let n = 0;
    moveProg(L, d.items);      // a backup from before a list change still restores the replaced topics
    for (const [id, v] of Object.entries(d.items)) {
      if (!L.byId[id]) continue;
      const c = cleanItem(v);
      if (c) { items[id] = c; n++; }
    }
    S.prog[S.lang] = { items };
    persist('progress-' + S.lang);
    GP.emit();
    return { ok: true, msg: `Imported ${n} topic${n === 1 ? '' : 's'}.` };
  };

  /* ---------- start ---------- */
  GP.start = () => {
    const ls = lsGet('settings');
    if (ls) Object.assign(S.settings, cleanSettings(ls));
    for (const L of GP.LANGS) {
      const key = 'progress-' + L.code;
      const local = cleanProg(lsGet(key));
      hadLocal[key] = !!local;
      S.prog[L.code] = local || { items: {} };   // someone new starts with a blank checklist
      if (local && moveProg(L, local.items)) lsSet(key, local);
    }
    const r = parseHash() || (() => {
      const last = lsGet('last');
      return last && GP.LANGS.some(l => l.code === last.lang) && GP.VIEWS.some(v => v.id === last.view) ? last : null;
    })();
    if (r) { S.lang = r.lang; S.view = r.view; }
    writeHash(true);
    GP.emit();
    connect();
  };
}
