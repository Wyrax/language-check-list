/* Shell rendering, shared topic card, dialogs (quiz, settings, export/import), event delegation. */
{
  const GP = window.GP, S = GP.state, esc = GP.esc;
  const $ = s => document.querySelector(s);
  const ui = GP.ui = {};
  GP.Views = GP.Views || {};

  /* ---------- icons ---------- */
  const ICONS = {
    ext: '<path d="M7 17 17 7M9 7h8v8"/>',
    copy: '<rect x="8" y="8" width="11" height="11" rx="2"/><path d="M5 15V6a1 1 0 0 1 1-1h9"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>',
    swap: '<path d="M7 7h11l-3-3M17 17H6l3 3"/>',
    workbook: '<path d="M5 6h3M5 12h3M5 18h3M11 6h8M11 12h8M11 18h8"/>',
    transit: '<path d="M3 12h18"/><circle cx="6" cy="12" r="2.4" fill="var(--bg)"/><circle cx="12" cy="12" r="2.4" fill="currentColor"/><circle cx="18" cy="12" r="2.4" fill="var(--bg)"/>',
    tiles: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
  };
  const icon = ui.icon = (n, cls = 'ic') =>
    `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

  // Short display name: "Possessive adjectives: my, your…" -> "Possessive adjectives"
  GP.short = t => {
    let s = t.split(' (')[0];
    const c = s.indexOf(': ');
    if (c >= 8) s = s.slice(0, c);
    return s;
  };

  /* ---------- shared topic card ---------- */
  ui.card = id => {
    const t = GP.topic(id);
    if (!t) return '';
    const it = GP.item(id), s = it.s | 0, d = GP.due(it), primary = GP.modeFor(id);
    const stages = GP.STAGES.map((lab, k) =>
      `<button class="tc-st s${k}${k === s ? ' on' : ''}" data-act="stage" data-id="${id}" data-s="${k}" data-fk="st-${id}-${k}" aria-pressed="${k === s}">${lab}</button>`).join('');
    const dates = [1, 2, 3].filter(k => it.at && it.at[k]).map(k => `${GP.STAGES[k]} ${GP.fmtDate(it.at[k])}`).join(' · ');
    let review = '';
    if (d && d.due) {
      const late = d.overdue > 0 ? `${d.overdue} day${d.overdue > 1 ? 's' : ''} overdue` : 'due today';
      review = `<div class="tc-review due"><p><b>Review due</b> · ${late}</p><div class="tc-rbtns">
        <button class="btn sm primary" data-act="review" data-ok="1" data-id="${id}" data-fk="rv1-${id}">Still solid</button>
        <button class="btn sm" data-act="review" data-ok="0" data-id="${id}" data-fk="rv0-${id}">Needs work</button>
        <a class="btn sm ghost" href="${esc(GP.lessonUrl(id, 'review'))}" target="_blank" rel="noopener">Refresher ${icon('ext')}</a></div></div>`;
    } else if (d) {
      review = `<p class="tc-review">Next review in ${d.inDays} day${d.inDays === 1 ? '' : 's'}</p>`;
    }
    const modes = Object.entries(GP.MODES).map(([m, info]) => `<li class="tc-mode${m === primary ? ' primary' : ''}">
      <a href="${esc(GP.lessonUrl(id, m))}" target="_blank" rel="noopener" data-fk="ln-${id}-${m}"><b>${info.label}${m === primary ? ' <em>suggested</em>' : ''}</b><span>${info.hint}</span>${icon('ext', 'ic tc-ext')}</a>
      <button class="tc-copy" data-act="copy" data-id="${id}" data-mode="${m}" data-fk="cp-${id}-${m}" title="Copy prompt" aria-label="Copy the ${info.label} prompt">${icon('copy')}</button></li>`).join('');
    const quiz = S.sampleOk
      ? `<button class="btn tc-quiz" data-act="quiz" data-id="${id}" data-fk="qz-${id}">Quick quiz · 5 questions in this page</button>` : '';
    return `<div class="tc">
      <div class="tc-head"><span class="tc-lvl">${t.lvl}</span>${t.extra ? '<span class="chip">Suggested</span>' : ''}<h3>${esc(t.t)}</h3></div>
      <div class="tc-stages" role="group" aria-label="Stage">${stages}</div>
      ${dates ? `<p class="tc-dates">${dates}</p>` : ''}
      ${review}
      <p class="tc-label">Learn with Claude</p>
      <ul class="tc-modes">${modes}</ul>
      ${quiz}
      <label class="tc-note"><span class="tc-label">Notes</span>
        <textarea data-note="${id}" data-fk="note-${id}" rows="3" placeholder="Own examples, rules of thumb, mistakes to watch…">${esc(it.note || '')}</textarea></label>
    </div>`;
  };

  /* ---------- shell ---------- */
  const emptyHtml = L => `<div class="empty">
    ${GP.flag(L.code, 'flag big', true)}
    <h2>The ${L.name} checklist is coming soon</h2>
    <p>${L.nativeName} topics will appear here, grouped from A0 to C1 like the English list. Progress in your other languages stays as it is.</p>
    <a class="btn primary" href="${esc(GP.chatUrl(GP.draftListPrompt(L)))}" target="_blank" rel="noopener">Draft ${/^[AEIOU]/.test(L.name) ? 'an' : 'a'} ${L.name} list with Claude ${icon('ext')}</a>
  </div>`;

  let mounted = null;
  function renderView(st) {
    const main = $('#view'), L = GP.lang();
    const key = L.topics.length ? S.view : 'empty';
    const switched = mounted !== null && mounted !== key;
    if (mounted !== key) {
      if (mounted && GP.Views[mounted] && GP.Views[mounted].unmount) GP.Views[mounted].unmount();
      main.innerHTML = '';
      mounted = key;
      if (key !== 'empty') GP.Views[key].mount(main);
    }
    if (key === 'empty') main.innerHTML = emptyHtml(L);
    else GP.Views[key].render(st);
    if (switched) keepPlace(main);
  }

  // After switching designs: if the person had scrolled into the old design, start the new one
  // right under the sticky tab bar instead of landing at a random spot of a page with another height.
  function keepPlace(main) {
    const rail = $('.rail');
    const stickyH = rail && getComputedStyle(rail).position === 'sticky' ? rail.offsetHeight : 0;
    const top = Math.max(0, main.getBoundingClientRect().top + scrollY - stickyH);
    if (scrollY > top) scrollTo(0, top);
  }

  function renderShell() {
    const L = GP.lang(), empty = !L.topics.length, st = empty ? null : GP.stats();
    document.body.dataset.view = S.view;
    document.body.classList.toggle('is-empty', empty);
    document.title = `Grammar Path — ${L.name}`;

    $('#langs').innerHTML = GP.LANGS.map(l => `<button class="lang${l.code === S.lang ? ' on' : ''}" data-act="lang" data-code="${l.code}" data-fk="lang-${l.code}" aria-pressed="${l.code === S.lang}" title="${l.name}">
      ${GP.flag(l.code)}<span>${l.nativeName}</span></button>`).join('');

    $('#tabs').innerHTML = GP.VIEWS.map(v => `<button role="tab" class="tab${v.id === S.view ? ' on' : ''}" data-act="view" data-v="${v.id}" data-fk="tab-${v.id}" aria-selected="${v.id === S.view}">${icon(v.id)}<span>${v.label}</span></button>`).join('');

    $('#tagline').textContent = empty
      ? `${L.name} grammar from A0 to C1. The topic list is on its way.`
      : `${L.name} grammar from A0 to C1: learn each topic, practise it, then use it fluently. Lessons open in Claude.`;

    if (st) {
      const pct = Math.round(st.score * 100);
      const w = k => (st.total ? (st.counts[k] / st.total) * 100 : 0).toFixed(2);
      $('#overall').innerHTML = `<div class="ov-bar" role="img" aria-label="${pct}% complete">
          <i class="ov3" style="width:${w(3)}%"></i><i class="ov2" style="width:${w(2)}%"></i><i class="ov1" style="width:${w(1)}%"></i></div>
        <p class="ov-txt"><b>${pct}%</b><span><i class="k3"></i>${st.counts[3]} fluent</span><span><i class="k2"></i>${st.counts[2]} practiced</span><span><i class="k1"></i>${st.counts[1]} learned</span><span class="ov-of">of ${st.total} · ${st.est ? `solid through ${st.est}` : 'starting out'}</span></p>`;

      const n = st.next, due = st.due;
      $('#today').innerHTML = `<div class="in td">
        <div class="td-next">${n
          ? `<span class="td-k">Next up</span>
             <button class="td-topic" data-act="open" data-id="${n.id}" data-reveal="1" data-fk="td-${n.id}"><span class="td-lvl">${n.lvl}</span>${esc(GP.short(n.t))}</button>
             <a class="btn primary sm" href="${esc(GP.lessonUrl(n.id))}" target="_blank" rel="noopener">${GP.MODES[GP.modeFor(n.id)].label} with Claude ${icon('ext')}</a>`
          : `<span class="td-k">Every topic is fluent. Keep up the reviews.</span>`}</div>
        <div class="td-due"><span class="td-k">${due.length ? `${due.length} review${due.length > 1 ? 's' : ''} due` : 'No reviews due'}</span>
          ${due.slice(0, 6).map(d => `<button class="chip due" data-act="open" data-id="${d.t.id}" data-reveal="1" data-fk="dc-${d.t.id}">${esc(GP.short(d.t.t))}</button>`).join('')}
          ${due.length > 6 ? `<button class="chip" data-act="filter-due">+${due.length - 6} more</button>` : ''}</div>
      </div>`;
    }

    // keep filter controls in step without fighting the person typing
    const q = $('#q');
    if (document.activeElement !== q && q.value !== S.filter.q) q.value = S.filter.q;
    $('#status').value = S.filter.status;
    $('#extras').checked = !!S.settings.showExtras;
    $('#clearFilter').hidden = !GP.filtering();

    const notes = {
      loading: 'Loading your progress…',
      account: 'Progress is saved to your Claude account, privately for you.',
      local: S.storageNote || 'Progress is saved in this browser only.',
    };
    $('#saved').textContent = notes[S.storage];
    $('#saved').dataset.mode = S.storage;

    renderView(st);
  }

  function render() {
    // Re-rendering replaces elements: put focus (and caret) back on the matching one.
    const a = document.activeElement;
    const fk = a && a.dataset ? a.dataset.fk : null;
    const caret = a && typeof a.selectionStart === 'number' ? [a.selectionStart, a.selectionEnd] : null;
    renderShell();
    if (fk) {
      const el = document.querySelector(`[data-fk="${CSS.escape(fk)}"]`);
      if (el && el !== a) {
        el.focus({ preventScroll: true });
        if (caret && el.setSelectionRange) try { el.setSelectionRange(caret[0], caret[1]); } catch { /* not a text field */ }
      }
    }
    if (ui.reveal) {
      const el = document.querySelector(`#view [data-anchor="${CSS.escape(ui.reveal)}"]`);
      ui.reveal = null;
      if (el) el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
    ui.justTicked = null;
  }
  GP.on(render);

  /* ---------- toast ---------- */
  let toastT;
  const toast = ui.toast = msg => {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => el.classList.remove('show'), 2200);
  };

  /* ---------- dialogs ---------- */
  const dlg = $('#dlg');
  let quiz = null;
  const openDlg = (html, cls = '') => {
    dlg.className = cls;
    dlg.innerHTML = `<button class="dlg-x" data-act="close-dlg" aria-label="Close">${icon('x')}</button>${html}`;
    if (!dlg.open) { try { dlg.showModal(); } catch { dlg.setAttribute('open', ''); } }
  };
  const closeDlg = () => {
    if (quiz && quiz.ctl) quiz.ctl.abort();
    quiz = null;
    if (dlg.open) { try { dlg.close(); } catch { dlg.removeAttribute('open'); } }
  };
  dlg.addEventListener('click', e => { if (e.target === dlg) closeDlg(); });
  dlg.addEventListener('close', () => { if (quiz && quiz.ctl) quiz.ctl.abort(); quiz = null; });

  async function copyText(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      toast(label);
    } catch {
      openDlg(`<h2>Copy this text</h2><p class="muted">Automatic copying is blocked here. Select the text and copy it.</p>
        <textarea class="copybox" rows="12" readonly>${esc(text)}</textarea>`);
      const ta = dlg.querySelector('textarea');
      ta.focus(); ta.select();
    }
  }

  function openSettings() {
    const s = S.settings;
    const langs = ['English', 'Croatian', 'Albanian', 'Ukrainian', 'Polish', 'German', 'Spanish', 'French', 'Italian', 'Serbian', 'Bosnian', 'Macedonian', 'Turkish', 'Russian'];
    openDlg(`<h2>Settings</h2>
      <p class="muted">These shape every lesson prompt and quiz, in all three designs.</p>
      <label class="fld"><span>Explain lessons in</span><input data-set="explainIn" list="langlist" value="${esc(s.explainIn)}" autocomplete="off">
        <small>Examples stay in the language you are learning.</small></label>
      <label class="fld"><span>My native language</span><input data-set="native" value="${esc(s.native)}" placeholder="for example Spanish" autocomplete="off">
        <small>Claude points out mistakes typical for its speakers.</small></label>
      <label class="fld"><span>Topics I enjoy</span><input data-set="interests" value="${esc(s.interests)}" placeholder="for example travel, football, cooking" autocomplete="off">
        <small>Used for example sentences.</small></label>
      <label class="chk"><input type="checkbox" data-set="showExtras" ${s.showExtras ? 'checked' : ''}> Show suggested topics (common gaps the original list doesn’t cover)</label>
      <datalist id="langlist">${langs.map(l => `<option value="${l}">`).join('')}</datalist>
      <div class="dlg-foot"><button class="btn primary" data-act="close-dlg">Done</button></div>`, 'settings');
  }

  function openExport() {
    const L = GP.lang();
    if (!L.topics.length) {
      openDlg(`<h2>Export / import</h2><p class="muted">There are no ${L.name} topics yet, so there is nothing to export.</p>`);
      return;
    }
    openDlg(`<h2>Export / import · ${L.name}</h2>
      <div class="ex-grid">
        <section><h3>Markdown checklist</h3><p class="muted">Same style as the source file: ⭐ fluent, [P], [L], [ ].</p>
          <textarea id="exMd" rows="9" readonly>${esc(GP.exportMd())}</textarea>
          <button class="btn" data-act="copy-text" data-src="exMd">${icon('copy')} Copy Markdown</button></section>
        <section><h3>Backup</h3><p class="muted">Keep it somewhere safe; paste it below to restore.</p>
          <textarea id="exJson" rows="9" readonly>${esc(GP.exportJson())}</textarea>
          <button class="btn" data-act="copy-text" data-src="exJson">${icon('copy')} Copy backup</button></section>
      </div>
      <section class="im"><h3>Restore a backup</h3>
        <textarea id="imTxt" rows="4" placeholder="Paste a Grammar Path backup here"></textarea>
        <div class="im-row" id="imRow"><button class="btn" data-act="import-ask">Replace my ${L.name} progress…</button></div>
        <p id="imMsg" class="muted" role="status"></p></section>`, 'wide');
  }

  /* ---------- quiz (in-page, via the sample capability) ---------- */
  const QUIZ_ERR = {
    rate_limited: 'Too many requests just now. Try again in a minute.',
    session_expired: 'Please sign in to Claude again to use the quiz.',
    refused: 'Claude declined to write this quiz. Try a lesson link instead.',
  };
  const HIDE = ['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'];

  function validQuestions(d) {
    const qs = d && Array.isArray(d.questions) ? d.questions : Array.isArray(d) ? d : null;
    if (!qs) return null;
    const ok = qs.filter(q => q && typeof q.q === 'string' && Array.isArray(q.options) && q.options.length === 4 &&
      q.options.every(o => typeof o === 'string') && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4)
      .slice(0, 5).map(q => ({ q: q.q, options: q.options, answer: q.answer, why: typeof q.why === 'string' ? q.why : '' }));
    return ok.length >= 3 ? ok : null;
  }

  async function startQuiz(id) {
    const t = GP.topic(id);
    if (!t || !GP.sample) return;
    if (quiz && quiz.ctl) quiz.ctl.abort();
    quiz = { id, qs: null, picks: [], checked: false, ctl: new AbortController() };
    const mine = quiz;
    openDlg(`<h2>Quick quiz</h2><p class="muted">${esc(t.t)} · ${t.lvl}</p>
      <div id="qz" class="qz"><p class="qz-wait"><span class="spin"></span>Thinking… Claude is writing 5 questions.</p></div>
      <div class="dlg-foot" id="qzFoot"><button class="btn" data-act="close-dlg">Stop</button></div>`, 'quiz');
    try {
      const data = await GP.sample.json(GP.quizPrompt(id), { cache: false, signal: mine.ctl.signal });
      if (quiz !== mine) return;
      const qs = validQuestions(data);
      if (!qs) throw { code: 'invalid_json' };
      mine.qs = qs;
      renderQuiz();
    } catch (e) {
      if (quiz !== mine || (e && e.code === 'cancelled')) return;
      const code = e && e.code;
      if (HIDE.includes(code)) { S.sampleOk = false; GP.emit(); }
      let msg = HIDE.includes(code) ? 'Claude isn’t available to this page, so the quiz is turned off. The lesson links still work.'
        : QUIZ_ERR[code] || 'Couldn’t get a quiz this time.';
      if (code === 'rate_limited' && e.reason === 'usage_limit') msg = 'You’ve reached your Claude usage limit for now.';
      $('#qz').innerHTML = `<p class="qz-err">${esc(msg)}</p>`;
      $('#qzFoot').innerHTML = HIDE.includes(code) || code === 'rate_limited' || code === 'session_expired'
        ? `<button class="btn" data-act="close-dlg">Close</button>`
        : `<button class="btn" data-act="close-dlg">Close</button><button class="btn primary" data-act="quiz" data-id="${id}">Try again</button>`;
    }
  }

  function renderQuiz() {
    const q = quiz;
    if (!q || !q.qs) return;
    const s = GP.item(q.id).s | 0;
    $('#qz').innerHTML = q.qs.map((x, i) => {
      const verdict = q.checked ? (q.picks[i] === x.answer ? ' ok' : ' bad') : '';
      return `<fieldset class="qz-q${verdict}"><legend><span class="qz-n">${i + 1}</span>${esc(x.q)}</legend>
        ${x.options.map((o, j) => {
          const cls = q.checked ? (j === x.answer ? ' right' : q.picks[i] === j ? ' wrong' : '') : '';
          return `<label class="qz-o${cls}"><input type="radio" name="qz${i}" value="${j}" data-qz="${i}" ${q.picks[i] === j ? 'checked' : ''} ${q.checked ? 'disabled' : ''}><span>${esc(o)}</span></label>`;
        }).join('')}
        ${q.checked && x.why ? `<p class="qz-why">${esc(x.why)}</p>` : ''}</fieldset>`;
    }).join('');
    const answered = q.qs.every((_, i) => Number.isInteger(q.picks[i]));
    if (!q.checked) {
      $('#qzFoot').innerHTML = `<span class="muted">${q.picks.filter(Number.isInteger).length}/${q.qs.length} answered</span>
        <button class="btn primary" data-act="qz-check" ${answered ? '' : 'disabled'}>Check answers</button>`;
    } else {
      const score = q.qs.filter((x, i) => q.picks[i] === x.answer).length;
      const pass = score >= Math.ceil(q.qs.length * 0.8);
      const promote = pass && s < 3
        ? `<button class="btn primary" data-act="qz-promote">Mark as ${GP.STAGES[s + 1]}</button>` : '';
      $('#qzFoot').innerHTML = `<p class="qz-score"><b>${score}/${q.qs.length}</b> ${pass ? (s < 3 ? 'Nicely done.' : 'Still fluent.') : 'Worth another round of practice.'}</p>
        <button class="btn" data-act="quiz" data-id="${q.id}">New quiz</button>${promote}`;
    }
  }

  dlg.addEventListener('change', e => {
    const r = e.target.closest('[data-qz]');
    if (r && quiz && !quiz.checked) {
      quiz.picks[+r.dataset.qz] = +r.value;
      const answered = quiz.qs.every((_, i) => Number.isInteger(quiz.picks[i]));
      const foot = $('#qzFoot');
      foot.querySelector('.muted').textContent = `${quiz.picks.filter(Number.isInteger).length}/${quiz.qs.length} answered`;
      foot.querySelector('[data-act="qz-check"]').disabled = !answered;
    }
  });

  /* ---------- event delegation ---------- */
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const d = el.dataset, id = d.id;
    switch (d.act) {
      case 'lang': GP.go(d.code, S.view); break;
      case 'view': GP.go(S.lang, d.v); break;
      case 'stage': GP.setStage(id, +d.s); break;
      case 'tick': ui.justTicked = `${id}:${d.k}`; GP.tick(id, +d.k); break;
      case 'review': GP.review(id, d.ok === '1'); toast(d.ok === '1' ? 'Pushed to a longer interval' : 'Back to short reviews'); break;
      case 'open': {
        const toggle = d.toggle && S.sel[S.view] === id;
        if (d.reveal) ui.reveal = id;
        GP.select(toggle ? null : id);
        break;
      }
      case 'close-sel': GP.select(null); break;
      case 'copy': copyText(GP.promptFor(id, d.mode), 'Prompt copied. Paste it into a new Claude chat.'); break;
      case 'copy-text': { const src = document.getElementById(d.src); if (src) copyText(src.value, 'Copied'); break; }
      case 'quiz': startQuiz(id); break;
      case 'qz-check': if (quiz) { quiz.checked = true; renderQuiz(); } break;
      case 'qz-promote': if (quiz) {
        const next = (GP.item(quiz.id).s | 0) + 1;
        GP.setStage(quiz.id, next);
        toast(`Marked as ${GP.STAGES[next]}`);
        closeDlg();
      } break;
      case 'settings': openSettings(); break;
      case 'export': openExport(); break;
      case 'close-dlg': closeDlg(); break;
      case 'filter-due': GP.setFilter('status', 'due'); break;
      case 'clear-filter': S.filter.q = ''; GP.setFilter('status', 'all'); break;
      case 'import-ask': {
        const txt = $('#imTxt').value.trim(), msg = $('#imMsg');
        if (!txt) { msg.textContent = 'Paste a backup first.'; break; }
        try { JSON.parse(txt); } catch { msg.textContent = 'That isn’t valid JSON.'; break; }
        $('#imRow').innerHTML = `<p>This replaces all ${GP.lang().name} progress and notes.</p>
          <button class="btn primary" data-act="import-do">Yes, replace</button><button class="btn" data-act="import-cancel">Cancel</button>`;
        break;
      }
      case 'import-cancel':
        $('#imRow').innerHTML = `<button class="btn" data-act="import-ask">Replace my ${GP.lang().name} progress…</button>`;
        break;
      case 'import-do': {
        const r = GP.importJson($('#imTxt').value);
        $('#imMsg').textContent = r.msg;
        $('#imRow').innerHTML = `<button class="btn" data-act="import-ask">Replace my ${GP.lang().name} progress…</button>`;
        if (r.ok) { toast(r.msg); $('#exMd').value = GP.exportMd(); $('#exJson').value = GP.exportJson(); }
        break;
      }
    }
  });

  document.addEventListener('input', e => {
    const t = e.target;
    if (t.matches('[data-note]')) GP.setNote(t.dataset.note, t.value);
    else if (t.matches('[data-set]') && t.type !== 'checkbox') GP.setSetting(t.dataset.set, t.value);
    else if (t.id === 'q') GP.setFilter('q', t.value);
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.matches('[data-set]') && t.type === 'checkbox') GP.setSetting(t.dataset.set, t.checked);
    else if (t.id === 'status') GP.setFilter('status', t.value);
    else if (t.id === 'extras') GP.setSetting('showExtras', t.checked);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !dlg.open && S.sel[S.view]) {
      const a = document.activeElement;
      if (a && a.matches('input, textarea')) return;
      GP.select(null);
    }
  });
}
