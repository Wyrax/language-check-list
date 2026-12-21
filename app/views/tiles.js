/* Design 3 — Tile grid: a periodic table of grammar, one element tile per topic. */
{
  const GP = window.GP, S = GP.state, esc = GP.esc;
  let root, keyEl, table, drawer, scrim;
  const LETTER = ['', 'L', 'P', 'F'];

  function tile(t, filtering) {
    const it = GP.item(t.id), s = it.s | 0, du = GP.due(it);
    const cls = `tile s${s}${t.extra ? ' ex' : ''}${du && du.due ? ' due' : ''}${filtering && !GP.matches(t) ? ' dim' : ''}${S.sel.tiles === t.id ? ' sel' : ''}`;
    const label = `${t.n}. ${t.t}. ${GP.STAGES[s]}${du && du.due ? ', review due' : ''}${t.extra ? ', bonus topic' : ''}`;
    return `<button class="${cls}" data-act="open" data-id="${t.id}" data-fk="t-${t.id}" data-anchor="${t.id}" aria-label="${esc(label)}">
      <span class="t-n">${t.n}</span><span class="t-st">${LETTER[s]}</span>
      <span class="t-sym">${esc(t.sym)}</span><span class="t-name">${esc(GP.short(t.t))}</span></button>`;
  }

  function renderDrawer() {
    const id = S.sel.tiles && GP.topic(S.sel.tiles) ? S.sel.tiles : null;
    drawer.classList.toggle('open', !!id);
    drawer.setAttribute('aria-hidden', id ? 'false' : 'true');
    scrim.hidden = !id;
    if (!id) { drawer.innerHTML = ''; return; }
    const t = GP.topic(id), s = GP.item(id).s | 0;
    drawer.innerHTML = `<div class="pt-dhead">
        <div class="pt-el s${s}${t.extra ? ' ex' : ''}"><span class="t-n">${t.n}</span><span class="t-sym">${esc(t.sym)}</span><span class="t-lv">${t.lvl}</span></div>
        <div><p class="pt-dk">Element ${t.n} · ${GP.STAGES[s]}</p></div>
        <button class="pt-x" data-act="close-sel" aria-label="Close">${GP.ui.icon('x')}</button>
      </div>${GP.ui.card(id)}`;
  }

  GP.Views.tiles = {
    mount(el) {
      root = document.createElement('div');
      root.className = 'pt';
      root.innerHTML = `<div class="pt-key in"></div><div class="pt-table in"></div>
        <div class="pt-scrim" data-act="close-sel" hidden></div>
        <aside class="pt-drawer" aria-label="Topic details" aria-hidden="true"></aside>`;
      el.appendChild(root);
      keyEl = root.querySelector('.pt-key');
      table = root.querySelector('.pt-table');
      drawer = root.querySelector('.pt-drawer');
      scrim = root.querySelector('.pt-scrim');
      keyEl.innerHTML = `<div class="pt-sample" aria-hidden="true">
          <div class="tile s1 demo"><span class="t-n">14</span><span class="t-st">L</span><span class="t-sym">Ps</span><span class="t-name">Present Simple</span></div>
          <ul class="pt-call"><li><b>14</b> element number</li><li><b>L / P / F</b> stage reached</li><li><b>Ps</b> topic symbol</li><li><b>Name</b> short topic name</li></ul>
        </div>
        <div class="pt-ramp" aria-hidden="true">
          ${GP.STAGES.map((n, k) => `<span><i class="sw s${k}"></i>${n}</span>`).join('')}
          <span><i class="sw ex"></i>Bonus topic</span>
          <span><i class="sw duek"></i>Review due</span>
        </div>`;
    },
    unmount() { root = keyEl = table = drawer = scrim = null; },
    render(st) {
      if (!root) return;
      const L = GP.lang(), filtering = GP.filtering();
      table.innerHTML = L.levels.map((lv, i) => {
        const b = st.byLevel[i];
        if (!b.total) return '';      // nothing on show (C2 while bonus topics are hidden)
        const pct = Math.round(b.score * 100);
        return `<section class="pt-row">
          <header class="pt-lv"><b>${lv.id}</b><span>${esc(lv.name)}</span>
            <em>${pct}%</em><i class="pt-meter"><i style="width:${pct}%"></i></i></header>
          <div class="pt-grid">${lv.topics.filter(GP.visible).map(t => tile(t, filtering)).join('')}</div>
        </section>`;
      }).join('');
      renderDrawer();
    },
  };
}
