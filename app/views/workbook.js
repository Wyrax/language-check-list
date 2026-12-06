/* Design 1 — Workbook: a ruled exercise-book page with L / P / F tick columns. */
{
  const GP = window.GP, S = GP.state, esc = GP.esc;
  let root = null;

  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13.2c1.9 1.1 3.5 2.9 4.7 5.3C11 12.4 15 7.5 20.4 4.2" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round" pathLength="1"/></svg>';
  const STAGE_COL = ['', 'Learned', 'Practiced', 'Fluent'];

  function row(t, st) {
    const it = GP.item(t.id), s = it.s | 0, d = GP.due(it), open = S.sel.workbook === t.id;
    const isNext = st.next && st.next.id === t.id, isDue = d && d.due;
    const mode = GP.modeFor(t.id);
    const ticks = [1, 2, 3].map(k => {
      const on = s >= k, draw = GP.ui.justTicked === `${t.id}:${k}` && on;
      return `<button class="wb-tick${on ? ' on' : ''}${draw ? ' draw' : ''}" data-act="tick" data-id="${t.id}" data-k="${k}" data-fk="tk-${t.id}-${k}"
        aria-pressed="${on}" aria-label="${STAGE_COL[k]}: ${esc(GP.short(t.t))}" title="${STAGE_COL[k]}">${CHECK}</button>`;
    }).join('');
    const meta = [
      t.extra ? '<span class="chip">Suggested</span>' : '',
      isDue ? `<span class="wb-pen">review due${d.overdue > 0 ? ` · ${d.overdue}d late` : ''}</span>` : '',
      it.note ? `<span class="wb-note">${esc(it.note.length > 70 ? it.note.slice(0, 70) + '…' : it.note)}</span>` : '',
    ].join('');
    return `<li class="wb-row${isNext ? ' next' : ''}${isDue ? ' due' : ''}${open ? ' open' : ''}" data-anchor="${t.id}">
        <span class="wb-n">${t.n}</span>
        <div class="wb-main">
          <button class="wb-t" data-act="open" data-toggle="1" data-id="${t.id}" data-fk="o-${t.id}" aria-expanded="${open}"><span>${esc(t.t)}</span></button>
          ${meta ? `<div class="wb-meta">${meta}</div>` : ''}
        </div>
        <div class="wb-ticks" role="group" aria-label="Stage">${ticks}</div>
        <a class="wb-go" href="${esc(GP.lessonUrl(t.id, mode))}" target="_blank" rel="noopener" data-fk="go-${t.id}"
           title="${GP.MODES[mode].hint}">${GP.MODES[mode].label}${GP.ui.icon('ext')}</a>
      </li>${open ? `<li class="wb-card">${GP.ui.card(t.id)}<button class="btn sm ghost wb-close" data-act="close-sel">Close</button></li>` : ''}`;
  }

  GP.Views.workbook = {
    mount(el) {
      root = document.createElement('div');
      root.className = 'wb';
      el.appendChild(root);
      root.addEventListener('click', e => {
        const j = e.target.closest('[data-jump]');
        if (!j) return;
        const sec = root.querySelector(`#wb-${j.dataset.jump}`);
        if (sec) sec.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      });
    },
    unmount() { root = null; },
    render(st) {
      if (!root) return;
      const L = GP.lang(), filtering = GP.filtering();
      const tabs = st.byLevel.map(b => `<button class="wb-tab" data-jump="${b.id}"><b>${b.id}</b><span>${Math.round(b.score * 100)}%</span></button>`).join('');
      let shown = 0;
      const secs = L.levels.map((lv, i) => {
        const b = st.byLevel[i];
        const list = lv.topics.filter(t => GP.visible(t) && GP.matches(t));
        shown += list.length;
        if (!list.length && filtering) return '';
        const parts = [b.counts[3] && `${b.counts[3]} fluent`, b.counts[2] && `${b.counts[2]} practiced`, b.counts[1] && `${b.counts[1]} learned`].filter(Boolean);
        return `<section class="wb-sec" id="wb-${lv.id}">
          <header class="wb-head">
            <h2><span class="wb-lv">${lv.id}</span>${esc(lv.name)}</h2>
            <p class="wb-score">${parts.length ? parts.join(', ') : 'not started yet'} <span>/ ${b.total}</span></p>
          </header>
          <div class="wb-cols" aria-hidden="true"><span data-s="L">Learned</span><span data-s="P">Practiced</span><span data-s="F">Fluent</span></div>
          <ol class="wb-list">${list.map(t => row(t, st)).join('')}</ol>
        </section>`;
      }).join('');
      root.innerHTML = `<nav class="wb-tabs in" aria-label="Levels">${tabs}</nav>
        <div class="wb-page in">${secs}${shown ? '' : '<p class="wb-none">No topics match. <button class="btn sm" data-act="clear-filter">Clear filters</button></p>'}</div>`;
    },
  };
}
