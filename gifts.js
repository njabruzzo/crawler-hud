/* Crawler HUD — what the GM awards waits in a full-screen alert until the player closes it (hud-v58).
 * Closing the alert is what delivers it: only then does the award change the sheet and the GM's Log say "Received".
 * Store.gifts holds what's waiting. Things done TO a crawler (damage, a Debuff, combat, the clock) still land at once.
 */
(function (root) {
  'use strict';
  const HUD = root.HUD; const Store = root.Store; const R = root.Rules;
  const { esc } = HUD; const M = HUD.modal || HUD.M;
  const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
  const ic = (k) => (HUD.icon && HUD.icon[k]) || '';
  const n0 = (v) => Math.max(0, Math.floor(num(v)));
  const boxN = (p) => `${p.tier} ${p.type === 'Other' ? (String(p.custom || '').trim() || 'Mystery') : p.type || 'Adventurer'} Box`;
  const ch = (g) => Store.get(g.character_id);
  let busy = false;
  const safe = () => HUD.state.mode === 'saferoom'; // boxes are opened in a saferoom (Atlas p.23)

  /* What the alert says: { type, title, name, text, lines:[html], ok, open, tone } */
  function describe(c, ev) {
    const p = ev.payload || {}; const step = (l, a, b) => `${l}: ${a} → <b>${b}</b>`;
    switch (ev.kind) {
      case 'level': { const n = Math.max(1, n0(p.n)); return { type: 'Level', title: 'Level up!', name: `+${n} Level${n === 1 ? '' : 's'}`, text: p.why || '', lines: [step('Crawler Level', num(c.level, 1), num(c.level, 1) + n)] }; }
      case 'favor': { const n = Math.max(1, n0(p.n)); return { type: 'AI Favor', title: 'I like you', name: `+${n} AI Favor`, text: p.why || '', lines: [step('AI Favor', num(c.aiFavor), num(c.aiFavor) + n)] }; }
      case 'gold': return { type: 'Gold', title: 'Gold!', name: `+${n0(p.n).toLocaleString('en-US')} gold`, lines: [step('Gold', num(c.gold).toLocaleString('en-US'), (num(c.gold) + n0(p.n)).toLocaleString('en-US'))] };
      case 'popularity': return { type: 'Popularity', title: 'They love you', name: `+${n0(p.n)} Popularity`, lines: [step('Popularity', num(c.popularity), num(c.popularity) + n0(p.n))] };
      case 'heal': { const have = R.slotsLeft(c); return { type: 'Healing', title: 'Healed', name: `+${Math.max(1, n0(p.slots))} Health Bar slot${Math.max(1, n0(p.slots)) === 1 ? '' : 's'}`, lines: [`You have ${have} of ${R.HB_SLOTS} slots now.`] }; }
      case 'undebuff': return { type: 'Debuff', title: 'Feeling better', name: `${p.n} ends`, lines: [] };
      case 'box': return { type: 'Loot box', title: 'Reward!', name: boxN(p), box: p.tier, lines: [safe() ? 'Goes to Gear › Loot boxes.' : 'Goes to Gear › Loot boxes. Open it in a saferoom.'], open: safe() };
      case 'item': { const K = root.LootKit; const spec = p.eq || p.g || p.u || p.bx || p.o; const q = Math.max(1, n0(p.qty || 1));
        return { type: 'Item', title: 'New item!', name: spec && K && K.label ? K.label(p) : `${q > 1 ? q + ' × ' : ''}${p.n || 'Item'}`, text: spec ? '' : p.notes || '', lines: ['Goes to your gear.'] }; }
      case 'achievement': {
        const K = root.LootKit; const it = p.item && typeof p.item === 'object' ? p.item : null; const spec = it && (it.eq || it.g || it.u || it.bx || it.o); const L = [];
        if (n0(p.favor)) L.push(step('AI Favor', num(c.aiFavor), num(c.aiFavor) + n0(p.favor)));
        if (n0(p.gold)) L.push(step('Gold', num(c.gold).toLocaleString('en-US'), (num(c.gold) + n0(p.gold)).toLocaleString('en-US')));
        if (n0(p.slots)) L.push(`Heals <b>${n0(p.slots)} Health Bar slot${n0(p.slots) === 1 ? '' : 's'}</b>. You have ${R.slotsLeft(c)} of ${R.HB_SLOTS} now.`);
        if (it) L.push(`Item: <b>${esc((spec && K && K.label ? K.label(it) : '') || it.n || 'Item')}</b>${(() => { const b = it.eq && root.Equipment && root.Equipment.byId(it.eq); const t = b ? b.rule : it.notes; return t ? `. ${esc(t)}` : ''; })()}`);
        if (p.perk) L.push(`<b>${esc(p.perk)}</b>`);
        if (p.tier) L.push(`Loot box: <b>${esc(boxN(p))}</b>${safe() ? '' : '. Open it in a saferoom.'}`);
        const any = L.length > 0;
        return { type: 'Achievement', title: 'New achievement!', name: p.name || 'Achievement', why: p.why || '', text: p.text || '', box: p.tier || '', lines: any ? L : ['Reward: bragging rights.'], ok: any ? '' : 'Got it', open: !!p.tier && safe() };
      }
      case 'quest': { const done = p.status === 'done'; const bad = p.status === 'failed';
        return { type: 'Quest', title: done ? 'Quest complete!' : bad ? 'Quest failed' : p.reopen ? 'Quest reopened' : 'New Quest!', name: p.title || 'Quest', text: done || bad ? '' : p.text || '', tone: bad ? 'fix' : '',
          lines: (p.reward && !bad ? [`Reward: <b>${esc(p.reward)}</b>`] : []).concat(done || bad ? [] : ['Kept on your Party screen, under Quests.']), ok: done || bad ? 'Close' : 'Accept Quest' }; }
      default: return { type: 'Message', title: p.title || 'From your GM', name: '', text: p.text || '', tone: 'fix', lines: [], ok: 'Close' };
    }
  }

  const el = () => {
    let d = document.getElementById('gift-pop');
    if (!d) {
      d = document.createElement('dialog'); d.id = 'gift-pop'; d.className = 'lvl-pop gift-pop';
      d.setAttribute('aria-labelledby', 'gp-title');
      d.addEventListener('cancel', (e) => { e.preventDefault(); accept(false); }); // Escape closes it, like the X
      d.addEventListener('click', (e) => { const a = e.target.closest('[data-atk]'); if (a) { e.stopPropagation(); const id = d.dataset.ev; shut(); HUD.attack.press(a.dataset.atk, id); return; } const b = e.target.closest('[data-gift]'); if (b) { e.stopPropagation(); accept(b.dataset.gift === 'open'); } });
      document.body.appendChild(d);
    }
    return d;
  };
  const isOpen = (id) => { const d = document.getElementById(id); return !!(d && d.open); };
  const shut = () => { const d = document.getElementById('gift-pop'); if (d) { if (d.open) d.close(); d.dataset.ev = ''; d.innerHTML = ''; } };

  /* Show the first award waiting. An open screen (a roll, a level up) is finished first. */
  HUD.showGifts = () => {
    if (busy) return;
    const A = HUD.attack; if (A) { A.bar(); if (A.busy) return; }
    // An attack comes before awards; one the player put off waits in its bar
    const all = Store.waitingGifts().filter((x) => !(A && A.later.has(x.id))); const d = el();
    const list = all.filter((x) => x.kind === 'mobatk').concat(all.filter((x) => x.kind !== 'mobatk'));
    if (!list.length) { shut(); return; }
    if (!d.open && (isOpen('modal') || isOpen('lvl-pop'))) return; // the close listener below tries again
    const g = list.find((x) => x.id === d.dataset.ev) || list[0];
    if (d.open && d.dataset.ev === g.id) { const c = d.querySelector('.gp-n'); if (c) c.textContent = list.length > 1 ? `1 of ${list.length}` : ''; return; }
    const c = ch(g); const atk = g.kind === 'mobatk' && A; const v = atk ? A.describe(c, g) : describe(c, g); const mine = Object.keys(Store.chars).length > 1 || HUD.state.charId !== c.id;
    d.dataset.ev = g.id; d.classList.toggle('fix', v.tone === 'fix'); d.classList.toggle('bad', v.tone === 'bad');
    d.innerHTML = `${v.tone ? '' : '<div class="lp-raybox" aria-hidden="true"><div class="lp-rays"></div></div>'}
      ${atk ? '' : '<button class="gp-x" data-gift="ok" aria-label="Close">×</button>'}<span class="gp-n">${list.length > 1 ? `1 of ${list.length}` : ''}</span>
      <div class="lp-in">${v.pic || ''}<p class="lp-type lvl">${ic(atk ? 'swords' : 'trophy')}${esc(v.type)}</p><p class="lp-kick">System message${mine ? ` • ${esc(c.name || 'Crawler')}` : ''}</p>
        <h2 class="lp-title${v.tone === 'fix' ? ' fix' : ''}" id="gp-title">${esc(v.title)}</h2>
        ${v.name ? `<p class="gp-name">${esc(v.name)}</p>` : ''}${v.why ? `<p class="gp-why">${esc(v.why)}</p>` : ''}${v.text ? `<p class="gp-text">${esc(v.text).replace(/\n/g, '<br>')}</p>` : ''}
        ${v.lines.length ? `<ul class="lp-got">${v.lines.map((l) => `<li>${l}</li>`).join('')}</ul>` : ''}</div>
      <div class="lp-foot">${atk ? v.buttons.map(([k, t, cls], i) => `<button class="btn ${cls}" data-atk="${k}" ${i ? '' : 'autofocus'}>${esc(t)}</button>`).join('') + (v.links ? `<div class="gp-links">${v.links.map(([k, t]) => `<button class="linkish" data-atk="${k}">${esc(t)}</button>`).join('')}</div>` : '') : ''}${v.open ? '<button class="btn" data-gift="open">Take it and open it</button>' : ''}${atk ? '' : `<button class="btn primary" data-gift="ok" autofocus>${esc(v.ok || 'Take it')}</button>`}</div>`;
    if (!d.open) { try { d.showModal(); } catch (e) { d.setAttribute('open', ''); } }
    d.scrollTop = 0;
    if (navigator.vibrate) { try { navigator.vibrate([40, 60, 90]); } catch (e) { /* not supported */ } }
  };

  async function accept(open) {
    const d = el(); const id = d.dataset.ev; if (busy || !id) return;
    if (HUD.attack && (HUD.attack.find(id) || {}).kind === 'mobatk') return; // an attack needs an answer
    busy = true; d.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    let r = null;
    try { r = await Store.acceptGift(id); } catch (e) { console.error(e); }
    shut(); busy = false;
    if (r && r.gone) HUD.toast('Your GM took that one back.', { title: 'Never mind' });
    else if (r && r.out) {
      HUD.render();
      if (!['level', 'note', 'quest'].includes(r.kind)) HUD.toast(esc(r.out.toast || r.out.msg), { title: 'Added to your sheet', ms: 5000 });
      if (open && r.out.boxId && HUD.openSentBox) HUD.openSentBox(r.id, r.out.boxId);
      if (HUD.checkLevelPop) HUD.checkLevelPop();
    }
    setTimeout(HUD.showGifts, 80);
  }

  // A dialog's close event doesn't bubble, so listen on the way down: when another screen closes, the next award can show
  document.addEventListener('close', (e) => { if (e.target.id === 'modal' || e.target.id === 'lvl-pop') setTimeout(HUD.showGifts, 120); }, true);
  Store.on((evt) => { if (evt === 'gifts') HUD.showGifts(); });
})(window);
