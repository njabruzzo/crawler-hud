/* Crawler HUD — shared UI helpers: escaping, icons, toasts, modal, portraits, dice display. */
(function (root) {
  'use strict';
  const HUD = root.HUD = root.HUD || {};

  HUD.$ = (sel, el = document) => el.querySelector(sel);
  HUD.$$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  HUD.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  HUD.sign = (n) => (n >= 0 ? '+' + n : '−' + Math.abs(n));
  HUD.cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
  HUD.statAbbr = (k) => (k ? HUD.cap(k) : '—');
  HUD.fmtNum = (n) => (n == null || n === '' ? '' : Number(n).toLocaleString('en-US'));
  HUD.timeAgo = (t) => {
    const s = Math.round((Date.now() - t) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return Math.round(s / 60) + 'm ago';
    if (s < 86400) return Math.round(s / 3600) + 'h ago';
    return new Date(t).toLocaleDateString();
  };

  const I = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
  HUD.icon = {
    status: I('<rect x="2" y="8" width="20" height="8"/><path d="M6 8v8M10 8v8M14 8v8"/><path d="M15 9l3 0" /><path d="M18 8v8" opacity=".35"/>'),
    skills: I('<path d="M9 6h12M9 12h12M9 18h12"/><path d="M3 6l1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17"/>'),
    fight: I('<path d="M14.5 3.5L20.5 3.5L20.5 9.5L9 21 3 15z"/><path d="M6 18l-3 3M13 11l3 3"/>'),
    gear: I('<path d="M6 8h12l1 13H5z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/><path d="M9 13h6"/>'),
    story: I('<path d="M4 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4z"/><path d="M20 4h-4a3 3 0 0 0-3 3"/><path d="M20 4v14h-6"/>'),
    party: I('<circle cx="8" cy="8" r="3.2"/><circle cx="17" cy="9" r="2.6"/><path d="M2.5 20c.6-4 3-6 5.5-6s4.9 2 5.5 6"/><path d="M14 14.5c2.6-.6 6 .8 7 5"/>'),
    menu: I('<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>', 'stroke-width="3"'),
    back: I('<path d="M15 5l-7 7 7 7"/>'),
    close: I('<path d="M6 6l12 12M18 6L6 18"/>'),
    plus: I('<path d="M12 5v14M5 12h14"/>'),
    chevron: I('<path d="M6 9l6 6 6-6"/>'),
    tools: I('<path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3 17.8V21h3.2l6.3-6.3a4 4 0 0 0 5.2-5.4l-2.5 2.5-2.5-.5-.5-2.5z"/><path d="M4 4l6 6M3 6l3-3"/>'),
    str: I('<path d="M5 15c0-3 2-4 4-4h1l2-5 3 1-1 4h2c2.5 0 4 1.5 4 4v1c0 2-1.5 3-3 3H8c-2 0-3-1.5-3-4z"/><path d="M10 11l2 3"/>'),
    int: I('<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 3 3h1V4z"/><path d="M15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-3 3h-1V4z"/><path d="M8 9h2M14 13h2M8 15h2M14 8h2"/>'),
    con: I('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'),
    dex: I('<path d="M4 18c6 0 10-3 14-12-4 1-7 2-9 5 1-3 0-5 0-5-3 3-5 7-5 12z"/><path d="M8 14l-2 4"/>'),
    cha: I('<circle cx="12" cy="7" r="3"/><circle cx="5" cy="9" r="2.2"/><circle cx="19" cy="9" r="2.2"/><path d="M6.5 20c.5-4 2.5-6 5.5-6s5 2 5.5 6M1.5 18c.3-2.5 1.6-4 3.5-4M22.5 18c-.3-2.5-1.6-4-3.5-4"/>'),
    evade: I('<circle cx="15" cy="4.5" r="2"/><path d="M8 21l3-6 3 2v5M5 12l3-4 5-1 3 4 3 1M11 15l-2-4"/>'),
    shield: I('<path d="M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6z"/><path d="M12 7v10"/>'),
    boot: I('<path d="M7 3h5v8l6 3c2 1 3 2 3 4v2H4V9z"/><path d="M4 16h17"/>'),
    stairs: I('<path d="M3 20h5v-5h5v-5h5V5h3"/>'),
    star: I('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'),
    size: I('<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>'),
    cross: I('<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" fill="currentColor" stroke="none"/>'),
    drop: I('<path d="M12 3c3 4.5 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-6.5 6-11z" fill="currentColor" stroke="none"/><path d="M10 15a2 2 0 0 0 2 2" stroke="#0A0806"/>'),
    sparkle: I('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z"/>'),
    blade: I('<path d="M14 4h6v6L9 21l-6-6z"/><path d="M5 13l6 6M3 21l3-3"/>'),
    flag: I('<path d="M5 21V4"/><path d="M5 4h12l-2.5 4.5L17 13H5"/>'),
    crown: I('<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/><path d="M5 19h14"/>'),
    trophy: I('<path d="M7 4h10v4a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M9 17h6"/>'),
    pin: I('<path d="M12 21s-6-6.2-6-11a6 6 0 0 1 12 0c0 4.8-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>'),
    pencil: I('<path d="M4 20l4-1L19 8l-3-3L5 16z"/><path d="M14 7l3 3"/>'),
    compass: I('<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/><circle cx="12" cy="12" r=".8" fill="currentColor"/>'),
    swords: I('<path d="M4 4l9 9M4 4h4M4 4v4M20 4l-9 9M20 4h-4M20 4v4"/><path d="M8 16l-3 3M16 16l3 3M6.5 13.5l4 4M17.5 13.5l-4 4"/>'),
    bed: I('<path d="M3 18V7M3 13h18v5M21 13a3 3 0 0 0-3-3h-7v3"/><circle cx="7" cy="10.5" r="1.8"/><path d="M3 18h18"/>'),
    sheet: I('<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 11h7M9 15h7M9 19h4"/>'),
    hand: I('<path d="M9 20h7l3-7c.4-1-.3-2-1.3-2H14V5.5a1.5 1.5 0 0 0-3 0V11L9 9.5a1.6 1.6 0 0 0-2.3 2.2L9 15z"/>'),
    chest: I('<path d="M3 10h18v10H3z"/><path d="M3 10a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4"/><path d="M10 10v4h4v-4M3 14h7M14 14h7"/>'),
    coin: I('<ellipse cx="12" cy="7" rx="7" ry="3"/><path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/>'),
    eye: I('<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.6"/>'),
    sun: I('<circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>'),
    clock: I('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>'),
    heart: I('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/><path d="M7 11h3l1.5-2.5 2 5L15 11h2"/>'),
    die: I('<path d="M12 2.5l8.5 5v9L12 21.5l-8.5-5v-9z"/><path d="M12 2.5l-4.5 8h9zM7.5 10.5L3.5 16.5M16.5 10.5l4 6M7.5 10.5L12 21.5l4.5-11"/>'),
    potion: I('<path d="M10 3h4M10.5 3v5L6 15a5 5 0 0 0 4.3 7h3.4A5 5 0 0 0 18 15l-4.5-7V3"/><path d="M7.5 15h9"/>'),
    cog: I('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>'),
  };

  // ---------- Level vs Floor ----------
  // Two numbers players mix up. The crawler's LEVEL (how strong they are) is always a yellow tag with a trophy;
  // the dungeon FLOOR (where they are) is always a blue tag with stairs. Every screen uses these two tags.
  HUD.FLOOR_NAMES = HUD.FLOOR_NAMES || ['First Training Floor', 'Second Training Floor', 'The Over City', 'The Iron Tangle', 'The Bubbles', 'The Hunting Grounds', 'The Great Race', 'The Ghosts of Earth'];
  HUD.floorName = (f) => HUD.FLOOR_NAMES[Math.max(1, Math.floor(+f || 1)) - 1] || '';
  HUD.lvlTag = (n, extra = '') => `<span class="tag-lvl" title="Crawler Level: how strong your crawler is">${HUD.icon.trophy}<span class="tg-k">Level</span><b>${HUD.esc(n)}</b>${extra}</span>`;
  HUD.floorTag = (n) => `<span class="tag-floor" title="Dungeon Floor: where you are in the dungeon">${HUD.icon.stairs}<span class="tg-k">Floor</span><b>${HUD.esc(n)}</b></span>`;

  // ---------- Dice ----------
  HUD.d20svg = (n, extraClass = '') => `<svg class="d20 ${extraClass}" viewBox="0 0 100 100" aria-hidden="true">
    <polygon points="50,4 92,28 92,72 50,96 8,72 8,28" fill="#E87820" stroke="#231F20" stroke-width="4" stroke-linejoin="round"/>
    <polygon points="50,24 77,68 23,68" fill="#F8C008" stroke="#231F20" stroke-width="3" stroke-linejoin="round"/>
    <path d="M50 4L50 24M92 28L77 68M8 28L23 68M50 96L77 68M50 96L23 68M8 72L23 68M92 72L77 68M8 28L50 24M92 28L50 24" stroke="#231F20" stroke-width="2.5" fill="none"/>
    <circle cx="20" cy="40" r="3" fill="#C82028"/><circle cx="82" cy="46" r="2.2" fill="#C82028"/><circle cx="64" cy="84" r="2.6" fill="#C82028"/>
    <text x="50" y="${n >= 10 ? 60 : 61}" text-anchor="middle" class="num" style="font-size:${n >= 10 ? 28 : 32}px;fill:#231F20">${n}</text></svg>`;

  // ---------- Portraits ----------
  // A blank portrait is a choice too: an empty frame with a faint outline
  HUD.blankPortrait = () => `<span class="pf-blank" role="img" aria-label="No portrait"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="46" r="20"/><path d="M22 112c3-24 18-36 38-36s35 12 38 36"/></svg></span>`;
  HUD.portrait = (p, isAnimal) => {
    if (p && /^data:image\//.test(p)) return `<img src="${HUD.esc(p)}" alt="Portrait">`;
    if (!p || p === 'none') return HUD.blankPortrait();
    if (p.startsWith('av:race-')) return root.Avatars.race(p.slice(8));
    const id = p.startsWith('av:') && root.Avatars.byId(p) ? p : (isAnimal ? root.Avatars.DEFAULT_ANIMAL : root.Avatars.DEFAULT_HUMAN);
    return root.Avatars.svg(id);
  };
  HUD.resizeImage = (file, size = 256) => new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onerror = () => reject(new Error('Couldn’t read that file.'));
    fr.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('That file isn’t an image this browser can open.'));
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = c.height = size;
        const s = Math.min(img.width, img.height);
        c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
        resolve(c.toDataURL('image/jpeg', 0.82));
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });

  // ---------- Toasts ----------
  HUD.toast = (msg, { title = 'System message', kind = '', ms = 3200 } = {}) => {
    const box = HUD.$('#toasts');
    if (!box) return;
    const el = document.createElement('div');
    el.className = 'toast ' + kind;
    el.setAttribute('role', 'status');
    el.innerHTML = `<b>${HUD.esc(title)}</b><div>${msg}</div>`;
    el.dataset.key = title + '|' + msg;
    // the same message again replaces the old one instead of stacking
    [...box.children].forEach((t) => { if (t.dataset.key === el.dataset.key) t.remove(); });
    el.addEventListener('click', () => el.remove());
    box.appendChild(el);
    while (box.children.length > 2) box.firstChild.remove();
    setTimeout(() => el.remove(), ms);
  };

  // ---------- Modal ----------
  HUD.modal = {
    ctx: null,
    open({ title, body, foot = '', ctx = null, onClose = null, wide = false }) {
      const d = HUD.$('#modal');
      this.ctx = ctx;
      this.onClose = onClose;
      d.style.width = wide ? 'min(760px, calc(100vw - 20px))' : '';
      d.innerHTML = `<div class="m-head"><h2 id="m-title">${HUD.esc(title)}</h2><button class="icon-btn" data-act="modal-close" aria-label="Close">${HUD.icon.close}</button></div>
        <div class="m-body">${body}</div>${foot ? `<div class="m-foot">${foot}</div>` : ''}`;
      d.setAttribute('aria-labelledby', 'm-title');
      if (!d.open) { try { d.showModal(); } catch (e) { d.setAttribute('open', ''); } if (HUD.raiseLevelPop) HUD.raiseLevelPop(); }
      const f = d.querySelector('[autofocus]');
      const pop = HUD.$('#lvl-pop');
      if (f && !(pop && pop.open)) setTimeout(() => f.focus(), 30);
    },
    update(body, foot) {
      const d = HUD.$('#modal');
      const b = d.querySelector('.m-body');
      if (b && body != null) b.innerHTML = body;
      const f = d.querySelector('.m-foot');
      if (foot != null) {
        if (f) f.innerHTML = foot;
        else if (foot) d.insertAdjacentHTML('beforeend', `<div class="m-foot">${foot}</div>`);
      }
    },
    close() {
      const d = HUD.$('#modal');
      if (HUD.flowClose) HUD.flowClose();
      if (d.open) { try { d.close(); } catch (e) { d.removeAttribute('open'); } }
      const cb = this.onClose;
      this.ctx = null; this.onClose = null;
      if (cb) cb();
    },
    isOpen() { return HUD.$('#modal').open; },
  };

  // ---------- Download helper ----------
  HUD.download = (name, text, type = 'application/json') => {
    const blob = new Blob([text], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };

  // ---------- skill tooltips ----------
  // Any element with data-sk="Skill name" shows that skill's description: hover or keyboard focus on a
  // computer, press-and-hold on a phone. HUD.tipBtn() adds a visible "?" for tap.
  HUD.sk = (n) => ` data-sk="${HUD.esc(n)}"`;
  HUD.skSpan = (n) => `<span class="sk-ref" data-sk="${HUD.esc(n)}">${HUD.esc(n)}</span>`;
  HUD.tipBtn = (n) => `<button type="button" class="tip-btn" data-act="skill-tip" data-sk="${HUD.esc(n)}" aria-label="What is ${HUD.esc(n)}?">?</button>`;
  /* Higher Ranks of a skill, as rows. rank = the Rank the crawler has (or would start with); omit it for
   * a general view. full = false keeps only the skill-specific rows (used inline in character creation). */
  HUD.rankRows = (name, rank, full) => {
    const L = root.Rules.rankLadder(name, rank); const e = HUD.esc;
    if (!L) return '';
    if (L.capped) return `<span class="rk"><span class="rk-k">Rank ${L.capped}</span><span class="rk-v">Stays at Rank ${L.capped}. It never ranks up.</span></span>`;
    const has = rank != null;
    const togo = has && L.toR5 ? ` <i class="rk-go">${L.toR5} Rank${L.toR5 === 1 ? '' : 's'} away</i>` : has ? ' <i class="rk-go on">unlocked</i>' : '';
    const rows = [];
    if (full && L.each) rows.push(['Each Rank', e(L.each)]);
    if (L.scale) rows.push(['Each Rank', e(L.scale)]);
    const r5 = [];
    if (L.base5) r5.push(`Base damage <b>${e(L.base5.to)}</b> (from ${e(L.base5.from)}).`);
    if (L.r5 && !(L.base5 && /^\+\d*d\d+ base damage\.$/.test(L.r5))) r5.push(e(L.base5 ? L.r5.replace(/^\+\d*d\d+ base damage[;,]?\s*(and\s+)?/, '').replace(/^./, (c) => c.toUpperCase()) : L.r5));
    if (L.die) r5.push(e(L.die));
    if (r5.length) rows.push(['Rank 5' + togo, r5.join(' ')]);
    else rows.push(['Rank 5', 'No Upgrade listed.']);
    if (L.r10) rows.push(['Rank 10', e(L.r10)]);
    if (L.r15) rows.push(['Rank 15', e(L.r15)]);
    if (L.coreRef && full && !(L.r10 && L.r15)) rows.push([L.r10 ? 'Rank 15' : 'Rank 10 • 15', `See ${L.coreRef}.`]);
    if (L.later && full) rows.push(['Rank 10 • 15', 'More Upgrades unlock on the Third Floor. The Tutorial Floors books don’t list them yet.']);
    return rows.map(([k, v]) => `<span class="rk"><span class="rk-k">${k}</span><span class="rk-v">${v}</span></span>`).join('');
  };
  HUD.skillTip = (name) => {
    const D = root.DCC; const d = D.find(name); const e = HUD.esc;
    if (!d) return '';
    const a = d.atk;
    const kind = d.kind === 'spell' ? (a ? 'Attack Spell' : 'Spell') : d.kind === 'attack' ? 'Attack Skill' : d.kind === 'effect' ? 'Damage Effect' : d.kind === 'passive' ? 'Passive Skill' : 'Utility Skill';
    const facts = [kind, d.stat ? HUD.cap(d.stat) : 'No Stat'];
    if (d.check && d.kind !== 'spell') facts.push(d.check === 'Passive' ? 'no roll' : 'vs ' + d.check);
    if (d.mana != null) facts.push(d.mana + ' Mana');
    const lines = [];
    if (a) {
      lines.push(`<b>${e(a.dice)}${a.dmg ? ' + ' + HUD.cap(a.dmg) + ' Mod' : ''}</b> ${e(a.type || '')} damage • ${e(a.range || d.range || '')}${a.twoHands ? ' • two hands' : ''}`);
      if (a.hit) lines.push(`To hit: 1d20 + Rank + ${HUD.cap(a.hit)} Mod against the target’s Evade.`);
      if (a.lim) lines.push(e(a.lim));
    } else if (d.range) lines.push('Range: ' + e(d.range));
    if (d.d) lines.unshift(e(d.d));
    if (d.for) lines.push('Used with ' + e(d.for.join(', ')) + '.');
    return `<b class="tt-n">${e(d.n)}</b><div class="tt-f">${facts.map(e).join(' • ')}</div>${lines.map((l) => `<p>${l}</p>`).join('')}
      <div class="tt-rk"><b class="tt-h">Higher Ranks</b>${HUD.rankRows(d.n, null, true)}</div><div class="tt-pg">${d.book === 'Core' ? 'Core' : 'C&amp;C'} p.${d.pg}</div>`;
  };
  (function () {
    let box = null; let anchor = null; let timer = null; let pressed = false; let swallow = 0;
    const el = () => {
      if (!box) {
        box = document.createElement('div'); box.id = 'sk-tip'; box.setAttribute('role', 'tooltip');
        try { box.setAttribute('popover', 'manual'); } catch (e) { /* older browsers */ }
        document.body.appendChild(box);
      }
      return box;
    };
    const hide = () => {
      clearTimeout(timer); anchor = null;
      if (!box) return;
      try { if (box.matches(':popover-open')) box.hidePopover(); } catch (e) { /* no popover support */ }
      box.classList.remove('on');
    };
    const show = (a) => {
      const html = HUD.skillTip(a.dataset.sk);
      if (!html) return;
      const b = el(); anchor = a; b.innerHTML = html;
      try { if (b.matches(':popover-open')) b.hidePopover(); b.showPopover(); } catch (e) { /* falls back to a fixed box */ }
      b.classList.add('on');
      const r = a.getBoundingClientRect(); const vw = innerWidth; const vh = innerHeight;
      const w = Math.min(360, vw - 16); b.style.width = w + 'px';
      const h = b.offsetHeight;
      const left = Math.max(8, Math.min(vw - w - 8, r.left + r.width / 2 - w / 2));
      const top = r.bottom + 8 + h <= vh - 8 ? r.bottom + 8 : Math.max(8, r.top - 8 - h);
      b.style.left = left + 'px'; b.style.top = top + 'px';
    };
    HUD.tipHide = hide;
    HUD.tipToggle = (a) => { if (anchor === a) hide(); else show(a); };
    const hover = matchMedia('(hover: hover) and (pointer: fine)');
    document.addEventListener('mouseover', (e) => {
      if (!hover.matches) return;
      const a = e.target.closest && e.target.closest('[data-sk]');
      if (!a || a === anchor) return;
      clearTimeout(timer); timer = setTimeout(() => show(a), 250);
    });
    document.addEventListener('mouseout', (e) => {
      if (!hover.matches) return;
      const a = e.target.closest && e.target.closest('[data-sk]');
      if (a && !(e.relatedTarget && a.contains(e.relatedTarget))) { clearTimeout(timer); if (anchor === a && !a.matches('.tip-btn')) hide(); }
    });
    document.addEventListener('focusin', (e) => {
      const a = e.target.closest && e.target.closest('[data-sk]');
      let kb = false; try { kb = e.target.matches(':focus-visible'); } catch (x) { /* ignore */ }
      if (a && kb && !a.matches('.tip-btn') && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) show(a);
    });
    document.addEventListener('focusout', (e) => { if (anchor && e.target.closest && e.target.closest('[data-sk]') === anchor && !anchor.matches('.tip-btn')) hide(); });
    // press and hold on touch screens
    document.addEventListener('touchstart', (e) => {
      const a = e.target.closest && e.target.closest('[data-sk]');
      pressed = false; clearTimeout(timer);
      if (!a || a.matches('.tip-btn')) return;
      timer = setTimeout(() => { pressed = true; swallow = Date.now(); show(a); if (navigator.vibrate) try { navigator.vibrate(8); } catch (x) { /* ignore */ } }, 450);
    }, { passive: true });
    document.addEventListener('touchmove', () => { if (!pressed) clearTimeout(timer); }, { passive: true });
    document.addEventListener('touchend', () => { if (!pressed) clearTimeout(timer); }, { passive: true });
    document.addEventListener('contextmenu', (e) => { if (e.target.closest && e.target.closest('[data-sk]') && Date.now() - swallow < 1500) e.preventDefault(); });
    // the tap that ends a press-and-hold must not also press the button underneath
    document.addEventListener('click', (e) => {
      if (pressed && Date.now() - swallow < 1500) { pressed = false; e.preventDefault(); e.stopPropagation(); return; }
      if (anchor && !(e.target.closest && e.target.closest('.tip-btn')) && !(box && box.contains(e.target))) hide();
    }, true);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && anchor) hide(); }, true);
    addEventListener('scroll', () => { if (anchor) hide(); }, true);
    addEventListener('resize', hide);
  })();
})(window);
