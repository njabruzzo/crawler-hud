/* Crawler HUD — premade crawler portraits.
 * Offered in the picker (hud-v39, more in hud-v53): the group's photo portraits, 149 people (portraits/pp001–pp150.webp;
 * pp053 is kept but not offered) and 100 animals (portraits/pa001–pa100.webp: 50 dog breeds, 20 cat
 * breeds, 30 North American wild animals), stored on a sheet as "av:pp007" / "av:pa042".
 * Kept only so crawlers who already chose one still show it (not offered): the painted portraits
 * (p01–p36 people, b01–b48 animals) and the older comic-style SVGs (h01–h16, a01–a08).
 */
(function (root) {
  'use strict';
  const INK = '#231F20';
  const SW = 3.2; // outline weight
  const SKIN = ['#F9D9BE', '#EFBF94', '#D69C6B', '#AD7148', '#7E4C2C', '#54331F'];
  const BG = { cyan: '#0098D8', orange: '#F8A01E', yellow: '#FFC20D', red: '#EF3135', green: '#5AAB47', navy: '#204088', grey: '#BDBDBD' };

  const o = (extra = '') => `stroke="${INK}" stroke-width="${SW}" stroke-linejoin="round" stroke-linecap="round" ${extra}`;

  // ---------- backdrop: ink-splat badge ----------
  function backdrop(color, seed) {
    const dots = [[18, 22, 3.5], [102, 30, 2.5], [96, 14, 1.8], [14, 92, 2.2], [108, 84, 3], [24, 106, 1.6]];
    const rot = (seed * 37) % 360;
    return `<g transform="rotate(${rot} 60 60)"><path d="M60 8 C76 6 84 16 96 18 C110 22 112 38 108 50 C116 62 114 78 104 88 C98 104 82 108 68 110 C54 116 40 110 30 102 C14 96 6 80 10 66 C4 54 8 38 18 30 C26 14 44 10 60 8 Z" fill="${color}"/></g>`
      + dots.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`).join('');
  }

  // ---------- humans ----------
  const BODY = {
    tee: (c) => `<path d="M14 122 C16 98 34 90 60 90 C86 90 104 98 106 122 Z" fill="${c}" ${o()}/><path d="M49 91 Q60 100 71 91" fill="none" ${o()}/>`,
    hoodie: (c) => `<path d="M12 122 C14 96 32 88 60 88 C88 88 106 96 108 122 Z" fill="${c}" ${o()}/><path d="M44 90 Q60 104 76 90" fill="none" ${o()}/><path d="M54 98 L53 112 M66 98 L67 112" ${o('fill="none"')}/>`,
    tie: (c) => `<path d="M14 122 C16 98 34 90 60 90 C86 90 104 98 106 122 Z" fill="#FFFFFF" ${o()}/><path d="M60 92 L54 98 L58 102 L54 122 L66 122 L62 102 L66 98 Z" fill="${c}" ${o()}/><path d="M48 90 L56 100 L60 92 L64 100 L72 90" fill="#FFFFFF" ${o()}/>`,
    jacket: (c) => `<path d="M14 122 C16 98 34 90 60 90 C86 90 104 98 106 122 Z" fill="${c}" ${o()}/><path d="M50 91 L60 122 L70 91" fill="#E6E6E6" ${o()}/><path d="M48 91 L56 108 M72 91 L64 108" ${o('fill="none"')}/>`,
    tank: (c, skin) => `<path d="M14 122 C16 98 34 90 60 90 C86 90 104 98 106 122 Z" fill="${skin}" ${o()}/><path d="M38 122 L40 96 Q60 108 80 96 L82 122 Z" fill="${c}" ${o()}/>`,
    scrubs: (c) => `<path d="M14 122 C16 98 34 90 60 90 C86 90 104 98 106 122 Z" fill="${c}" ${o()}/><path d="M48 91 L60 108 L72 91" fill="none" ${o()}/><rect x="74" y="106" width="12" height="9" fill="none" ${o()}/>`,
  };

  // hair behind the head (long styles), hair on top of head
  const HAIR = {
    none: { back: () => '', top: () => '' },
    crop: { back: () => '', top: (c) => `<path d="M35 52 C33 30 46 22 60 22 C76 22 88 31 85 52 C82 42 74 36 62 37 C50 35 41 41 35 52 Z" fill="${c}" ${o()}/>` },
    spiky: { back: () => '', top: (c) => `<path d="M34 54 L32 36 L40 40 L42 24 L50 32 L56 18 L62 30 L70 18 L74 32 L82 24 L82 40 L88 36 L86 54 C80 42 70 38 60 39 C50 38 40 42 34 54 Z" fill="${c}" ${o()}/>` },
    long: {
      back: (c) => `<path d="M32 50 C28 26 46 18 60 18 C76 18 94 26 88 52 C92 70 92 86 86 96 L34 96 C28 84 28 68 32 50 Z" fill="${c}" ${o()}/>`,
      top: (c) => `<path d="M35 52 C34 32 46 24 60 24 C74 24 86 32 85 52 C78 40 68 34 60 34 C54 40 44 46 35 52 Z" fill="${c}" ${o()}/>`,
    },
    bob: {
      back: (c) => `<path d="M32 52 C28 28 46 20 60 20 C76 20 92 28 88 52 L90 78 L30 78 Z" fill="${c}" ${o()}/>`,
      top: (c) => `<path d="M34 54 C33 32 46 24 60 24 C74 24 87 32 86 54 C80 44 72 38 64 38 L60 46 L56 38 C48 38 40 44 34 54 Z" fill="${c}" ${o()}/>`,
    },
    bun: { back: () => '', top: (c) => `<circle cx="60" cy="17" r="10" fill="${c}" ${o()}/><path d="M35 52 C33 30 46 24 60 24 C76 24 88 31 85 52 C80 40 72 34 60 34 C48 34 40 40 35 52 Z" fill="${c}" ${o()}/>` },
    mohawk: { back: () => '', top: (c) => `<path d="M52 36 C50 22 54 10 60 6 C66 10 70 22 68 36 C64 32 56 32 52 36 Z" fill="${c}" ${o()}/>` },
    afro: { back: (c) => `<path d="M30 58 C18 52 18 34 28 28 C26 14 42 6 52 12 C58 2 74 4 78 12 C90 8 102 20 96 32 C106 40 102 58 90 60 Z" fill="${c}" ${o()}/>`, top: () => '' },
    ponytail: {
      back: (c) => `<path d="M80 34 C96 34 102 52 96 70 C94 78 88 82 84 80 C90 66 88 50 80 44 Z" fill="${c}" ${o()}/>`,
      top: (c) => `<path d="M35 52 C33 30 46 22 60 22 C76 22 88 31 85 52 C80 40 70 34 58 36 C48 36 40 42 35 52 Z" fill="${c}" ${o()}/>`,
    },
    buzz: { back: () => '', top: (c) => `<path d="M36 46 C36 30 48 25 60 25 C72 25 84 30 84 46 C76 38 68 35 60 35 C52 35 44 38 36 46 Z" fill="${c}" opacity="0.85" ${o('stroke-width="2"')}/>` },
    curly: { back: () => '', top: (c) => `<path d="M34 52 C26 46 30 36 36 36 C34 26 44 20 50 24 C54 16 66 16 70 24 C78 20 88 28 84 36 C92 38 92 48 86 52 C80 42 70 36 60 37 C50 36 40 42 34 52 Z" fill="${c}" ${o()}/>` },
  };

  const EYES = {
    dot: () => `<circle cx="50" cy="56" r="3" fill="${INK}"/><circle cx="70" cy="56" r="3" fill="${INK}"/>`,
    wide: () => `<ellipse cx="50" cy="56" rx="5" ry="6" fill="#fff" ${o('stroke-width="2.4"')}/><ellipse cx="70" cy="56" rx="5" ry="6" fill="#fff" ${o('stroke-width="2.4"')}/><circle cx="51" cy="57" r="2.4" fill="${INK}"/><circle cx="71" cy="57" r="2.4" fill="${INK}"/>`,
    tired: () => `<circle cx="50" cy="57" r="2.8" fill="${INK}"/><circle cx="70" cy="57" r="2.8" fill="${INK}"/><path d="M45 55 L55 55 M65 55 L75 55" ${o('stroke-width="2.4"')}/><path d="M46 62 Q50 64 54 62 M66 62 Q70 64 74 62" fill="none" ${o('stroke-width="1.6" opacity=".6"')}/>`,
  };
  const BROWS = {
    flat: `<path d="M44 48 L55 47 M65 47 L76 48" ${o('stroke-width="3"')}/>`,
    angry: `<path d="M44 45 L55 50 M65 50 L76 45" ${o('stroke-width="3.4"')}/>`,
    worried: `<path d="M44 49 L55 45 M65 45 L76 49" ${o('stroke-width="3"')}/>`,
    raised: `<path d="M44 46 Q49 42 55 45 M65 48 L76 47" fill="none" ${o('stroke-width="3"')}/>`,
  };
  const MOUTH = {
    grin: `<path d="M48 70 Q60 80 72 70 Z" fill="#fff" ${o('stroke-width="2.6"')}/><path d="M54 71 L54 75 M60 71 L60 77 M66 71 L66 75" ${o('stroke-width="1.6"')}/>`,
    smirk: `<path d="M50 73 Q60 76 70 69" fill="none" ${o()}/>`,
    flat: `<path d="M51 72 L69 72" ${o()}/>`,
    yell: `<path d="M50 68 Q60 66 70 68 Q70 82 60 82 Q50 82 50 68 Z" fill="#8E1B1F" ${o('stroke-width="2.6"')}/><path d="M52 69 L68 69" stroke="#fff" stroke-width="3"/>`,
    grimace: `<rect x="48" y="68" width="24" height="9" rx="3" fill="#fff" ${o('stroke-width="2.6"')}/><path d="M48 72.5 L72 72.5 M54 68 L54 77 M60 68 L60 77 M66 68 L66 77" ${o('stroke-width="1.4"')}/>`,
  };
  const FACIAL = {
    none: () => '',
    beard: (c) => `<path d="M36 60 C36 78 46 90 60 90 C74 90 84 78 84 60 C80 70 74 76 68 76 L52 76 C46 76 40 70 36 60 Z" fill="${c}" ${o()}/>`,
    stache: (c) => `<path d="M48 67 Q54 62 60 66 Q66 62 72 67 Q66 70 60 68 Q54 70 48 67 Z" fill="${c}" ${o('stroke-width="2"')}/>`,
    stubble: () => [[46, 74], [50, 78], [56, 80], [64, 80], [70, 78], [74, 74], [42, 68], [78, 68], [60, 83]]
      .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.1" fill="${INK}" opacity=".55"/>`).join(''),
    goatee: (c) => `<path d="M54 78 Q60 90 66 78 Z" fill="${c}" ${o('stroke-width="2.2"')}/>`,
  };
  const EXTRA = {
    glasses: `<rect x="41" y="49" width="17" height="13" rx="4" fill="#fff" fill-opacity=".25" ${o('stroke-width="2.6"')}/><rect x="62" y="49" width="17" height="13" rx="4" fill="#fff" fill-opacity=".25" ${o('stroke-width="2.6"')}/><path d="M58 55 L62 55" ${o('stroke-width="2.6"')}/>`,
    shades: `<path d="M40 50 L80 50 L78 60 Q72 64 64 60 L60 56 L56 60 Q48 64 42 60 Z" fill="${INK}"/>`,
    patch: `<path d="M34 46 L86 56" ${o('stroke-width="2.4"')}/><ellipse cx="70" cy="56" rx="7" ry="6" fill="${INK}"/>`,
    headband: `<path d="M34 44 Q60 36 86 44 L86 50 Q60 42 34 50 Z" fill="#EF3135" ${o('stroke-width="2.6"')}/><path d="M86 46 L96 40 M86 48 L95 54" ${o('stroke-width="3" stroke="#EF3135"')}/>`,
    bandage: `<g transform="rotate(-25 70 40)"><rect x="61" y="36.5" width="18" height="7" rx="3" fill="#F2D3A8" ${o('stroke-width="2"')}/></g><g transform="rotate(25 70 40)"><rect x="61" y="36.5" width="18" height="7" rx="3" fill="#F2D3A8" ${o('stroke-width="2"')}/></g>`,
    scar: `<path d="M45 46 L55 66" ${o('stroke="#C82028" stroke-width="2.6"')}/><path d="M46 54 L53 51 M49 61 L56 58" ${o('stroke="#C82028" stroke-width="1.8"')}/>`,
    earring: `<circle cx="36" cy="66" r="3.5" fill="none" ${o('stroke="#FFC20D" stroke-width="2.4"')}/>`,
    sweat: `<path d="M86 40 Q90 48 86 52 Q82 48 86 40 Z" fill="#7FD3F5" ${o('stroke-width="1.8"')}/>`,
  };
  const HATS = {
    beanie: (c) => `<path d="M33 48 C32 26 46 16 60 16 C74 16 88 26 87 48 Z" fill="${c}" ${o()}/><rect x="31" y="42" width="58" height="10" rx="4" fill="${c}" ${o()}/><circle cx="60" cy="13" r="5" fill="${c}" ${o()}/>`,
    cap: (c) => `<path d="M34 46 C34 26 48 18 60 18 C74 18 86 26 86 46 Z" fill="${c}" ${o()}/><path d="M34 46 L100 46 Q96 52 86 52 L34 50 Z" fill="${c}" ${o()}/>`,
    bandana: (c) => `<path d="M34 48 C32 28 46 20 60 20 C74 20 88 28 86 48 Q60 40 34 48 Z" fill="${c}" ${o()}/><circle cx="48" cy="32" r="1.6" fill="#fff"/><circle cx="62" cy="28" r="1.6" fill="#fff"/><circle cx="74" cy="34" r="1.6" fill="#fff"/><path d="M34 46 L24 54 L30 58 Z" fill="${c}" ${o('stroke-width="2.4"')}/>`,
  };

  function human(p) {
    const skin = SKIN[p.skin];
    const hair = HAIR[p.hair] || HAIR.none;
    const body = BODY[p.body] || BODY.tee;
    return [
      backdrop(BG[p.bg], p.seed || 1),
      hair.back(p.hc),
      body(p.bc, skin),
      `<path d="M51 74 L51 92 Q60 96 69 92 L69 74 Z" fill="${skin}" ${o()}/>`,
      `<ellipse cx="35" cy="58" rx="5" ry="7" fill="${skin}" ${o()}/><ellipse cx="85" cy="58" rx="5" ry="7" fill="${skin}" ${o()}/>`,
      `<path d="M36 52 C36 30 46 24 60 24 C74 24 84 30 84 52 C84 72 74 86 60 86 C46 86 36 72 36 52 Z" fill="${skin}" ${o()}/>`,
      hair.top(p.hc),
      p.hat ? HATS[p.hat](p.hatc || '#204088') : '',
      (FACIAL[p.facial] || FACIAL.none)(p.hc),
      EYES[p.eyes || 'dot'](),
      BROWS[p.brows || 'flat'],
      `<path d="M60 58 Q56 65 61 66" fill="none" ${o('stroke-width="2.4"')}/>`,
      MOUTH[p.mouth || 'flat'],
      (p.extra || []).map((e) => EXTRA[e]).join(''),
    ].join('');
  }

  // ---------- animals ----------
  const whiskers = (y = 70) => `<path d="M40 ${y} L22 ${y - 4} M40 ${y + 4} L22 ${y + 6} M80 ${y} L98 ${y - 4} M80 ${y + 4} L98 ${y + 6}" ${o('stroke-width="1.8" fill="none"')}/>`;
  const furBody = (c) => `<path d="M16 122 C18 100 36 92 60 92 C84 92 102 100 104 122 Z" fill="${c}" ${o()}/>`;
  const ANIMALS = {
    cat: (p) => furBody(p.fur)
      + `<path d="M34 46 L30 16 L54 34 Z" fill="${p.fur}" ${o()}/><path d="M86 46 L90 16 L66 34 Z" fill="${p.fur}" ${o()}/>`
      + `<path d="M36 40 L34 24 L46 34 Z M84 40 L86 24 L74 34 Z" fill="#F7A6B8"/>`
      + `<path d="M32 60 C32 38 46 30 60 30 C74 30 88 38 88 60 C88 80 76 92 60 92 C44 92 32 80 32 60 Z" fill="${p.fur}" ${o()}/>`
      + (p.stripes ? `<path d="M54 32 L56 42 M60 31 L60 43 M66 32 L64 42" ${o('stroke-width="2.6" stroke="' + p.stripes + '"')}/>` : '')
      + (p.muzzle ? `<ellipse cx="60" cy="74" rx="15" ry="11" fill="${p.muzzle}"/>` : '')
      + `<ellipse cx="49" cy="58" rx="6" ry="7" fill="${p.eye || '#FFC20D'}" ${o('stroke-width="2.4"')}/><ellipse cx="71" cy="58" rx="6" ry="7" fill="${p.eye || '#FFC20D'}" ${o('stroke-width="2.4"')}/>`
      + `<ellipse cx="49" cy="58" rx="1.8" ry="5.5" fill="${INK}"/><ellipse cx="71" cy="58" rx="1.8" ry="5.5" fill="${INK}"/>`
      + `<path d="M56 68 L64 68 L60 72 Z" fill="#E86A86" ${o('stroke-width="2"')}/><path d="M60 72 Q56 78 51 75 M60 72 Q64 78 69 75" fill="none" ${o('stroke-width="2.4"')}/>`
      + whiskers(70),
    dog: (p) => furBody(p.fur)
      + `<path d="M34 34 C20 36 16 64 26 76 C32 80 38 72 38 60 Z" fill="${p.ear}" ${o()}/><path d="M86 34 C100 36 104 64 94 76 C88 80 82 72 82 60 Z" fill="${p.ear}" ${o()}/>`
      + `<path d="M36 56 C36 34 46 28 60 28 C74 28 84 34 84 56 C84 78 74 90 60 90 C46 90 36 78 36 56 Z" fill="${p.fur}" ${o()}/>`
      + `<ellipse cx="60" cy="74" rx="16" ry="13" fill="${p.muzzle}" ${o('stroke-width="2.6"')}/>`
      + `<circle cx="50" cy="54" r="3.6" fill="${INK}"/><circle cx="70" cy="54" r="3.6" fill="${INK}"/><circle cx="51" cy="53" r="1.2" fill="#fff"/><circle cx="71" cy="53" r="1.2" fill="#fff"/>`
      + `<ellipse cx="60" cy="68" rx="6" ry="4.5" fill="${INK}"/><path d="M60 72 L60 78 M52 78 Q60 84 68 78" fill="none" ${o('stroke-width="2.4"')}/>`
      + (p.tongue ? `<path d="M56 80 Q56 90 61 90 Q66 90 65 80 Z" fill="#EF5E7A" ${o('stroke-width="2"')}/>` : ''),
    raccoon: (p) => furBody('#8C8C8C')
      + `<circle cx="38" cy="34" r="9" fill="#8C8C8C" ${o()}/><circle cx="82" cy="34" r="9" fill="#8C8C8C" ${o()}/><circle cx="38" cy="34" r="4" fill="#3A3A3A"/><circle cx="82" cy="34" r="4" fill="#3A3A3A"/>`
      + `<path d="M32 58 C32 38 46 30 60 30 C74 30 88 38 88 58 C88 74 76 90 60 90 C44 90 32 74 32 58 Z" fill="#A3A3A3" ${o()}/>`
      + `<path d="M34 56 C40 46 52 48 60 54 C68 48 80 46 86 56 C82 64 70 66 60 60 C50 66 38 64 34 56 Z" fill="${INK}"/>`
      + `<path d="M44 70 C48 62 72 62 76 70 C76 84 66 88 60 88 C54 88 44 84 44 70 Z" fill="#F2F2F2" ${o('stroke-width="2.4"')}/>`
      + `<circle cx="49" cy="56" r="3" fill="#fff"/><circle cx="71" cy="56" r="3" fill="#fff"/><circle cx="49" cy="56" r="1.6" fill="${INK}"/><circle cx="71" cy="56" r="1.6" fill="${INK}"/>`
      + `<ellipse cx="60" cy="72" rx="5" ry="3.5" fill="${INK}"/><path d="M60 75 L60 79 M55 81 Q60 84 65 81" fill="none" ${o('stroke-width="2.2"')}/>`
      + `<path d="M54 40 L60 48 L66 40" fill="none" ${o('stroke-width="2.2" stroke="#3A3A3A"')}/>`,
    rat: (p) => furBody(p.fur)
      + `<circle cx="34" cy="38" r="14" fill="${p.fur}" ${o()}/><circle cx="86" cy="38" r="14" fill="${p.fur}" ${o()}/><circle cx="34" cy="38" r="8" fill="#F4A3B4"/><circle cx="86" cy="38" r="8" fill="#F4A3B4"/>`
      + `<path d="M38 56 C38 40 48 34 60 34 C72 34 82 40 82 56 C82 66 70 84 60 92 C50 84 38 66 38 56 Z" fill="${p.fur}" ${o()}/>`
      + `<circle cx="51" cy="56" r="3.4" fill="${INK}"/><circle cx="69" cy="56" r="3.4" fill="${INK}"/><circle cx="52" cy="55" r="1.1" fill="#fff"/><circle cx="70" cy="55" r="1.1" fill="#fff"/>`
      + `<circle cx="60" cy="86" r="4" fill="#F27A93" ${o('stroke-width="2"')}/>`
      + `<rect x="56" y="88" width="8" height="7" fill="#fff" ${o('stroke-width="1.8"')}/><path d="M60 88 L60 95" ${o('stroke-width="1.4"')}/>`
      + whiskers(80),
    boar: (p) => furBody('#6E4A33')
      + `<path d="M36 40 L30 22 L48 32 Z M84 40 L90 22 L72 32 Z" fill="#6E4A33" ${o()}/>`
      + `<path d="M32 58 C32 38 46 30 60 30 C74 30 88 38 88 58 C88 78 76 92 60 92 C44 92 32 78 32 58 Z" fill="#8A5E40" ${o()}/>`
      + `<path d="M48 32 L52 22 L56 31 L60 20 L64 31 L68 22 L72 32" fill="#5A3A26" ${o('stroke-width="2.4"')}/>`
      + `<path d="M44 48 L55 53 M65 53 L76 48" ${o('stroke-width="3.2"')}/><circle cx="50" cy="57" r="2.8" fill="${INK}"/><circle cx="70" cy="57" r="2.8" fill="${INK}"/>`
      + `<ellipse cx="60" cy="74" rx="14" ry="10" fill="#E9A28A" ${o()}/><ellipse cx="55" cy="74" rx="2.6" ry="3.4" fill="${INK}"/><ellipse cx="65" cy="74" rx="2.6" ry="3.4" fill="${INK}"/>`
      + `<path d="M44 80 Q40 70 44 64 Q46 72 50 80 Z M76 80 Q80 70 76 64 Q74 72 70 80 Z" fill="#FFF8E7" ${o('stroke-width="2"')}/>`,
    chimp: (p) => furBody('#3E2A20')
      + `<circle cx="30" cy="58" r="11" fill="#C99A72" ${o()}/><circle cx="90" cy="58" r="11" fill="#C99A72" ${o()}/>`
      + `<path d="M32 58 C30 34 46 24 60 24 C74 24 90 34 88 58 C88 80 76 92 60 92 C44 92 32 80 32 58 Z" fill="#3E2A20" ${o()}/>`
      + `<path d="M40 56 C40 44 50 40 60 46 C70 40 80 44 80 56 C84 64 80 76 74 82 C68 90 52 90 46 82 C40 76 36 64 40 56 Z" fill="#C99A72" ${o('stroke-width="2.6"')}/>`
      + `<circle cx="51" cy="56" r="3" fill="${INK}"/><circle cx="69" cy="56" r="3" fill="${INK}"/>`
      + `<path d="M56 66 L56 68 M64 66 L64 68" ${o('stroke-width="2.6"')}/><path d="M48 76 Q60 84 72 76" fill="none" ${o()}/>`,
  };

  // ---------- the premade roster ----------
  const H = (id, label, p) => ({ id, label, kind: 'human', p, legacy: true }); // earlier comic drawings, kept so existing crawlers still show them
  const P = (n, label) => ({ id: 'p' + n, label, kind: 'human', img: `portraits/p${n}.webp`, legacy: true }); // the group's painted portraits (kept for crawlers who chose one)
  const PP = (n, label, legacy) => ({ id: 'pp' + n, label, kind: 'human', img: `portraits/pp${n}.webp`, ...(legacy ? { legacy: true } : {}) }); // the group's photo portraits of people
  const PA = (n, label) => ({ id: 'pa' + n, label, kind: 'animal', species: label, img: `portraits/pa${n}.webp` }); // the group's photo portraits of animals
  const N = (id, label, species, p) => ({ id, label, kind: 'animal', species, p, legacy: true }); // earlier animal drawings, kept for crawlers who chose one
  const B = (n, label) => ({ id: 'b' + n, label, kind: 'animal', species: label, img: `portraits/b${n}.webp`, legacy: true }); // the group's painted animal portraits (kept for crawlers who chose one)
  const LIST = [
    PA('001', 'Golden retriever'),
    PA('002', 'Yellow Labrador'),
    PA('003', 'German shepherd'),
    PA('004', 'Siberian husky'),
    PA('005', 'Boxer'),
    PA('006', 'Great Dane'),
    PA('007', 'Rottweiler'),
    PA('008', 'Doberman'),
    PA('009', 'Bernese mountain dog'),
    PA('010', 'Bloodhound'),
    PA('011', 'Saint Bernard'),
    PA('012', 'Newfoundland'),
    PA('013', 'Irish setter'),
    PA('014', 'Australian shepherd'),
    PA('015', 'English mastiff'),
    PA('016', 'Border collie'),
    PA('017', 'Weimaraner'),
    PA('018', 'Rhodesian ridgeback'),
    PA('019', 'Alaskan malamute'),
    PA('020', 'Akita'),
    PA('021', 'Chow chow'),
    PA('022', 'Samoyed'),
    PA('023', 'Dalmatian'),
    PA('024', 'Standard poodle'),
    PA('025', 'Greyhound'),
    PA('026', 'Brindle greyhound'),
    PA('027', 'Belgian Malinois'),
    PA('028', 'Redbone coonhound'),
    PA('029', 'German shorthaired pointer'),
    PA('030', 'Brittany spaniel'),
    PA('031', 'English springer spaniel'),
    PA('032', 'Rough collie'),
    PA('033', 'Shetland sheepdog'),
    PA('034', 'Old English sheepdog'),
    PA('035', 'Great Pyrenees'),
    PA('036', 'Anatolian shepherd'),
    PA('037', 'Cane Corso'),
    PA('038', 'Bullmastiff'),
    PA('039', 'American Staffordshire terrier'),
    PA('040', 'Basset hound'),
    PA('041', 'Bluetick coonhound'),
    PA('042', 'Borzoi'),
    PA('043', 'Irish wolfhound'),
    PA('044', 'Scottish deerhound'),
    PA('045', 'Airedale terrier'),
    PA('046', 'Giant schnauzer'),
    PA('047', 'Bouvier des Flandres'),
    PA('048', 'Portuguese water dog'),
    PA('049', 'Chocolate Labrador'),
    PA('050', 'Flat-coated retriever'),
    PA('051', 'Maine coon cat'),
    PA('052', 'Siamese cat'),
    PA('053', 'British shorthair cat'),
    PA('054', 'Russian blue cat'),
    PA('055', 'Bengal cat'),
    PA('056', 'Abyssinian cat'),
    PA('057', 'Ragdoll cat'),
    PA('058', 'Norwegian forest cat'),
    PA('059', 'Scottish fold cat'),
    PA('060', 'Sphynx cat'),
    PA('061', 'Persian cat'),
    PA('062', 'Burmese cat'),
    PA('063', 'Birman cat'),
    PA('064', 'Tonkinese cat'),
    PA('065', 'Oriental shorthair cat'),
    PA('066', 'Turkish angora cat'),
    PA('067', 'Chartreux cat'),
    PA('068', 'Spotted tabby cat'),
    PA('069', 'Devon rex cat'),
    PA('070', 'American shorthair cat'),
    PA('071', 'Grizzly bear'),
    PA('072', 'Black bear'),
    PA('073', 'Honey badger'),
    PA('074', 'American alligator'),
    PA('075', 'Moose'),
    PA('076', 'Elk'),
    PA('077', 'American bison'),
    PA('078', 'Gray wolf'),
    PA('079', 'Cougar'),
    PA('080', 'Bighorn sheep'),
    PA('081', 'Canada lynx'),
    PA('082', 'Mountain goat'),
    PA('083', 'White-tailed deer'),
    PA('084', 'Caribou'),
    PA('085', 'Wolverine'),
    PA('086', 'Coyote'),
    PA('087', 'Bobcat'),
    PA('088', 'Pronghorn'),
    PA('089', 'Mule deer'),
    PA('090', 'Red fox'),
    PA('091', 'Gray fox'),
    PA('092', 'River otter'),
    PA('093', 'Beaver'),
    PA('094', 'American badger'),
    PA('095', 'Javelina'),
    PA('096', 'Muskox'),
    PA('097', 'Dall sheep'),
    PA('098', 'Jaguar'),
    PA('099', 'Ocelot'),
    PA('100', 'Harbor seal'),
    PP('001', 'Physical therapist in scrubs'),
    PP('002', 'Scientist in a lab coat'),
    PP('003', 'Utility lineman in a hard hat'),
    PP('004', 'Pizza maker tossing dough'),
    PP('005', 'Carpenter in a woodshop'),
    PP('006', 'Mechanic in overalls under a car lift'),
    PP('007', 'Retail worker with a clipboard'),
    PP('008', 'Aerospace technician in a hangar'),
    PP('009', 'Watchmaker with a loupe'),
    PP('010', 'Attorney at her desk'),
    PP('011', 'Firefighter by a fire truck'),
    PP('012', 'Firefighter in her helmet'),
    PP('013', 'Police officer by a cruiser'),
    PP('014', 'Police officer in a tactical vest'),
    PP('015', 'Football player holding his helmet'),
    PP('016', 'Clown in face paint'),
    PP('017', 'Surfer with a surfboard'),
    PP('018', 'TV reporter with a microphone'),
    PP('019', 'TV reporter in a blazer'),
    PP('020', 'Baker in a hairnet'),
    PP('021', 'Landscaper in a sun hat'),
    PP('022', 'College student with a backpack'),
    PP('023', 'Firefighter at the station'),
    PP('024', 'Butcher behind the counter'),
    PP('025', 'Plumber under a sink'),
    PP('026', 'Teacher in a classroom'),
    PP('027', 'Mail carrier'),
    PP('028', 'Software engineer at his desk'),
    PP('029', 'Equipment operator in a loader'),
    PP('030', 'Costume designer with fabric'),
    PP('031', 'Ironworker in a safety harness'),
    PP('032', 'Nurse in patterned scrubs'),
    PP('033', 'Tattoo artist sketching'),
    PP('034', 'Pediatrician with a stethoscope'),
    PP('035', 'Apprentice electrician with a tool pouch'),
    PP('036', 'Street food cook at a grill'),
    PP('037', 'Machinist by a lathe'),
    PP('038', 'Postal clerk sorting mail'),
    PP('039', 'Surgeon in blue scrubs'),
    PP('040', 'Rideshare driver in his car'),
    PP('041', 'Fisherwoman in a rain slicker'),
    PP('042', 'Bus driver at the wheel'),
    PP('043', 'Barista pouring coffee'),
    PP('044', 'Delivery driver with boxes'),
    PP('045', 'Dental hygienist with a face shield'),
    PP('046', 'Lab researcher in goggles'),
    PP('047', 'Vet tech with a golden retriever'),
    PP('048', 'Auto detailer in gloves'),
    PP('049', 'Graphic designer at her desk'),
    PP('050', 'Chef in a busy kitchen'),
    PP('051', 'Therapy assistant in scrubs'),
    PP('052', 'Construction foreman with a clipboard'),
    PP('053', 'Bartender pouring a draft', true), // the updated grid repeats the apprentice mechanic here; this one stays for anyone who chose it
    PP('054', 'Apprentice mechanic'),
    PP('055', 'Metal fabricator in a cap'),
    PP('056', 'Hardware store clerk'),
    PP('057', 'Lab technician at a microscope'),
    PP('058', 'Teacher at a whiteboard'),
    PP('059', 'Glassblower at the furnace'),
    PP('060', 'Librarian with a book'),
    PP('061', 'Watch repairer at the bench'),
    PP('062', 'Welder in a leather apron'),
    PP('063', 'Line cook prepping food'),
    PP('064', 'Architect with blueprints'),
    PP('065', 'Paramedic by an ambulance'),
    PP('066', 'HVAC technician'),
    PP('067', 'Lab assistant with test tubes'),
    PP('068', 'Street vendor at a cart'),
    PP('069', 'Office administrator with a headset'),
    PP('070', 'Auto technician under a car'),
    PP('071', 'Beekeeper with a raised veil'),
    PP('072', 'Park ranger by her truck'),
    PP('073', 'Heavy machine operator at a quarry'),
    PP('074', 'Urban farmer in the soil'),
    PP('075', 'Bookbinder at a press'),
    PP('076', 'Violin maker'),
    PP('077', 'Forensic scientist'),
    PP('078', 'Oyster farmer on a boat'),
    PP('079', 'Taxidermist in his studio'),
    PP('080', 'Transit worker in a safety vest'),
    PP('081', 'Server in an apron'),
    PP('082', 'Train operator in a suit'),
    PP('083', 'Bank teller'),
    PP('084', 'Electrician at a panel'),
    PP('085', 'Barista in a café'),
    PP('086', 'Cement mason'),
    PP('087', 'Seamstress at her machine'),
    PP('088', 'Cargo loader with a hand truck'),
    PP('089', 'Pharmacist'),
    PP('090', 'Attorney in a law library'),
    PP('091', 'Drywaller with a trowel'),
    PP('092', 'Potter with clay'),
    PP('093', 'Surveyor with a tripod'),
    PP('094', 'Medical receptionist'),
    PP('095', 'Flight instructor by a small plane'),
    PP('096', 'Nurse in a hospital hall'),
    PP('097', 'Baker by the ovens'),
    PP('098', 'Welder in a yellow coat'),
    PP('099', 'Asphalt worker with a shovel'),
    PP('100', 'Audio technician at a soundboard'),
    // hud-v53: two more grids of the group's photo portraits
    PP('101', 'Firefighter in turnout gear'),
    PP('102', 'Police officer by a patrol car'),
    PP('103', 'Construction worker in a hard hat'),
    PP('104', 'Weightlifter at a squat rack'),
    PP('105', 'Mail carrier with a package'),
    PP('106', 'Park ranger in the mountains'),
    PP('107', 'Baker in a bakery'),
    PP('108', 'Rugby player on the pitch'),
    PP('109', 'Auto mechanic in a garage'),
    PP('110', 'Arborist in a climbing harness'),
    PP('111', 'Teacher in a classroom'),
    PP('112', 'Welder with a torch'),
    PP('113', 'Judo black belt'),
    PP('114', 'Paramedic by an ambulance'),
    PP('115', 'Bus driver at the wheel'),
    PP('116', 'Fisherman on the docks'),
    PP('117', 'Fitness coach with a clipboard'),
    PP('118', 'Plumber with a pipe wrench'),
    PP('119', 'Rancher in a cattle barn'),
    PP('120', 'Barista at an espresso bar'),
    PP('121', 'Warehouse worker with a pallet jack'),
    PP('122', 'Lifeguard on the beach'),
    PP('123', 'Surgical nurse in scrubs'),
    PP('124', 'Gardener in a greenhouse'),
    PP('125', 'Bike messenger on a city street'),
    PP('126', 'Architect with blueprints'),
    PP('127', 'Software developer at the office'),
    PP('128', 'Soccer player on the field'),
    PP('129', 'Violinist in a music room'),
    PP('130', 'Clinic nurse with a stethoscope'),
    PP('131', 'Coffee shop barista'),
    PP('132', 'Sprinter on the track'),
    PP('133', 'Illustrator at a drawing desk'),
    PP('134', 'Harbor worker on the pier'),
    PP('135', 'Guitarist with an electric guitar'),
    PP('136', 'Lawyer in an office'),
    PP('137', 'Basketball player on the court'),
    PP('138', 'Wildlife photographer'),
    PP('139', 'Saxophonist at a jazz club'),
    PP('140', 'Site engineer at a construction site'),
    PP('141', 'Chef in a kitchen'),
    PP('142', 'Tennis player on the court'),
    PP('143', 'EMT by an ambulance'),
    PP('144', 'Singer in a recording studio'),
    PP('145', 'Physical therapist in a clinic'),
    PP('146', 'Swimmer at the pool'),
    PP('147', 'Drummer at a drum kit'),
    PP('148', 'Office worker at a laptop'),
    PP('149', 'Road cyclist'),
    PP('150', 'Florist with a bouquet'),
    B('01', 'Persian cat'),
    B('02', 'Golden retriever'),
    B('03', 'Black rabbit'),
    B('04', 'Ferret'),
    B('05', 'Gray wolf'),
    B('06', 'Red fox'),
    B('07', 'Tiger'),
    B('08', 'Lion'),
    B('09', 'Brown bear'),
    B('10', 'Raccoon'),
    B('11', 'Raven'),
    B('12', 'Great horned owl'),
    B('13', 'Maine coon'),
    B('14', 'Siamese cat'),
    B('15', 'Orange tabby'),
    B('16', 'Black cat'),
    B('17', 'White longhair cat'),
    B('18', 'Bengal cat'),
    B('19', 'German shepherd'),
    B('20', 'Husky'),
    B('21', 'Beagle'),
    B('22', 'Corgi'),
    B('23', 'Doberman'),
    B('24', 'Poodle'),
    B('25', 'Elephant'),
    B('26', 'Giraffe'),
    B('27', 'Zebra'),
    B('28', 'Rhinoceros'),
    B('29', 'Hippopotamus'),
    B('30', 'Gorilla'),
    B('31', 'Orangutan'),
    B('32', 'Ring-tailed lemur'),
    B('33', 'Red panda'),
    B('34', 'Koala'),
    B('35', 'Kangaroo'),
    B('36', 'Sloth'),
    B('37', 'Bald eagle'),
    B('38', 'Scarlet macaw'),
    B('39', 'Toucan'),
    B('40', 'Emperor penguin'),
    B('41', 'Peacock'),
    B('42', 'Iguana'),
    B('43', 'Chameleon'),
    B('44', 'Crocodile'),
    B('45', 'King cobra'),
    B('46', 'Red-eyed tree frog'),
    B('47', 'Axolotl'),
    B('48', 'Giant tortoise'),
    P('01', 'Bike courier in a yellow rain jacket'),
    P('02', 'Elderly tailor with a tape measure'),
    P('03', 'Executive in a dark suit'),
    P('04', 'Construction worker in a hard hat'),
    P('05', 'Paramedic in front of an ambulance'),
    P('06', 'Jazz trumpeter in a fedora'),
    P('07', 'Student in a headscarf with her books'),
    P('08', 'Cook in an apron'),
    P('09', 'Farmer by a red barn'),
    P('10', 'Designer lounging in a gold jacket'),
    P('11', 'Tattoo artist'),
    P('12', 'Lawyer in a sari, scales of justice behind her'),
    P('13', 'Nurse in scrubs'),
    P('14', 'Old gentleman with a cane'),
    P('15', 'Young baker dusted with flour'),
    P('16', 'Transit driver on a rainy night'),
    P('17', 'Custodian in blue gloves'),
    P('18', 'Gallery owner in a camel blazer'),
    P('19', 'Teacher reading a book'),
    P('20', 'Mechanic with goggles'),
    P('21', 'Elderly flower seller in a straw hat'),
    P('22', 'Retiree in a polo shirt'),
    P('23', 'Woman with a long braid on stone steps'),
    P('24', 'Old fisherman with a thermos'),
    P('25', 'Teen in a denim jacket by the water'),
    P('26', 'Teen with a backpack by a brick wall'),
    P('27', 'Redhead reading in a library'),
    P('28', 'Student in a sweater vest'),
    P('29', 'Teen sitting backwards on a chair'),
    P('30', 'Teen with hands behind her head'),
    P('31', 'Artist in a hijab at an easel'),
    P('32', 'Teen in a hoodie against a wall'),
    P('33', 'Kid gardening by sunflowers'),
    P('34', 'Teen at a café table'),
    P('35', 'Teen by a harbor'),
    P('36', 'Runner in a red hoodie at the track'),
    H('h01', 'Buzzed hair, tank top, grin', { skin: 1, hair: 'buzz', hc: '#5B3A22', body: 'tank', bc: '#FFFFFF', bg: 'cyan', mouth: 'grin', brows: 'raised', extra: ['bandage'] }),
    H('h02', 'Long hair, hoodie, wary', { skin: 0, hair: 'long', hc: '#E5B84A', body: 'hoodie', bc: '#EF3135', bg: 'yellow', eyes: 'wide', brows: 'worried', mouth: 'flat' }),
    H('h03', 'Office tie, glasses, tired', { skin: 2, hair: 'crop', hc: '#231F20', body: 'tie', bc: '#204088', bg: 'grey', eyes: 'tired', mouth: 'flat', extra: ['glasses'] }),
    H('h04', 'Afro, jacket, smirk', { skin: 4, hair: 'afro', hc: '#231F20', body: 'jacket', bc: '#5AAB47', bg: 'orange', mouth: 'smirk', brows: 'raised', extra: ['earring'] }),
    H('h05', 'Mohawk, shades, yelling', { skin: 1, hair: 'mohawk', hc: '#EF3135', body: 'jacket', bc: '#231F20', bg: 'yellow', mouth: 'yell', brows: 'angry', extra: ['shades'] }),
    H('h06', 'Bun, scrubs, focused', { skin: 3, hair: 'bun', hc: '#231F20', body: 'scrubs', bc: '#5FB8C9', bg: 'navy', mouth: 'flat', brows: 'flat' }),
    H('h07', 'Beard, beanie, grimace', { skin: 2, hair: 'crop', hc: '#7A4A2A', body: 'hoodie', bc: '#6D6E71', bg: 'red', hat: 'beanie', hatc: '#F8A01E', facial: 'beard', mouth: 'grimace', brows: 'worried' }),
    H('h08', 'Ponytail, headband, determined', { skin: 5, hair: 'ponytail', hc: '#231F20', body: 'tee', bc: '#FFC20D', bg: 'cyan', mouth: 'smirk', brows: 'angry', extra: ['headband'] }),
    H('h09', 'Spiky hair, eyepatch, grin', { skin: 0, hair: 'spiky', hc: '#A0522D', body: 'tee', bc: '#231F20', bg: 'orange', mouth: 'grin', brows: 'angry', extra: ['patch'] }),
    H('h10', 'Bob cut, worried', { skin: 1, hair: 'bob', hc: '#C0392B', body: 'tee', bc: '#0098D8', bg: 'green', eyes: 'wide', brows: 'worried', mouth: 'grimace' }),
    H('h11', 'Bald, mustache, unimpressed', { skin: 3, hair: 'none', hc: '#8E8E8E', body: 'tie', bc: '#EF3135', bg: 'yellow', facial: 'stache', mouth: 'flat', brows: 'raised', extra: ['glasses'] }),
    H('h12', 'Curly hair, scar, scowl', { skin: 2, hair: 'curly', hc: '#231F20', body: 'jacket', bc: '#204088', bg: 'red', mouth: 'flat', brows: 'angry', extra: ['scar'] }),
    H('h13', 'Ball cap, stubble, grin', { skin: 1, hair: 'crop', hc: '#5B3A22', body: 'tee', bc: '#5AAB47', bg: 'navy', hat: 'cap', hatc: '#EF3135', facial: 'stubble', mouth: 'grin' }),
    H('h14', 'Bandana, goatee, sweating', { skin: 4, hair: 'none', hc: '#231F20', body: 'tank', bc: '#231F20', bg: 'cyan', hat: 'bandana', hatc: '#C82028', facial: 'goatee', eyes: 'wide', mouth: 'grimace', brows: 'worried', extra: ['sweat'] }),
    H('h15', 'Long grey hair, glasses, smirk', { skin: 0, hair: 'long', hc: '#BDBDBD', body: 'jacket', bc: '#F8A01E', bg: 'green', mouth: 'smirk', brows: 'raised', extra: ['glasses'] }),
    H('h16', 'Buzzed hair, beard, yelling', { skin: 5, hair: 'buzz', hc: '#231F20', body: 'hoodie', bc: '#FFC20D', bg: 'orange', facial: 'beard', mouth: 'yell', brows: 'angry' }),
    N('a01', 'Orange tabby cat', 'Cat', { fur: '#F39A3A', stripes: '#C25E12', muzzle: '#FCE4C4', bg: 'cyan' }),
    N('a02', 'Black-and-white cat', 'Cat', { fur: '#3A3A3A', muzzle: '#FFFFFF', eye: '#9BDB55', bg: 'yellow' }),
    N('a03', 'Floppy-eared dog', 'Dog', { fur: '#D9A066', ear: '#8A5A33', muzzle: '#F6DEC0', tongue: true, bg: 'red' }),
    N('a04', 'Black dog', 'Dog', { fur: '#3A3A3A', ear: '#231F20', muzzle: '#9A9A9A', bg: 'orange' }),
    N('a05', 'Raccoon', 'Raccoon', { bg: 'green' }),
    N('a06', 'Rat', 'Rat', { fur: '#9C8F86', bg: 'navy' }),
    N('a07', 'Boar', 'Boar', { bg: 'yellow' }),
    N('a08', 'Chimpanzee', 'Chimpanzee', { bg: 'cyan' }),
  ];
  const BY_ID = {};
  LIST.forEach((a) => { BY_ID[a.id] = a; });

  function svg(id, size) {
    const a = BY_ID[String(id).replace(/^av:/, '')];
    if (!a) return '';
    if (a.img) return `<img src="${a.img}" alt="${a.label}" loading="lazy" decoding="async"${size ? ` width="${size}" height="${size}"` : ''}>`;
    const inner = a.kind === 'human'
      ? human(a.p)
      : backdrop(BG[a.p.bg], 3) + ANIMALS[a.species.toLowerCase() === 'chimpanzee' ? 'chimp' : a.species.toLowerCase()](a.p);
    const s = size ? ` width="${size}" height="${size}"` : '';
    return `<svg viewBox="0 0 120 120"${s} xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${a.label}">${inner}</svg>`;
  }

  // ---------- Race portraits (hud-v41) ----------
  // One picture per Third Floor Race, stored on a sheet as "av:race-<raceId>". RACE_ART lists the Races whose art is
  // in portraits/ (race-<raceId>.webp). A Race without art shows a badge with its initials until the art arrives.
  const RACE_ART = {};
  const raceN = (id) => { const r = root.RaceRules && root.RaceRules.find(id); return r ? r.n : id; };
  // Put a Race's art in the lists (used for every RACE_ART entry; also lets a test add one)
  const addRaceArt = (id) => { RACE_ART[id] = true; if (BY_ID['race-' + id]) return; const a = { id: 'race-' + id, label: raceN(id), kind: 'race', raceId: id, img: `portraits/race-${id}.webp` }; LIST.push(a); BY_ID[a.id] = a; };
  Object.keys(RACE_ART).forEach(addRaceArt);
  const raceArt = (id) => (RACE_ART[id] ? BY_ID['race-' + id] : null);
  const initials = (n) => { const w = String(n).split(/[^A-Za-zÀ-ÿ]+/).filter(Boolean); return (w.length > 1 ? w[0][0] + w[1][0] : (w[0] || '?').slice(0, 2)).toUpperCase(); };
  // A Race's picture: its art, or a badge in its colors (cyan for Earth-based, orange for Alien) with its initials
  function race(id, size) {
    const a = raceArt(id);
    if (a) return svg(a.id, size);
    const r = root.RaceRules && root.RaceRules.find(id);
    const n = r ? r.n : String(id);
    const col = r && !r.earth ? BG.orange : BG.cyan;
    const s = size ? ` width="${size}" height="${size}"` : '';
    return `<svg class="race-badge" viewBox="0 0 120 120"${s} xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${n} (portrait coming)">${backdrop(col, n.length)}<text x="60" y="73" text-anchor="middle" font-family="Saira XC, Arial Narrow, sans-serif" font-weight="700" font-size="40" fill="${INK}">${initials(n)}</text></svg>`;
  }

  root.Avatars = { LIST, svg, html: svg, race, raceArt, RACE_ART, addRaceArt, DEFAULT_HUMAN: 'av:pp001', DEFAULT_ANIMAL: 'av:pa001', byId: (id) => BY_ID[String(id).replace(/^av:/, '')] || null };
})(typeof window !== 'undefined' ? window : globalThis);
