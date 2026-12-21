/* Design 2 — Transit map: the whole A0→C2 route as one metro line, a station per topic. */
{
  const GP = window.GP, S = GP.state, esc = GP.esc;
  let root, map, svg, tip, card, lines, ro, lastW = 0, layout = null;

  const lvIndex = () => Object.fromEntries(GP.lang().levels.map((l, i) => [l.id, i]));
  // Width of a label in the map's font, for fitting the level labels.
  const measure = document.createElement('canvas').getContext('2d');
  const textW = (text, font) => { measure.font = `${font}, system-ui, sans-serif`; return measure.measureText(text).width; };

  // Levels folded into a single dot by a click on their name (on the map or in the list), per language.
  // Remembered in this browser only: it is a way of looking, not progress.
  const folded = new Set((v => Array.isArray(v) ? v : [])(GP.lsGet('fold')));
  const isFolded = lv => folded.has(`${S.lang}:${lv}`);
  const toggleFold = lv => {
    const k = `${S.lang}:${lv}`;
    if (!folded.delete(k)) folded.add(k);
    GP.lsSet('fold', [...folded]);
    GP.emit();
  };
  const fluentIn = list => list.filter(t => (GP.item(t.id).s | 0) === 3).length;

  function draw() {
    if (!map) return;
    const W = map.clientWidth;
    if (!W) return;
    lastW = W;
    const li = lvIndex(), L = GP.lang();
    const st = GP.stats(), sel = S.sel.transit, filtering = GP.filtering();
    // The route's stops: a station per topic, or one dot for a whole folded level.
    const nodes = [];
    for (const t of GP.topics()) {
      const last = nodes[nodes.length - 1];
      if (!isFolded(t.lvl)) nodes.push({ t, lvl: t.lvl });
      else if (last && last.hub && last.lvl === t.lvl) last.topics.push(t);
      else nodes.push({ hub: true, lvl: t.lvl, topics: [t] });
    }
    const N = nodes.length;
    // On phones the map is drawn about twice as large: bigger stations and tap areas, thicker lines, larger labels,
    // tighter bends between rows so a row still holds about six stations.
    const narrow = W < 560;
    root.classList.toggle('big', narrow);
    const R = narrow ? 14 : 8, rowH = narrow ? 120 : 78, turn = narrow ? 30 : rowH / 2;
    const HR = R * (narrow ? 1.45 : 1.7);  // radius of a folded level's dot, which carries the level's name
    const padX = turn + (narrow ? 12 : 16), top = narrow ? 72 : 56;
    const usable = W - padX * 2, minSp = narrow ? 50 : 33;
    const per = Math.max(2, Math.min(N, Math.floor(usable / minSp) + 1));
    const sp = per > 1 ? usable / (per - 1) : 0;
    const rows = Math.ceil(N / per);
    const H = top + (rows - 1) * rowH + 60;
    const pos = nodes.map((_, i) => {
      const r = Math.floor(i / per), c = i % per;
      return { x: padX + (r % 2 ? per - 1 - c : c) * sp, y: top + r * rowH, r };
    });
    layout = { nodes, pos, R, HR };

    let segs = '', stations = '', labels = '';
    for (let i = 0; i < N - 1; i++) {
      const a = pos[i], b = pos[i + 1];
      const same = nodes[i].lvl === nodes[i + 1].lvl;
      // A bend between rows: out, down and back in with rounded corners (a half circle when turn is rowH/2).
      const o = a.r % 2 === 0 ? 1 : 0, dx = o ? turn : -turn;
      const d = a.r === b.r
        ? `M${a.x.toFixed(1)},${a.y}H${b.x.toFixed(1)}`
        : `M${a.x.toFixed(1)},${a.y}a${turn},${turn} 0 0 ${o} ${dx},${turn}V${b.y - turn}a${turn},${turn} 0 0 ${o} ${-dx},${turn}`;
      segs += `<path class="${same ? `seg L${li[nodes[i].lvl]}` : 'seg xfer'}" d="${d}"/>`;
    }
    const hit = Math.max(R + 5, Math.min(sp / 2, narrow ? 30 : 18));
    // Practiced fills half the ring, split on a slant (lower left), so it can't be mistaken for a full (fluent) station.
    const ri = R - (narrow ? 2.2 : 1.2);
    const core = s => s === 1 ? `<circle class="core" r="${(R * 0.36).toFixed(1)}"/>`
      : s === 2 ? `<path class="core" transform="rotate(45)" d="M${-ri},0A${ri},${ri} 0 0 0 ${ri},0Z"/>` : '';
    nodes.forEach((nd, i) => {
      const { x, y } = pos[i], k = li[nd.lvl], lv = L.levels[k];
      const first = i === 0 || nodes[i - 1].lvl !== nd.lvl;
      const at = `transform="translate(${x.toFixed(1)},${y})"`;
      if (nd.hub) {
        const n = nd.topics.length, dim = filtering && !nd.topics.some(GP.matches);
        stations += `<g class="hub L${k}${dim ? ' dim' : ''}" data-fold="${nd.lvl}" data-fk="hub-${nd.lvl}" data-i="${i}" tabindex="0" role="button" aria-expanded="false"
          aria-label="${esc(`${lv.id} ${lv.name}, folded: ${n} topics, ${fluentIn(nd.topics)} fluent. Show its stations`)}" ${at}>
          <circle class="hit" r="${Math.max(hit, HR + 6).toFixed(1)}"/><circle class="hubdot" r="${HR.toFixed(1)}"/><text class="hubn" y="${narrow ? 5.5 : 4}">${lv.id}</text></g>`;
      } else {
        const t = nd.t, it = GP.item(t.id), s = it.s | 0, du = GP.due(it);
        const cls = `st L${k} s${s}${filtering && !GP.matches(t) ? ' dim' : ''}${sel === t.id ? ' sel' : ''}${t.extra ? ' ex' : ''}`;
        stations += `<g class="${cls}" data-act="open" data-id="${t.id}" data-i="${i}" data-fk="st-${t.id}" tabindex="0" role="button"
          aria-label="${esc(`${t.lvl}, ${t.t}: ${GP.STAGES[s]}`)}" ${at}>
          <circle class="hit" r="${hit.toFixed(1)}"/>${first ? `<circle class="xch" r="${R + (narrow ? 6 : 5)}"/>` : ''}
          <circle class="ring" r="${R}"/>${core(s)}
          ${du && du.due ? `<circle class="duedot" cx="${(R * 0.9).toFixed(1)}" cy="${(-R * 0.9).toFixed(1)}" r="${narrow ? 7 : 3.8}"/>` : ''}</g>`;
      }
      if (!first || nd.hub) return;
      // The level's label: a click folds the level into one dot (which then carries the level's name).
      // No arrow here; the legend says how folding works, and the list headings below keep theirs.
      const act = `data-fold="${nd.lvl}" data-fk="lv-${nd.lvl}" tabindex="0" role="button" aria-expanded="true"
        aria-label="${esc(`${lv.id} ${lv.name}: fold into one dot`)}"`;
      const r = R;
      if (narrow) {
        // One pill holding the level and its name, kept on screen, with a notch pointing at the line.
        const by = y - r - 28, fixed = 28 + textW(lv.id, '800 17px Overpass') + 8;
        const name = lv.name, w = fixed + textW(name, '700 16px Overpass');
        const left = Math.min(Math.max(x, w / 2 + 4), W - w / 2 - 4) - w / 2;
        labels += `<g class="pill lvl L${k}" ${act}><rect class="lhit" x="${left.toFixed(1)}" y="${by - 22}" width="${w.toFixed(1)}" height="44"/>
          <rect x="${left.toFixed(1)}" y="${by - 17}" width="${w.toFixed(1)}" height="34" rx="17"/>
          <path d="M${(x - 7).toFixed(1)},${by + 16}L${x.toFixed(1)},${by + 24}L${(x + 7).toFixed(1)},${by + 16}Z"/>
          <text x="${(left + 14).toFixed(1)}" y="${by + 6}"><tspan class="bid">${lv.id}</tspan><tspan dx="8">${esc(name)}</tspan></text></g>`;
      } else {
        const by = y - r - 24, name = lv.name;
        const nameW = textW(name, '700 14px Overpass') + 4;
        const nx = x + 24 + nameW < W - 6 ? x + 24 : x - 24 - nameW;
        labels += `<g class="lvl L${k}" ${act}><rect class="lhit" x="${Math.min(x - 18, nx).toFixed(1)}" y="${by - 15}" width="${(nameW + 42).toFixed(1)}" height="30"/>
          <g class="badge" transform="translate(${x.toFixed(1)},${by})"><rect x="-18" y="-12" width="36" height="24" rx="12"/><text y="5">${lv.id}</text></g>
          <text class="lvname" x="${nx.toFixed(1)}" y="${by + 5}">${esc(name)}</text></g>`;
      }
    });
    let here = '';
    if (st.next) {
      const i = nodes.findIndex(nd => nd.hub ? nd.topics.some(t => t.id === st.next.id) : nd.t.id === st.next.id);
      if (i >= 0) {
        const { x, y } = pos[i], r = nodes[i].hub ? HR : R;
        const hw = narrow ? 60 : 50, hh = narrow ? 15 : 12;
        const lx = Math.min(Math.max(x, hw + 6), W - hw - 6);
        layout.here = { i, bottom: r + (narrow ? 24 : 21) + hh };   // the tooltip goes under this tag
        here = `<g class="here" transform="translate(${x.toFixed(1)},${y})"><circle class="pulse" r="${(r + 3).toFixed(1)}"/></g>
          <g class="herelab" transform="translate(${lx.toFixed(1)},${(y + r + (narrow ? 24 : 21)).toFixed(1)})"><rect x="${-hw}" y="${-hh}" width="${hw * 2}" height="${hh * 2}" rx="${narrow ? 8 : 6}"/><text y="${narrow ? 6 : 5}">You are here</text></g>`;
      }
    }
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.style.height = H + 'px';
    svg.innerHTML = `<g class="segs">${segs}</g>${here}<g class="sts">${stations}</g><g class="labels">${labels}</g>`;
    tip.hidden = true;
  }

  // Shown under the station: the level labels sit above, and must stay readable and clickable. For the same reason
  // it goes away as soon as the pointer is off the station, so it can't linger over a label in the next row.
  function showTip(g) {
    if (!layout || !g) { if (tip) tip.hidden = true; return; }
    const i = +g.dataset.i, nd = layout.nodes[i], p = layout.pos[i];
    if (!nd || !p) return;
    if (nd.hub) {
      const lv = GP.lang().levels[lvIndex()[nd.lvl]];
      tip.innerHTML = `<b>${lv.id} ${esc(lv.name)}</b><span>${nd.topics.length} stations, ${fluentIn(nd.topics)} fluent · click to show</span>`;
    } else {
      const t = nd.t;
      tip.innerHTML = `<b>${esc(GP.short(t.t))}</b><span>${t.lvl} · ${GP.STAGES[GP.item(t.id).s | 0]}</span>`;
    }
    tip.hidden = false;
    const w = tip.offsetWidth, W = map.clientWidth;
    tip.style.left = Math.min(Math.max(p.x - w / 2, 4), W - w - 4) + 'px';
    const below = layout.here && layout.here.i === i ? layout.here.bottom + 6 : (nd.hub ? layout.HR : layout.R) + 12;
    tip.style.top = (p.y + below) + 'px';
  }

  function renderCard(st) {
    const sel = S.sel.transit && GP.topic(S.sel.transit) ? S.sel.transit : null;
    const id = sel || (st.next && st.next.id);
    card.classList.toggle('sheet', !!sel);
    card.dataset.anchor = id || '';
    root.querySelector('.tr-scrim').hidden = !sel;
    if (!id) { card.innerHTML = `<p class="tr-k">All stations reached</p><p class="muted">Every topic is fluent. Keep the reviews going.</p>`; return; }
    const t = GP.topic(id);
    card.innerHTML = `<div class="tr-cardhead"><span class="tr-k">${sel ? 'Station' : 'Next stop'}</span>
        <span class="tr-badge L${lvIndex()[t.lvl]}">${t.lvl}</span>
        ${sel ? `<button class="tr-x" data-act="close-sel" aria-label="Close station">${GP.ui.icon('x')}</button>` : ''}</div>${GP.ui.card(id)}`;
  }

  function renderLines(st) {
    const L = GP.lang(), sel = S.sel.transit, filtering = GP.filtering();
    // The whole list can be collapsed to its heading. Saved with the learner's settings, so it is theirs on every device.
    const shown = L.levels.map(lv => lv.topics.filter(GP.visible).length).filter(Boolean), hide = S.settings.hideLines;
    const title = `<h2 class="tr-h"><button type="button" class="tr-fold tr-all" data-lines data-fk="all-lines" aria-expanded="${!hide}" title="${hide ? 'Show the list' : 'Hide the list'}">
        <span class="tr-lname">All lines</span><small>${shown.length} lines, ${shown.reduce((a, n) => a + n, 0)} stations</small>${GP.ui.icon('chev', 'ic tr-chev')}</button></h2>`;
    if (hide) { lines.innerHTML = title; return; }
    lines.innerHTML = `${title}<div class="tr-grid">${L.levels.map((lv, i) => {
      const b = st.byLevel[i], fold = isFolded(lv.id);
      const list = lv.topics.filter(GP.visible);
      if (!list.length) return '';    // nothing on show (C2 while bonus topics are hidden)
      // The heading folds the line into one dot, or shows its stations again; so does the folded dot.
      const head = `<h3><button type="button" class="tr-fold" data-fold="${lv.id}" data-fk="lf-${lv.id}" aria-expanded="${!fold}"
          title="${fold ? 'Show its stations' : 'Fold into one dot'}"><span class="tr-badge L${i}">${lv.id}</span><span class="tr-lname">${esc(lv.name)}</span>
          <small>${b.counts[3]}/${b.total} fluent</small>${GP.ui.icon('chev', 'ic tr-chev')}</button></h3>`;
      const body = fold
        ? `<button type="button" class="tr-hubrow" data-fold="${lv.id}" data-fk="lh-${lv.id}" aria-expanded="false"><i class="tr-hubdot">${lv.id}</i><span>${list.length} stations folded · show them</span></button>`
        : `<ol>${list.map(t => {
          const it = GP.item(t.id), s = it.s | 0, du = GP.due(it);
          return `<li class="s${s}${filtering && !GP.matches(t) ? ' dim' : ''}${sel === t.id ? ' sel' : ''}${t.extra ? ' ex' : ''}">
            <button data-act="open" data-id="${t.id}" data-fk="ls-${t.id}"><i class="dot"></i><span>${esc(GP.short(t.t))}${t.extra ? ' <em>bonus</em>' : ''}</span>${du && du.due ? '<b class="tr-due">review</b>' : ''}</button></li>`;
        }).join('')}</ol>`;
      return `<section class="tr-line L${i}${fold ? ' folded' : ''}">${head}${body}</section>`;
    }).join('')}</div>`;
  }

  GP.Views.transit = {
    mount(el) {
      root = document.createElement('div');
      root.className = 'tr';
      root.innerHTML = `<div class="tr-wrap in">
          <div class="tr-mapcol">
            <div class="tr-legend" aria-hidden="true">
              <span><svg viewBox="-10 -10 20 20"><circle class="ring" r="7"/></svg>Not started</span>
              <span><svg viewBox="-10 -10 20 20"><circle class="ring" r="7"/><circle class="core" r="2.6"/></svg>Learned</span>
              <span><svg viewBox="-10 -10 20 20"><circle class="ring" r="7"/><path class="core" transform="rotate(45)" d="M-5.6,0A5.6,5.6 0 0 0 5.6,0Z"/></svg>Practiced</span>
              <span class="lg3"><svg viewBox="-10 -10 20 20"><circle class="ring" r="7"/></svg>Fluent</span>
              <span><svg viewBox="-10 -10 20 20"><circle class="ring" r="7"/><circle class="duedot" cx="6" cy="-6" r="3.6"/></svg>Review due</span>
              <span><svg viewBox="-10 -10 20 20"><circle class="ring dash" r="7"/></svg>Bonus topic</span>
              <span><svg viewBox="-12 -12 24 24"><circle class="xch" r="11"/><circle class="ring" r="7"/></svg>Change for next level</span>
              <span><svg viewBox="-12 -12 24 24"><circle class="hubdot" r="11"/><text class="hubn" y="4">A1</text></svg>Folded level: tap a level’s name to fold, the dot to open</span>
            </div>
            <div class="tr-map"><svg role="group" aria-label="Route map from ${GP.range()}"></svg><div class="tr-tip" hidden></div></div>
          </div>
          <aside class="tr-card" aria-live="polite"></aside>
          <div class="tr-scrim" data-act="close-sel" hidden></div>
          <div class="tr-lines"></div>
        </div>`;
      el.appendChild(root);
      map = root.querySelector('.tr-map');
      svg = map.querySelector('svg');
      tip = map.querySelector('.tr-tip');
      card = root.querySelector('.tr-card');
      lines = root.querySelector('.tr-lines');
      ro = new ResizeObserver(() => { if (map.clientWidth !== lastW) draw(); });
      ro.observe(map);
      // Labels are sized with the map's web font: draw again once it has loaded.
      if (document.fonts) document.fonts.ready.then(() => { if (map) draw(); });
      svg.addEventListener('pointerover', e => showTip(e.target.closest('.st, .hub')));
      svg.addEventListener('pointerleave', () => { tip.hidden = true; });
      // On the map's box, not the svg: Chrome makes an svg with focus listeners focusable, so a click framed the map.
      map.addEventListener('focusin', e => showTip(e.target.closest('.st, .hub')));
      map.addEventListener('focusout', () => { tip.hidden = true; });
      root.addEventListener('click', e => {
        const f = e.target.closest('[data-fold]');
        if (f) toggleFold(f.dataset.fold);
        else if (e.target.closest('[data-lines]')) GP.setSetting('hideLines', !S.settings.hideLines);
      });
      svg.addEventListener('keydown', e => {
        const g = e.target.closest('.st, [data-fold]');
        if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); g.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
      });
    },
    unmount() { if (ro) ro.disconnect(); root = map = svg = tip = card = lines = ro = layout = null; lastW = 0; },
    render(st) {
      if (!root) return;
      draw();
      renderCard(st);
      renderLines(st);
    },
  };
}
