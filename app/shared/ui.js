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
    chat: '<path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-4 3.5V16H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
    chev: '<path d="m7 10 5 5 5-5"/>',
  };
  const icon = ui.icon = (n, cls = 'ic') =>
    `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;
  // Lesson buttons teach in the page when Claude is the chosen LLM and available here, otherwise they open a chat.
  ui.lessonIcon = (cls = 'ic') => icon(GP.inPage() ? 'chat' : 'ext', cls);
  // A lesson control. Teaching in the page it is a plain button: Claude's apps catch every link click with an
  // "Open this site?" prompt, even one the page cancels, so it must not be a link. Otherwise it is a link to a
  // new chat with the chosen LLM (Settings → Preferred LLM); a click also copies the prompt where that helps.
  ui.lesson = (id, mode, { cls = '', fk = '', title = '' }, inner) => {
    const attrs = `${cls ? ` class="${cls}"` : ''}${fk ? ` data-fk="${fk}"` : ''}${title ? ` title="${esc(title)}"` : ''} data-act="lesson" data-id="${id}" data-mode="${mode}"`;
    return GP.inPage()
      ? `<button type="button"${attrs}>${inner}</button>`
      : `<a${attrs} href="${esc(GP.lessonUrl(id, mode))}" target="_blank" rel="noopener">${inner}</a>`;
  };

  // Short display name: "Possessive adjectives: my, your…" -> "Possessive adjectives"
  GP.short = t => {
    let s = t.split(' (')[0];
    const c = s.indexOf(': ');
    if (c >= 8) s = s.slice(0, c);
    // "Name — a long description" (many C1 and C2 topics): keep the name. A short tail, as in
    // "Past Simple — irregular verbs", is part of the name.
    const d = s.indexOf(' — ');
    if (d > 0 && s.slice(0, d).split(' ').length >= 3 && s.length - d - 3 >= 25) s = s.slice(0, d);
    return s;
  };
  // The span of levels a language covers, as "A0 to C2"; languages without a list yet follow English.
  GP.range = (L = GP.lang()) => {
    const lv = (L.levels.length ? L : GP.LANGS[0]).levels;
    return `${lv[0].id} to ${lv[lv.length - 1].id}`;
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
        ${ui.lesson(id, 'review', { cls: 'btn sm ghost', fk: `rf-${id}` }, `Refresher ${ui.lessonIcon()}`)}</div></div>`;
    } else if (d) {
      review = `<p class="tc-review">Next review in ${d.inDays} day${d.inDays === 1 ? '' : 's'}</p>`;
    }
    const modes = Object.entries(GP.MODES).map(([m, info]) => `<li class="tc-mode${m === primary ? ' primary' : ''}">
      ${ui.lesson(id, m, { cls: 'tc-go', fk: `ln-${id}-${m}` }, `<b>${info.label}${m === primary ? ' <em>suggested</em>' : ''}</b><span>${info.hint}</span>${ui.lessonIcon('ic tc-ext')}`)}
      <button class="tc-copy" data-act="copy" data-id="${id}" data-mode="${m}" data-fk="cp-${id}-${m}" title="Copy prompt" aria-label="Copy the ${info.label} prompt">${icon('copy')}</button></li>`).join('');
    // The last grade from each graded lesson; set by the in-page chat, or picked here after a chat elsewhere.
    const goal = GP.goal();
    const grades = GP.GRADED.map(m => {
      const x = it.g && it.g[m], lab = GP.MODES[m].label;
      return `<label class="tc-grade${x && x.n >= goal ? ' ok' : ''}"${x && x.at ? ` title="Graded ${GP.fmtDate(x.at)}"` : ''}><span>${lab}</span>
        <select data-grade="${id}" data-mode="${m}" data-fk="gr-${id}-${m}" aria-label="${lab} grade, 1 to 5"><option value="0">–</option>${
          [1, 2, 3, 4, 5].map(n => `<option value="${n}"${x && x.n === n ? ' selected' : ''}>${n}/5</option>`).join('')}</select></label>`;
    }).join('');
    const quiz = S.sampleOk
      ? `<button class="btn tc-quiz" data-act="quiz" data-id="${id}" data-fk="qz-${id}">Quick quiz · 5 questions in this page</button>` : '';
    return `<div class="tc">
      <div class="tc-head"><span class="tc-lvl">${t.lvl}</span>${t.extra ? '<span class="chip">Bonus</span>' : ''}<h3>${esc(t.t)}</h3></div>
      <div class="tc-stages" role="group" aria-label="Stage">${stages}</div>
      ${dates ? `<p class="tc-dates">${dates}</p>` : ''}
      ${review}
      <p class="tc-label">Learn with ${GP.ai().name}</p>
      <ul class="tc-modes">${modes}</ul>
      <div class="tc-grades"><p class="tc-label">Your grades <span>goal ${goal}/5</span></p><div>${grades}</div></div>
      ${quiz}
      <label class="tc-note"><span class="tc-label">Notes</span>
        <textarea data-note="${id}" data-fk="note-${id}" rows="3" placeholder="Own examples, rules of thumb, mistakes to watch…">${esc(it.note || '')}</textarea></label>
    </div>`;
  };

  /* Scroll an element into view. Android in-app browsers (an Android WebView, as in the Claude Android app)
     can ignore a smooth scroll the page asks for, so there it jumps at once. Elsewhere it scrolls smoothly,
     then checks once the scroll should have finished and jumps the rest of the way if it didn't arrive.
     A person scrolling meanwhile cancels the check. */
  const inAndroidApp = () => /; wv\)/.test(navigator.userAgent);
  ui.scrollToEl = (el, block = 'start') => {
    const smooth = !inAndroidApp() && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ block, behavior: smooth ? 'smooth' : 'auto' });
    if (!smooth) return;
    let touched = false;
    const mark = () => { touched = true; };
    const kinds = ['wheel', 'touchstart', 'keydown'];
    kinds.forEach(k => addEventListener(k, mark, { passive: true }));
    setTimeout(() => {
      kinds.forEach(k => removeEventListener(k, mark));
      if (touched || !el.isConnected) return;
      const r = el.getBoundingClientRect();
      const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      const off = block === 'center' ? r.top + r.height / 2 - innerHeight / 2 : r.top - pad;
      if (Math.abs(off) > 48) el.scrollIntoView({ block });
    }, 900);
  };

  /* ---------- app version (GP.VERSION in core.js) ---------- */
  {
    const v = `v${GP.VERSION}`, [y, m, d] = GP.RELEASED.split('-').map(Number);
    $('#hVer').textContent = ' ' + v;
    $('#fVer').textContent = `Grammar Path ${v} · ${new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  }

  /* ---------- shell ---------- */
  const emptyHtml = L => `<div class="empty">
    ${GP.flag(L.code, 'flag big', true)}
    <h2>The ${L.name} checklist is coming soon</h2>
    <p>${L.nativeName} topics will appear here, grouped from ${GP.range()} like the English list. Progress in your other languages stays as it is.</p>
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
      ? `${L.name} grammar from ${GP.range(L)}. The topic list is on its way.`
      : `${L.name} grammar from ${GP.range(L)}: learn each topic, practise it, then use it fluently. ${GP.inPage() ? 'Claude teaches each lesson right here.' : `Lessons open in ${GP.ai().name}.`}`;
    $('#lessonNote').textContent = GP.inPage()
      ? 'Lesson buttons start a lesson with Claude right in this page. The copy button next to each one copies the lesson prompt for a Claude chat.'
      : GP.ai().paste
        ? `Lesson buttons copy the lesson prompt and open ${GP.ai().name} in a new tab: paste it there to start. The copy button next to each one only copies the prompt.`
        : `Lesson buttons open a new ${GP.ai().name} chat with the lesson prompt filled in. The copy button next to each one copies the prompt instead.`;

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
             ${ui.lesson(n.id, GP.modeFor(n.id), { cls: 'btn primary sm', fk: `tl-${n.id}` }, `${GP.MODES[GP.modeFor(n.id)].label} with ${GP.ai().name} ${ui.lessonIcon()}`)}`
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
      if (el) ui.scrollToEl(el, 'center');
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
    if (cls !== 'lesson') leaveLesson();
    dlg.className = cls;
    dlg.innerHTML = `<button class="dlg-x" data-act="close-dlg" aria-label="Close">${icon('x')}</button>${html}`;
    if (!dlg.open) { try { dlg.showModal(); } catch { dlg.setAttribute('open', ''); } }
  };
  const closeDlg = () => {
    if (quiz && quiz.ctl) quiz.ctl.abort();
    quiz = null;
    leaveLesson();
    if (dlg.open) { try { dlg.close(); } catch { dlg.removeAttribute('open'); } }
  };
  dlg.addEventListener('click', e => { if (e.target === dlg && !dlg.classList.contains('lesson')) closeDlg(); });
  // The close event arrives a moment after the dialog shuts; if it was opened again meanwhile, leave the new content alone.
  dlg.addEventListener('close', () => {
    if (dlg.open) return;
    if (quiz && quiz.ctl) quiz.ctl.abort();
    quiz = null;
    leaveLesson();
  });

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

  // "Explain lessons in": a real list (English plus the languages the learner added), ending in "Add a language…".
  // It used to be a text box with suggestions, which only offers entries matching what's typed, so once it
  // said "Ukrainian" no other language could be picked.
  function exPickHtml(adding = false, msg = '', bad = false) {
    const cur = (S.settings.explainIn.trim() || 'English').toLowerCase();
    const opts = GP.explainLangs().map(l =>
      `<option value="${esc(l)}"${!adding && l.toLowerCase() === cur ? ' selected' : ''}>${esc(l)}</option>`).join('');
    return `<label for="exSel"><span>Explain lessons in</span></label>
      <div class="ex-pick"><select id="exSel">${opts}<option value="__add"${adding ? ' selected' : ''}>Add a language…</option></select>
        ${!adding && !GP.BASE_LANGS.some(l => l.toLowerCase() === cur) ? '<button type="button" class="btn sm ghost" data-act="ex-remove">Remove from list</button>' : ''}</div>
      ${adding ? `<div class="ex-add"><input id="exNew" list="langlist" maxlength="40" placeholder="Language name" autocomplete="off" aria-label="Language to add">
        <button type="button" class="btn sm" data-act="ex-add">Add</button><button type="button" class="btn sm ghost" data-act="ex-cancel">Cancel</button></div>` : ''}
      <small id="exMsg" role="status"${bad ? ' class="bad"' : ''}>${esc(msg || 'Examples stay in the language you are learning. Languages you add stay in this list.')}</small>`;
  }
  function exRender(adding, msg = '', bad = false) {
    const f = $('#exFld');
    if (!f) return;
    f.innerHTML = exPickHtml(adding, msg, bad);
    $(adding ? '#exNew' : '#exSel').focus();
  }
  function exAdd() {
    const inp = $('#exNew');
    if (!inp) return;
    const v = inp.value.trim(), got = v && GP.addExplainLang(v);
    if (got) return exRender(false, `Lessons are now explained in ${got}.`);
    const keep = inp.value;
    exRender(true, v ? 'Use letters only, for example Ukrainian.' : 'Type the name of a language first.', true);
    $('#exNew').value = keep;
  }

  // The "Claude in this page" line in Settings; it updates while Settings is open (the check can finish later).
  function chatStatusHtml() {
    const c = GP.chatStatus(), label = c.ok ? 'Available' : c.why === 'checking' ? 'Checking' : 'Not available';
    return `<b class="${c.ok ? 'ok' : c.why === 'checking' ? '' : 'off'}">Claude in this page: ${label}</b> ${esc(c.text)}`
      + (c.ok || c.why === 'checking' ? '' : ` <code>${esc(c.why)}</code>`);
  }
  GP.on(() => { const el = document.getElementById('aiStatus'); if (el) el.innerHTML = chatStatusHtml(); });

  function openSettings() {
    const s = S.settings;
    const langs = ['English', 'Croatian', 'Albanian', 'Ukrainian', 'Polish', 'German', 'Spanish', 'French', 'Italian', 'Serbian', 'Bosnian', 'Macedonian', 'Turkish', 'Russian'];
    openDlg(`<h2>Settings</h2>
      <p class="muted">These shape every lesson prompt and quiz, in all three designs.</p>
      <fieldset class="ai-pick"><legend>Preferred LLM</legend>
        <div class="ai-seg">${Object.entries(GP.AIS).map(([k, a]) => `<label><input type="radio" name="ai" data-set="ai" value="${k}" ${s.ai === k ? 'checked' : ''}>${a.name}</label>`).join('')}</div>
        <dl class="ai-desc">
          <div data-ai="claude"><dt>Claude</dt><dd>Teaches the lesson right here in the page, as a chat, and you can mark the stage from it. Where that isn’t available, it opens a new Claude chat with the lesson prompt filled in.</dd></div>
          <div data-ai="chatgpt"><dt>ChatGPT</dt><dd>Opens ChatGPT in a new tab with the lesson prompt filled in. The prompt is also copied, so you can paste it if the box comes up empty.</dd></div>
          <div data-ai="gemini"><dt>Gemini</dt><dd>Gemini can’t be opened with a prompt filled in, so the lesson prompt is copied and Gemini opens in a new tab: paste it there to start (Ctrl+V or ⌘V, or long-press and Paste on a phone).</dd></div>
        </dl>
        <p class="ai-status" id="aiStatus" role="status">${chatStatusHtml()}</p>
        <small>With ChatGPT or Gemini, come back here to tick Learned, Practiced or Fluent. Quick quizzes always run with Claude, in this page. In the Claude apps, opening another site may ask you to confirm first.</small>
      </fieldset>
      <fieldset class="ai-pick"><legend>Grade I’m aiming for</legend>
        <div class="ai-seg">${[3, 4, 5].map(n => `<label><input type="radio" name="goal" data-set="goal" value="${n}" ${GP.goal() === n ? 'checked' : ''}>${n}/5</label>`).join('')}</div>
        <small>Practice and Fluency check end with a grade from 1 to 5, where 5 is best. Lessons tell you when you reach this grade, so you can mark a topic Practiced or Fluent without aiming for a perfect score.</small>
      </fieldset>
      <div class="fld" id="exFld">${exPickHtml()}</div>
      <label class="fld"><span>My native language</span><input data-set="native" value="${esc(s.native)}" placeholder="for example Spanish" autocomplete="off">
        <small>The tutor points out mistakes typical for its speakers, and translation exercises use only this language. Leave it empty for no translation exercises.</small></label>
      <label class="fld"><span>Topics I enjoy</span><input data-set="interests" value="${esc(s.interests)}" placeholder="for example travel, football, cooking" autocomplete="off">
        <small>Used for example sentences.</small></label>
      <label class="chk"><input type="checkbox" data-set="showExtras" ${s.showExtras ? 'checked' : ''}> Show bonus topics (the list’s “Additional topics to consider”)</label>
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
      if (HIDE.includes(code)) { S.sampleOk = false; S.sampleWhy = code; GP.emit(); }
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

  /* ---------- lesson chat (in-page, via the sample capability) ----------
     Runs the same prompt the chat links carry as a conversation inside the page. The page keeps
     the turns and sends them all each time: Claude remembers nothing between calls. Lessons last
     while the page is open, so closing the dialog and pressing Learn again picks up where it was. */
  const LS_FORMAT = '\n\n(We are chatting inside a small study app. Reply in Markdown: short paragraphs, **bold**, ' +
    'lists and simple tables; no HTML. Whenever you ask me something, stop and wait for my reply.)';
  const LS_TARGET = { learn: 1, practice: 2, fluency: 3 };
  const LS_ERR = {
    rate_limited: 'Too many requests just now. Wait a minute, then try again.',
    session_expired: 'Please sign in to Claude again, then try again.',
    refused: 'Claude declined to answer that. Try putting it another way.',
    empty_completion: 'Claude sent an empty reply. Try again, or put it another way.',
    prompt_too_large: 'This lesson has grown too long. Start over to continue.',
    upstream_error: 'The connection dropped before Claude finished. Try again.',
  };
  const lessons = new Map();
  let lesson = null;

  function leaveLesson() {
    if (lesson && lesson.ctl) lesson.ctl.abort();
    lesson = null;
  }

  function openLesson(id, mode) {
    const t = GP.topic(id), m = GP.MODES[mode];
    if (!t || !m || !GP.sample) return;
    const key = `${S.lang}:${id}:${mode}`;
    let L = lessons.get(key);
    if (!L) lessons.set(key, L = { id, mode, turns: [], cut: new Set(), live: '', busy: false, ctl: null, err: null, gen: 0, askRestart: false });
    if (quiz && quiz.ctl) quiz.ctl.abort();
    quiz = null;
    if (lesson && lesson !== L) leaveLesson();
    openDlg(`<header class="ls-head"><p class="ls-sub"><span class="tc-lvl">${t.lvl}</span>${m.label} · Claude teaches it here</p>
        <h2>${esc(t.t)}</h2></header>
      <div class="ls-log" id="lsLog" role="log" aria-live="polite"></div>
      <div class="ls-err" id="lsErr" hidden></div>
      <form class="ls-form" id="lsForm"><textarea id="lsIn" rows="1" placeholder="Type your answer…" aria-label="Your reply"></textarea><span id="lsBtn"></span></form>
      <div class="ls-foot" id="lsFoot"></div>`, 'lesson');
    lesson = L;
    paintLesson();
    $('#lsIn').focus();
    const last = L.turns[L.turns.length - 1];
    if (!last || last.role === 'user') sendLesson();
  }

  async function sendLesson(text) {
    const L = lesson;
    if (!L || L.busy || !GP.sample) return;
    if (!L.turns.length) L.turns.push({ role: 'user', content: GP.promptFor(L.id, L.mode) + LS_FORMAT });
    if (text) L.turns.push({ role: 'user', content: text });
    if (L.turns[L.turns.length - 1].role !== 'user') return;
    // The opening lesson gets the standard model; answers to the learner get the quick one, so replies come fast.
    const opening = !L.turns.some(t => t.role === 'assistant');
    const gen = L.gen;
    L.busy = true; L.err = null; L.live = ''; L.ctl = new AbortController();
    paintLesson();
    const input = L.turns.length > 41 ? [L.turns[0], ...L.turns.slice(-40)] : L.turns.slice();
    let r = null, err = null;
    try {
      r = await GP.sample(input, {
        cache: false, signal: L.ctl.signal, modelTier: opening ? 'default' : 'quick',
        onText: ({ text: so }) => { if (L.gen === gen) { L.live = so; if (lesson === L) paintLive(); } },
      });
    } catch (e) { err = e || {}; }
    if (L.gen !== gen) return; // started over meanwhile
    L.busy = false; L.ctl = null; L.live = '';
    if (r) {
      L.turns.push({ role: 'assistant', content: r.text });
      if (r.truncated) L.cut.add(L.turns.length - 1);
      const n = GP.GRADED.includes(L.mode) ? GP.gradeIn(r.text) : 0;
      if (n) { L.grade = n; GP.setGrade(L.id, L.mode, n); }
    } else {
      const code = err.code;
      if (err.text && code !== 'refused') { L.turns.push({ role: 'assistant', content: err.text }); L.cut.add(L.turns.length - 1); }
      if (code !== 'cancelled') {
        let msg = HIDE.includes(code) ? 'Claude can’t run inside this page here. Open the lesson in a Claude chat instead.'
          : LS_ERR[code] || LS_ERR.upstream_error;
        if (code === 'rate_limited' && err.reason === 'usage_limit') msg = 'You’ve reached your Claude usage limit for now.';
        L.err = { code, msg };
        if (HIDE.includes(code)) { S.sampleOk = false; S.sampleWhy = code; GP.emit(); }
      }
    }
    if (lesson === L) paintLesson(true);
  }

  function paintLesson(keepScroll) {
    const L = lesson, log = $('#lsLog');
    if (!L || !log) return;
    const top = log.scrollTop;
    const opening = !L.turns.some(t => t.role === 'assistant');
    const wait = opening
      ? 'Claude is preparing the lesson… If Claude asks, allow this page to use it.'
      : 'Claude is thinking…';
    log.innerHTML = `<p class="ls-intro">Claude teaches this topic step by step. Answer in the box below: Enter sends, Shift+Enter starts a new line.</p>` +
      L.turns.map((t, i) => !i ? '' : t.role === 'user'
        ? `<div class="ls-msg me">${esc(t.content)}</div>`
        : `<div class="ls-msg ai">${md(t.content)}${L.cut.has(i) ? '<p class="ls-cut">Reply cut short.</p>' : ''}</div>`).join('') +
      (L.busy ? `<div class="ls-msg ai" id="lsLive" aria-busy="true">${L.live ? md(L.live) : `<p class="ls-wait"><span class="spin"></span>${wait}</p>`}</div>` : '');
    log.scrollTop = keepScroll ? top : log.scrollHeight;
    const last = L.turns[L.turns.length - 1], er = $('#lsErr');
    er.hidden = !L.err;
    er.innerHTML = L.err ? `<span>${esc(L.err.msg)}</span>${last && last.role === 'user' && !HIDE.includes(L.err.code)
      ? '<button class="btn sm" data-act="ls-retry">Try again</button>' : ''}` : '';
    $('#lsBtn').innerHTML = L.busy
      ? `<button class="btn" type="button" data-act="ls-stop">Stop</button>`
      : `<button class="btn primary" type="submit">Send</button>`;
    paintFoot();
  }

  // While a reply streams, follow it down until its first line reaches the top, then leave the scroll to the reader.
  function paintLive() {
    const el = $('#lsLive'), log = $('#lsLog');
    if (!el || !log) return;
    const follow = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
    el.innerHTML = md(lesson.live);
    if (follow) log.scrollTop = Math.min(log.scrollHeight - log.clientHeight, el.offsetTop - 12);
  }

  function paintFoot() {
    const L = lesson, foot = $('#lsFoot');
    if (!L || !foot) return;
    const it = GP.item(L.id), s = it.s | 0, target = LS_TARGET[L.mode], d = GP.due(it);
    const g = L.grade || 0, goal = GP.goal(), met = g >= goal;
    const grade = g ? `<span class="ls-grade${met ? ' ok' : ''}"><b>Grade ${g}/5</b> ${met ? `your goal of ${goal} reached` : `your goal is ${goal}`}</span>` : '';
    let mark = '';
    if (L.mode === 'review') {
      if (d && d.due) mark = `<button class="btn sm" data-act="review" data-ok="1" data-id="${L.id}">Still solid</button>
        <button class="btn sm" data-act="review" data-ok="0" data-id="${L.id}">Needs work</button>`;
    } else if (s < target) {
      mark = `<button class="btn sm${g && met ? ' primary' : ''}" data-act="ls-mark">${icon('check')} Mark as ${GP.STAGES[target]}</button>`;
    } else {
      mark = `<span class="ls-done">${icon('check')} ${GP.STAGES[s]}</span>`;
    }
    foot.innerHTML = `${grade}${mark}<span class="ls-gap"></span>
      <button class="btn sm ghost" data-act="ls-restart">${L.askRestart ? 'Click again to start over' : 'Start over'}</button>
      <a class="btn sm ghost" href="${esc(GP.lessonUrl(L.id, L.mode))}" target="_blank" rel="noopener">Open in Claude chat ${icon('ext')}</a>`;
  }
  GP.on(() => { if (lesson && dlg.open) paintFoot(); });

  const fitInput = ta => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight + 2, 160) + 'px'; };
  dlg.addEventListener('submit', e => {
    if (e.target.id !== 'lsForm') return;
    e.preventDefault();
    const ta = $('#lsIn'), v = ta.value.trim();
    if (!v || !lesson || lesson.busy) return;
    ta.value = '';
    fitInput(ta);
    sendLesson(v);
  });
  dlg.addEventListener('keydown', e => {
    if (e.target.id === 'exNew' && !e.isComposing && (e.key === 'Enter' || e.key === 'Escape')) {
      e.preventDefault();      // Escape here cancels adding, not the whole Settings dialog
      if (e.key === 'Enter') exAdd(); else exRender(false);
      return;
    }
    if (e.target.id === 'lsIn' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      $('#lsForm').requestSubmit();
    }
  });
  dlg.addEventListener('input', e => { if (e.target.id === 'lsIn') fitInput(e.target); });

  /* Minimal Markdown for Claude's replies. The text is escaped first, so nothing in a reply becomes markup;
     only the patterns below turn into tags. Underscores stay literal: exercises use "___" for gaps. */
  function mdInline(s) {
    const code = [];
    s = s.replace(/`([^`\n]+)`/g, (_, c) => `\u0000${code.push(c) - 1}\u0000`)
      .replace(/\*\*(?=\S)([^\n]+?)\*\*/g, '<b>$1</b>')
      .replace(/(^|[^*\w])\*(?=\S)([^*\n]+?)\*(?![*\w])/g, '$1<i>$2</i>')
      .replace(/~~(?=\S)([^~\n]+?)~~/g, '<del>$1</del>');
    return s.replace(/\u0000(\d+)\u0000/g, (_, k) => `<code>${code[k]}</code>`);
  }
  function md(src) {
    const lines = esc(String(src).replace(/\r/g, '')).split('\n');
    const FENCE = /^\s*```/, TABLE = /^\s*\|.*\|\s*$/, HEAD = /^\s*#{1,6}\s+/, RULE = /^\s*([-*_])(\s*\1){2,}\s*$/,
      QUOTE = /^\s*&gt;\s?/, UL = /^\s*[-*•]\s+/, OL = /^\s*\d+[.)]\s+/;
    const block = l => FENCE.test(l) || TABLE.test(l) || HEAD.test(l) || RULE.test(l) || QUOTE.test(l) || UL.test(l) || OL.test(l);
    const cells = l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => mdInline(c.trim()));
    let out = '', i = 0;
    while (i < lines.length) {
      const l = lines[i];
      if (!l.trim()) { i++; continue; }
      if (FENCE.test(l)) {
        const buf = [];
        for (i++; i < lines.length && !FENCE.test(lines[i]); i++) buf.push(lines[i]);
        i++;
        out += `<pre><code>${buf.join('\n')}</code></pre>`;
      } else if (TABLE.test(l)) {
        const rows = [];
        while (i < lines.length && TABLE.test(lines[i])) rows.push(lines[i++]);
        const sep = rows.length > 1 && /^[\s|:-]+$/.test(rows[1]);
        const head = sep ? `<thead><tr>${cells(rows[0]).map(c => `<th>${c}</th>`).join('')}</tr></thead>` : '';
        const body = (sep ? rows.slice(2) : rows).map(r => `<tr>${cells(r).map(c => `<td>${c}</td>`).join('')}</tr>`).join('');
        out += `<div class="ls-tbl"><table>${head}<tbody>${body}</tbody></table></div>`;
      } else if (HEAD.test(l)) {
        out += `<h4>${mdInline(l.replace(HEAD, '').replace(/\s+#+\s*$/, ''))}</h4>`;
        i++;
      } else if (RULE.test(l)) {
        out += '<hr>';
        i++;
      } else if (QUOTE.test(l)) {
        const buf = [];
        while (i < lines.length && QUOTE.test(lines[i])) buf.push(mdInline(lines[i++].replace(QUOTE, '')));
        out += `<blockquote>${buf.join('<br>')}</blockquote>`;
      } else if (UL.test(l) || OL.test(l)) {
        const re = UL.test(l) ? UL : OL, tag = re === UL ? 'ul' : 'ol', start = tag === 'ol' ? parseInt(l, 10) : 1;
        const items = [];
        while (i < lines.length) {
          const x = lines[i];
          if (re.test(x)) items.push(mdInline(x.replace(re, '')));
          else if (items.length && /^\s{2,}\S/.test(x) && !TABLE.test(x)) items[items.length - 1] += '<br>' + mdInline(x.trim());
          else break;
          i++;
        }
        out += `<${tag}${start > 1 ? ` start="${start}"` : ''}>${items.map(x => `<li>${x}</li>`).join('')}</${tag}>`;
      } else {
        const buf = [mdInline(lines[i++])];
        while (i < lines.length && lines[i].trim() && !block(lines[i])) buf.push(mdInline(lines[i++]));
        out += `<p>${buf.join('<br>')}</p>`;
      }
    }
    return out;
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
      case 'ex-add': exAdd(); break;
      case 'ex-cancel': exRender(false); break;
      case 'ex-remove': { const n = S.settings.explainIn.trim(); GP.removeExplainLang(n); exRender(false, `${n} is off the list. Lessons are explained in English.`); break; }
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
      case 'copy': copyText(GP.promptFor(id, d.mode), `Prompt copied. Paste it into a new ${GP.ai().name} chat.`); break;
      case 'copy-text': { const src = document.getElementById(d.src); if (src) copyText(src.value, 'Copied'); break; }
      case 'lesson':
        // A link opens the chosen LLM in a new tab by itself; ChatGPT and Gemini also get the prompt copied.
        if (el.tagName === 'A') { lessonLinkCopy(id, d.mode); break; }
        // A button teaches here. If Claude went away since it was drawn, offer the prompt to copy.
        if (GP.inPage()) openLesson(id, d.mode);
        else openChatFallback(GP.chatUrl(GP.promptFor(id, d.mode)));
        break;
      case 'ls-stop': if (lesson && lesson.ctl) lesson.ctl.abort(); break;
      case 'ls-retry': sendLesson(); break;
      case 'ls-mark': if (lesson) {
        const k = LS_TARGET[lesson.mode];
        GP.setStage(lesson.id, k);
        toast(`Marked as ${GP.STAGES[k]}`);
      } break;
      case 'ls-restart': if (lesson) {
        const L = lesson;
        if (!L.askRestart) {
          L.askRestart = true;
          paintFoot();
          setTimeout(() => { L.askRestart = false; if (lesson === L) paintFoot(); }, 4000);
          break;
        }
        if (L.ctl) L.ctl.abort();
        Object.assign(L, { turns: [], cut: new Set(), live: '', busy: false, ctl: null, err: null, gen: L.gen + 1, askRestart: false, grade: 0 });
        sendLesson();
      } break;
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
    else if (t.matches('[data-set]') && t.type !== 'checkbox') GP.setSetting(t.dataset.set, t.dataset.set === 'goal' ? Number(t.value) : t.value);
    else if (t.id === 'q') GP.setFilter('q', t.value);
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.matches('[data-set]') && t.type === 'checkbox') GP.setSetting(t.dataset.set, t.checked);
    else if (t.matches('[data-grade]')) GP.setGrade(t.dataset.grade, t.dataset.mode, Number(t.value));
    else if (t.id === 'status') GP.setFilter('status', t.value);
    else if (t.id === 'extras') GP.setSetting('showExtras', t.checked);
    else if (t.id === 'exSel') {
      if (t.value === '__add') exRender(true);
      else { GP.setSetting('explainIn', t.value); exRender(false); }
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !dlg.open && S.sel[S.view]) {
      const a = document.activeElement;
      if (a && a.matches('input, textarea')) return;
      GP.select(null);
    }
  });

  /* ---------- links into a new Claude chat ----------
     A lesson link opens claude.ai/new with the prompt typed in (in a browser: a new tab).
     Some Claude apps swallow links from inside an artifact, so the click seems to do nothing.
     If the page still has focus a moment later, nothing opened: offer the prompt to copy instead. */
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="https://claude.ai/new"]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    let left = false;
    const away = () => { left = true; };
    addEventListener('blur', away);
    document.addEventListener('visibilitychange', away);
    setTimeout(() => {
      removeEventListener('blur', away);
      document.removeEventListener('visibilitychange', away);
      if (left || document.hidden || !document.hasFocus()) return;
      openChatFallback(a.href);
    }, 1200);
  });

  // Opening ChatGPT or Gemini from a lesson link: copy the prompt too. Gemini needs it pasted, so say so (or, where
  // copying is blocked, show it to copy by hand); for ChatGPT it's only a spare, in case the box comes up empty.
  function lessonLinkCopy(id, mode) {
    const a = GP.ai(), prompt = GP.promptFor(id, mode);
    if (a.paste) copyText(prompt, `Prompt copied. Paste it into ${a.name} to start.`);
    else if (a !== GP.AIS.claude) try { navigator.clipboard.writeText(prompt).catch(() => {}); } catch { /* no clipboard here */ }
  }

  function openChatFallback(href) {
    const prompt = new URL(href).searchParams.get('q') || '';
    openDlg(`<h2>Paste this into a new Claude chat</h2>
      <p class="muted">This Claude app didn’t open a new chat from inside the page. Copy the prompt, start a new chat and paste it (Ctrl+V or ⌘V).</p>
      <textarea id="chatTxt" class="copybox" rows="10" readonly>${esc(prompt)}</textarea>
      <div class="dlg-foot">
        <button class="btn primary" data-act="copy-text" data-src="chatTxt">${icon('copy')} Copy prompt</button>
        <a class="btn" href="${esc(href)}" target="_blank" rel="noopener">Try opening again ${icon('ext')}</a>
      </div>`, 'chat');
  }
}
