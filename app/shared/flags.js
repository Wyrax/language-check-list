/* Inline SVG flags (Windows does not render flag emoji). Simplified for icon sizes.
   Each call gets unique clip-path ids so several copies can live on one page. */
GP.flag = (code, cls = 'flag') => {
  const id = 'fg' + (GP._fid = (GP._fid || 0) + 1);
  const wrap = (vb, body, label) =>
    `<svg class="${cls}" viewBox="${vb}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${label}">${body}</svg>`;

  if (code === 'en') {
    // Union Jack (UK flag is used for English)
    return wrap('0 0 60 30',
      `<clipPath id="${id}a"><rect width="60" height="30"/></clipPath>` +
      `<clipPath id="${id}b"><path d="M30,15h30v15zv15h-30zh-30v-15zv-15h30z"/></clipPath>` +
      `<g clip-path="url(#${id}a)"><rect width="60" height="30" fill="#012169"/>` +
      `<path d="M0,0 60,30M60,0 0,30" stroke="#fff" stroke-width="6"/>` +
      `<path d="M0,0 60,30M60,0 0,30" clip-path="url(#${id}b)" stroke="#C8102E" stroke-width="4"/>` +
      `<path d="M30,0v30M0,15h60" stroke="#fff" stroke-width="10"/>` +
      `<path d="M30,0v30M0,15h60" stroke="#C8102E" stroke-width="6"/></g>`,
      'United Kingdom flag');
  }

  if (code === 'hr') {
    // Red–white–blue tricolour with the chequered shield
    let sq = '';
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++)
      if ((r + c) % 2 === 0) sq += `<rect x="${41 + c * 3.6}" y="${12 + r * 3.6}" width="3.6" height="3.6"/>`;
    const shield = 'M41,12h18v13a9,10 0 0 1-18,0z';
    return wrap('0 0 100 50',
      `<rect width="100" height="50" fill="#171796"/><rect width="100" height="33.34" fill="#fff"/>` +
      `<rect width="100" height="16.67" fill="#FF0000"/>` +
      `<clipPath id="${id}s"><path d="${shield}"/></clipPath>` +
      `<g clip-path="url(#${id}s)"><rect x="40" y="11" width="20" height="26" fill="#fff"/><g fill="#FF0000">${sq}</g></g>` +
      `<path d="${shield}" fill="none" stroke="#FF0000" stroke-width="1"/>`,
      'Croatia flag');
  }

  if (code === 'sq') {
    // Red field, simplified black double-headed eagle (right half mirrored)
    const half = 'M49,18L52,15L54,11L57,9L60,8.5L64,10L62,11.5L60,11.5L58,13L56,16L54,20L58,19L64,16L70,13L77,11L81,11' +
      'L78,15L82,16L77,20L81,22L75,25L79,28L72,30L75,34L67,35L69,39L61,38L58,40L60,45L64,47L60,48L57,47' +
      'L56,51L59,57L55,56L53,61L49,58Z';
    return wrap('0 0 100 70',
      `<rect width="100" height="70" fill="#E41E20"/>` +
      `<g fill="#000"><path d="${half}"/><path d="${half}" transform="translate(100 0) scale(-1 1)"/></g>`,
      'Albania flag');
  }
  return '';
};
