/* Crawler HUD — a Mob's attack, aimed at this crawler by the GM (hud-v63).
 * The GM picks who gets attacked; the attack arrives with its Difficulty and its damage already rolled. The player
 * Evades (one Action covers every attack that round, RfS p.32) or takes it. A failed Evade puts the damage on the
 * sheet by itself, with the Major and Critical Fail extras (RfS p.31), once the player closes the result: until then
 * an AI Favor reroll or an ally's Intervene can still save them. gifts.js shows the alert; rolls.js rolls.
 */
(function (root) {
  'use strict';
  const HUD = root.HUD; const Store = root.Store; const R = root.Rules;
  const { esc } = HUD; const M = HUD.modal;
  const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const GOOD = ['crit', 'amazing', 'success'];
  const combatOf = (ch) => (ch.combat = ch.combat || { on: false, round: 1, acts: 2, attacks: 0, wimpy: {} });
  const has = (p) => p && p.dmg != null && p.dmg !== '';
  const A = HUD.attack = { busy: '', later: new Set() };
  const waiting = () => Store.waitingGifts().filter((e) => e.kind === 'mobatk');
  A.find = (id) => Store.gifts.find((g) => g.id === id);
  A.from = (p) => String((p && p.from) || 'A Mob').slice(0, 80);
  const debuff = (p) => { const d = p && p.debuff ? R.debuffDef(p.debuff) : null; return d ? d.n : ''; };

  /* The Mob's picture (hud-v65): fetched once from the campaign, only when that Mob attacks. Only real image data is shown. */
  const PICS = new Map();
  A.pic = (p) => {
    if (!p || !p.pic || !Store.sb || !Store.campaign) return ''; const id = `${p.pic}@${p.picV || 0}`;
    if (PICS.has(id)) return PICS.get(id);
    PICS.set(id, '');
    Promise.resolve(Store.sb.from('mob_pics').select('data').eq('campaign_id', Store.campaign.id).eq('key', String(p.pic))).then(({ data, error }) => {
      const d = !error && data && data[0] ? String(data[0].data || '') : '';
      if (!/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(d)) { if (error) PICS.delete(id); return; }
      PICS.set(id, d);
      document.querySelectorAll('[data-pic]').forEach((e) => { if (e.dataset.pic === id) e.innerHTML = `<img src="${d}" alt="">`; });
    }).catch(() => PICS.delete(id));
    return '';
  };
  A.picHTML = (p, cls) => { if (!p || !p.pic) return ''; const d = A.pic(p); return `<div class="${cls}" data-pic="${esc(`${p.pic}@${p.picV || 0}`)}">${d ? `<img src="${d}" alt="">` : ''}</div>`; };

  /* What this attack does to this crawler: the rolled damage, the extras from a bad Evade, DR and gear, whole slots */
  A.outcome = (ch, p, degK) => {
    const evaded = GOOD.includes(degK);
    if (!has(p)) return { evaded, none: true, slots: 0, raw: 0 };
    let raw = Math.max(0, Math.floor(num(p.dmg))); const why = [];
    if (evaded && !p.area) return { evaded, slots: 0, raw: 0, dmg: 0 };
    if (evaded) { raw = Math.floor(raw / 2); why.push('halved for your Evade'); }
    if (degK === 'major') { const f = num(ch.floor, 1) || 1; raw += f; why.push(`+${f} for a Major Fail`); }
    if (degK === 'fumble') { raw *= 2; why.push('doubled for a Critical Fail'); }
    const o = { type: p.type || '', area: !!p.area, ignoreDR: !!p.ap };
    const r = R.resolveDamage(ch, raw, o);
    return { evaded, raw, o, why, slots: r.slots, dmg: r.dmg, steps: r.steps, dying: r.dying, left: R.slotsLeft(ch), injury: degK === 'fumble' ? 'Major Injury' : degK === 'major' ? 'Minor Injury' : '' };
  };
  A.line = (ch, p, degK) => {
    const x = A.outcome(ch, p, degK);
    const db = debuff(p) && !x.evaded ? ` You’re also ${debuff(p)}.` : '';
    if (x.none) return x.evaded ? 'It misses you.' : db ? `It hits.${db}` : 'It hits. Your GM tells you what it does.';
    if (x.evaded && !p.area) return 'It misses you. No damage.';
    const t = p.type ? ` ${p.type}` : '';
    const start = `${num(p.dmg)}${t} damage${x.why.length ? `, ${x.why.join(', ')}: ${x.raw}` : ''}.`;
    const mid = x.steps.length > 1 ? ` ${x.steps.slice(1).join(', ')}.` : '';
    if (!x.left) return `${start}${mid} You’re Dying: this takes 1 round off your countdown.${db}`;
    return `${start}${mid} ${x.slots ? `You lose ${plural(x.slots, 'slot')}: Health ${x.left} → ${x.left - x.slots}/10.` : 'Less than one slot gets through, so you lose nothing.'}${x.dying ? ' You’ll be Dying.' : ''}${x.injury ? ` ${x.injury} after the fight.` : ''}${db}`;
  };

  /* The alert. Returns what gifts.js prints. */
  A.describe = (ch, ev) => {
    const p = ev.payload || {}; const cb = combatOf(ch); const on = !!cb.on;
    const failed = ch.atkFail && ch.atkFail.id === ev.id ? ch.atkFail : null;
    if (failed) return { type: 'Attack', title: 'You’re hit', pic: A.picHTML(p, 'gp-pic'), name: A.from(p), text: A.line(ch, p, failed.k), lines: [], tone: 'bad', buttons: [['hit', 'Take it', 'attack']] };
    const free = on && cb.evaded; const acts = on ? num(cb.acts) : 2;
    const stuck = R.hasDebuff(ch, 'Dying') ? 'You’re Dying, so you can’t Evade.' : R.hasDebuff(ch, 'Paralyzed') ? 'You’re Paralyzed, so you can’t Evade.' : '';
    const favor = !free && acts < 1 && num(ch.aiFavor) > 0 && !cb.favorUsed;
    const can = !stuck && (free || acts > 0 || favor);
    const lines = (p.atk ? [`Attack: <b>${esc(String(p.atk).slice(0, 80))}</b>`] : []).concat([`Evade Difficulty: <b>${num(p.toHit, 10)}</b>`]);
    if (p.area) lines.push('Area attack: a good Evade halves the damage.'); // the damage itself stays the GM's secret until it lands
    lines.push(stuck || (free ? 'You’re already Evading this round, so this roll is free.' : acts > 0 ? `Evading uses 1 Action. You have ${acts}.` : favor ? 'No Actions left. 1 AI Favor buys one more.' : 'No Actions left this round.'));
    return { type: 'Attack', title: 'Incoming!', pic: A.picHTML(p, 'gp-pic'), name: `${A.from(p)} attacks`, text: '', lines, tone: 'bad',
      buttons: [can ? ['evade', free ? 'Evade: free this round' : favor ? 'Evade: 1 AI Favor' : 'Evade: 1 Action', 'primary'] : null, ['take', can ? 'Don’t Evade: get hit' : 'Get hit', can ? '' : 'attack']].filter(Boolean),
      links: [on ? ['round', 'It’s a new round'] : null, ['later', 'Do something else first'], ['other', 'I avoided it another way']].filter(Boolean) };
  };

  const show = (ev) => { if (HUD.state.charId !== ev.character_id || HUD.state.view === 'home') HUD.openCrawler(ev.character_id); HUD.state.mode = 'combat'; };
  const fight = (ch) => { const cb = combatOf(ch); if (!cb.on) { Object.assign(cb, { on: true, round: 1, acts: 2, attacks: 0, wimpy: {}, evaded: false, favorUsed: false }); R.newScene(ch); ch.advNext = null; } return cb; };

  A.press = async (k, id) => {
    const ev = A.find(id); if (!ev) return; const ch = Store.get(ev.character_id); if (!ch) return; const p = ev.payload || {};
    if (k === 'later') { A.later.add(id); HUD.showGifts(); return; }
    A.later.delete(id); show(ev); const cb = fight(ch);
    if (k === 'round') { HUD.sheetActions['cb-endround'](); return; } // the alert comes back when that screen closes
    if (k === 'take') { await A.settle(ev, { k: 'none' }); return; }
    if (k === 'hit') { await A.settle(ev, Object.assign({}, ch.atkFail)); return; }
    if (k === 'other') { await A.settle(ev, { k: 'success', other: true }); return; }
    // Evade: one Action, once a round, however many attacks are coming
    if (!cb.evaded && num(cb.acts) < 1 && num(ch.aiFavor) > 0 && !cb.favorUsed) { ch.aiFavor -= 1; cb.acts = 1; cb.favorUsed = true; R.log(ch, 'Spent AI Favor for an extra Action.'); }
    if (!HUD.spendEvade(ch)) { Store.save(ch); HUD.render(); HUD.showGifts(); return; }
    HUD.rollEvade({ id: ev.id, toHit: num(p.toHit, 10), from: A.from(p) });
  };

  /* The Evade result on screen (rolls.js): remember a hit, so closing or reloading the app can't undo it */
  A.rolled = (id, deg, total, dc) => {
    const ev = A.find(id); if (!ev) return; const ch = Store.get(ev.character_id); if (!ch) return;
    const next = deg && !GOOD.includes(deg.k) ? { id, k: deg.k, total, dc } : null;
    if (JSON.stringify(ch.atkFail || null) !== JSON.stringify(next)) { ch.atkFail = next; Store.save(ch); }
  };
  A.closed = (id, deg, total, dc) => { const ev = A.find(id); if (ev && deg) A.settle(ev, { k: deg.k, total, dc }); };

  /* Final: the damage goes on the sheet and the GM's console hears how it went */
  A.settle = async (ev, res) => {
    if (A.busy) return; A.busy = ev.id; const p = ev.payload || {}; let r = null; let dmgR = null;
    try {
      r = await Store.acceptGift(ev.id, (ch) => {
        const x = A.outcome(ch, p, res.k); let msg;
        if (res.other) msg = `${A.from(p)}: avoided another way.`;
        else {
          const line = A.line(ch, p, res.k);
          if (!x.none && (!x.evaded || p.area)) {
            dmgR = R.applyDamage(ch, x.raw, x.o);
            if (x.injury) ch.pendingInj = (ch.pendingInj || []).concat(x.injury);
          }
          if (!x.evaded && debuff(p)) R.addDebuff(ch, debuff(p), `From ${A.from(p)}`);
          msg = `${A.from(p)}${p.atk ? ` (${String(p.atk).slice(0, 80)})` : ''}: ${res.total != null ? `Evade ${res.total} vs ${res.dc}. ` : res.k === 'none' ? 'You didn’t Evade. ' : ''}${line}`;
        }
        ch.atkFail = null;
        ch.atkLog = [{ id: ev.id, t: Date.now(), r: res.other ? 'other' : x.evaded ? 'evaded' : 'hit', k: res.k, total: res.total, dc: res.dc, dmg: x.dmg || 0, slots: dmgR ? dmgR.slots : 0, left: R.slotsLeft(ch), none: !!x.none && !debuff(p), deb: !x.evaded && !res.other ? debuff(p) : '' }].concat(ch.atkLog || []).slice(0, 20);
        ch.gmSeen = [ev.id].concat(ch.gmSeen || []).slice(0, 80);
        ch.gmFeed = [{ id: ev.id, t: Date.now(), kind: 'mobatk', title: x.evaded ? 'Attack avoided' : 'Hit', msg, bad: !x.evaded }].concat(Array.isArray(ch.gmFeed) ? ch.gmFeed : []).slice(0, 30);
        R.log(ch, msg);
        return { title: '', msg, evaded: x.evaded, none: x.none, deb: !x.evaded && !res.other ? debuff(p) : '' };
      });
    } catch (e) { console.error(e); }
    A.busy = '';
    if (r && r.gone) HUD.toast('Your GM took that attack back.', { title: 'Never mind' });
    else if (r && r.out) {
      HUD.render(); const ch = Store.get(r.id);
      if (dmgR && dmgR.nowDying) HUD.toast(`You’re at 0% and Dying. ${R.mod(ch, 'con')} rounds to get healed.`, { title: 'Dying', kind: 'bad', ms: 7000 });
      else if (dmgR && dmgR.dyingTick != null) HUD.toast(`Dying countdown: ${dmgR.dyingTick} left.`, { title: 'Still dying', kind: 'bad' });
      else if (dmgR) HUD.toast(dmgR.slots ? `Lost ${plural(dmgR.slots, 'slot')}. ${R.slotsLeft(ch)}/10 left.` : 'No slots lost.', { title: 'Damage', kind: dmgR.slots ? 'bad' : '' });
      else if (r.out.deb) HUD.toast(`You’re ${esc(r.out.deb)}.`, { title: 'Hit', kind: 'bad' });
      else HUD.toast(r.out.none && !r.out.evaded ? 'Your GM tells you what it does.' : 'It missed you.', { title: r.out.evaded ? 'Avoided' : 'Hit' });
    }
    setTimeout(HUD.showGifts, 80);
  };

  /* Put off for now (a Heal, a Taunt, a Block…): a bar stays until the attack is dealt with */
  A.bar = () => {
    let b = document.getElementById('atk-bar'); const w = waiting().filter((e) => A.later.has(e.id));
    if (!w.length) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'atk-bar'; b.setAttribute('role', 'status'); document.body.appendChild(b); b.addEventListener('click', (e) => { if (e.target.closest('button')) { A.later.clear(); HUD.showGifts(); } }); }
    const p = w[0].payload || {};
    b.innerHTML = `<span><b>${w.length > 1 ? `${w.length} attacks` : `${esc(A.from(p))} attacks`}</b> waiting on you</span><button class="btn small attack">Answer</button>`;
  };
  void M;
})(window);
