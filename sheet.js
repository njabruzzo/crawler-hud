/* Crawler HUD — the HUD shell (vitals, screens, Hotlist) and the Crawler sheet: Stats, Skills, Gear, Story, Party. */
(function (root) {
  'use strict';
  const HUD = root.HUD;
  const { esc, sign, icon } = HUD;
  const R = root.Rules;
  const D = root.DCC;

  const S = HUD.sheet = { ui: { expanded: {}, effect: {}, dc: '' } };
  const cur = () => HUD.Store.get(HUD.state.charId);
  const commit = (ch, msg, opts) => { if (msg) R.log(ch, msg); HUD.Store.save(ch, opts); HUD.render(); };
  S.commit = commit;

  // ---------- path binding: "story.notes", "stats.str.un", "skills.@<id>.notes" ----------
  function walk(obj, path, create) {
    const parts = path.split('.');
    let o = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      const p = parts[i];
      if (p.startsWith('@')) o = (o || []).find((x) => x && x.id === p.slice(1));
      else { if (o[p] == null && create) o[p] = {}; o = o[p]; }
      if (o == null) return null;
    }
    return { o, k: parts[parts.length - 1] };
  }
  S.setPath = (obj, path, v) => { const w = walk(obj, path, true); if (w) w.o[w.k] = v; };

  // ---------- the HUD shell: five screens that follow the flow of play ----------
  const SUBTABS = [
    { k: 'status', label: 'Stats' }, { k: 'skills', label: 'Skills' }, { k: 'gear', label: 'Gear' }, { k: 'story', label: 'Story' },
  ];
  // Atlas p.6: the Health Bar is green above 66%, yellow to 33%, red below
  const hpColor = (pct) => (pct > 66 ? 'var(--green)' : pct > 33 ? 'var(--amber)' : 'var(--red-hi)');
  S.hpColor = hpColor;

  S.view = function () {
    const ch = cur();
    if (!ch) return '';
    const mode = HUD.state.mode || 'crawler';
    const cb = ch.combat || {};
    const tab = SUBTABS.some((t) => t.k === HUD.state.tab) ? HUD.state.tab : 'status';
    let body;
    if (mode !== 'party') HUD.state.feedSeen = null; // "New" in From your GM lasts until the player leaves the Party screen
    if (mode === 'explore') body = HUD.viewExplore(ch);
    else if (mode === 'combat') body = HUD.viewCombat(ch);
    else if (mode === 'saferoom') body = HUD.viewSaferoom(ch);
    else if (mode === 'party') body = tParty(ch);
    else body = `<nav class="subtabs" aria-label="Crawler sheet">${SUBTABS.map((t) => { const nb = t.k === 'gear' && HUD.boxes ? HUD.boxes(ch).reduce((a, b) => a + (+b.qty || 1), 0) : 0;
      return `<button data-act="sub" data-tab="${t.k}" ${t.k === tab ? 'aria-current="page"' : ''}${nb ? ` aria-label="${t.label}, ${nb} unopened loot box${nb === 1 ? '' : 'es'}"` : ''}>${t.label}${nb ? `<i class="sub-badge" aria-hidden="true">${nb}</i>` : ''}</button>`; }).join('')}</nav>
      <div id="tab-${tab}">${({ status: tStatus, skills: tSkills, gear: tGear, story: tStory })[tab](ch)}</div>`;
    return `<div class="hud-shell mode-${mode}">
      <nav class="hud-rail" aria-label="Screens">
        <div class="rail-mark" aria-hidden="true"><span>Crawler</span><b>HUD</b></div>
        ${HUD.MODES.map((m) => { const unread = m.k === 'party' && mode !== 'party' && HUD.feedUnread ? HUD.feedUnread(ch) : 0;
          return `<button data-act="mode" data-mode="${m.k}" class="rail-btn rb-${m.k}${m.k === 'combat' && cb.on ? ' live' : ''}" ${m.k === mode ? 'aria-current="page"' : ''}${unread ? ` aria-label="${m.label}, ${unread} new from your GM"` : ''}>${icon[m.ic]}<span>${m.label}</span>${m.k === 'combat' && cb.on ? `<i class="badge">R${cb.round}</i>` : ''}${unread ? `<i class="badge gm-badge" aria-hidden="true">${unread > 9 ? '9+' : unread}</i>` : ''}</button>`; }).join('')}
        <button class="rail-btn rail-home" data-act="go-home">${icon.back}<span>Crawlers</span></button>
      </nav>
      ${vitalsHTML(ch)}
      <main class="hud-main" id="main">
        ${modeTitle(ch, mode, tab)}
        ${body}
      </main>
      <aside class="hud-side" aria-label="Quick reference">${sideHTML(ch)}</aside>
      <nav class="hud-hot" aria-label="Hotlist">${hotlistHTML(ch)}</nav>
    </div>`;
  };

  function modeTitle(ch, mode, tab) {
    const cb = ch.combat || {};
    const m = HUD.MODES.find((x) => x.k === mode);
    const St = HUD.Store;
    const sub = {
      explore: `${HUD.floorTag(ch.floor)} ${ch.location ? esc(ch.location) : esc((HUD.FLOOR_NAMES || [])[Math.min(8, +ch.floor || 1) - 1] || 'Out in the dungeon')}`,
      combat: cb.on ? `Round ${cb.round} • ${cb.acts} Action${cb.acts === 1 ? '' : 's'} left` : 'Waiting for a fight',
      saferoom: `${HUD.floorTag(ch.floor)} Rest up and get stronger`,
      crawler: `${HUD.lvlTag(ch.level)} ${esc([ch.race, ch.cls].filter(Boolean).join(' ') || 'Crawler')}`,
      party: St.campaign ? esc(St.campaign.name) : 'Your party',
    }[mode];
    const act = mode === 'explore' ? `<button class="btn small" data-act="edit-location">${icon.pin} Where</button>`
      : mode === 'crawler' ? `<button class="btn small" data-act="edit-basics">${icon.pencil} Edit</button>` : '';
    return `<header class="mode-title mt-${mode}"><span class="mt-ic">${icon[m.ic]}</span><div class="mt-txt"><h1>${m.label}</h1><p>${sub}</p></div>${act}</header>`;
  }

  // The Health Bar, drawn like the paper sheet: 10 slots, each holding your Con Mod (C&C p.15, RfS p.41)
  S.hpSegs = (ch, opt = {}) => {
    const left = R.slotsLeft(ch); const sv = R.slotValue(ch); const lose = opt.lose || 0;
    return Array.from({ length: 10 }, (_, i) => {
      const lost = i >= left; const going = !lost && i >= left - lose;
      const tag = opt.static ? 'span' : 'button';
      return `<${tag} class="${lost ? 'lost' : ''}${going ? ' going' : ''}" ${opt.static ? '' : `data-act="hb-slot" data-i="${i}" aria-label="Slot ${i + 1}${lost ? ', lost' : ''}. Tap to set Health to ${lost ? i + 1 : i} slots"`}><i>${sv}</i></${tag}>`;
    }).join('');
  };
  function vitalsHTML(ch) {
    const left = R.slotsLeft(ch); const pct = left * 10; const sv = R.slotValue(ch);
    const max = R.maxMana(ch); const m = R.mana(ch);
    const dying = (ch.debuffs || []).find((d) => d.n === 'Dying');
    const segs = S.hpSegs(ch);
    const debuffs = ch.debuffs || [];
    const fresh = ch.levelNews && !ch.levelNews.seen; // a new Level not looked at yet: the badge glows
    return `<header class="hud-vitals panel ${debuffs.length ? 'has-st' : ''}" aria-label="Vitals and attributes">
      <button class="portrait-btn v-pic" data-act="portrait" aria-label="Change portrait">${HUD.portrait(ch.portrait, ch.isAnimal)}</button>
      <div class="v-id"><span class="vn">${esc(ch.name || 'Crawler')}</span><span class="vl"><button class="lvl-btn${fresh ? ' new' : ''}" data-act="level-up" aria-label="Crawler Level ${ch.level}${fresh ? `, up from ${ch.levelNews.from}` : ''}${HUD.levelPending && HUD.levelPending(ch) ? ', something is waiting' : ''}: open Level up">${icon.trophy}<span class="tg-k">Level</span><b>${ch.level}</b>${fresh ? '<span class="lvl-up" aria-hidden="true">▲</span>' : ''}${HUD.levelPending && HUD.levelPending(ch) ? '<i class="lvl-dot" aria-hidden="true"></i>' : ''}</button><button class="floor-btn" data-act="lvf-help" aria-label="Dungeon Floor ${ch.floor}: how Floor and Level differ">${icon.stairs}<span class="tg-k">Floor</span><b>${ch.floor}</b></button>${+ch.aiFavor ? `<span class="fav">${icon.star}${ch.aiFavor}</span>` : ''}</span></div>
      <div class="vit hp v-hp" role="group" aria-label="Health ${left} of 10 slots, ${pct}%. You lose 1 slot per ${sv} damage after DR.">
        <div class="vit-top"><button class="vt-label vt-help" data-act="hp-help" aria-label="How Health works">Health <span aria-hidden="true">?</span></button><span class="vt-val ${dying ? 'bad' : ''}">${dying ? 'DYING' : `${left}<small>/10</small>`}</span></div>
        <div class="hpbar ${dying ? 'dying' : ''} ${left <= 3 ? 'low' : ''}" style="--hpc:${hpColor(pct)}">${segs}</div>
        <div class="vt-foot"><span>${dying ? `${dying.rounds} round${dying.rounds === 1 ? '' : 's'} to live` : `${pct}% • ${R.healthLeft(ch)} of ${R.healthTotal(ch)} Health`}</span><span>1 slot per ${sv} dmg</span></div>
      </div>
      <div class="vit mp v-mp" data-act="mana-edit">
        <div class="vit-top"><span class="vt-label">Mana</span><span class="vt-val">${m}<small>/${max}</small></span></div>
        <button class="mpbar" data-act="mana-edit" aria-label="Mana ${m} of ${max}, adjust"><i style="width:calc(${max ? (m / max) * 100 : 0}% - 4px)"></i></button>
        <div class="vt-foot"><span>Max = Int ${R.enhanced(ch, 'int')}</span></div>
      </div>
      <div class="v-acts">
        <button class="vbtn dmg" data-act="dmg" aria-label="Take damage">${icon.blade}<span>Damage</span></button>
        <button class="vbtn heal" data-act="heal" aria-label="Heal">${icon.cross}<span>Heal</span></button>
      </div>
      <button class="icon-btn v-menu" data-act="menu" aria-label="Crawler options">${icon.menu}</button>
      <div class="v-attr" role="group" aria-label="Attributes">
        ${D.STATS.map((st) => { const en = R.enhanced(ch, st.k); const un = R.unenhanced(ch, st.k); return `<button class="attr-cell ${en !== un ? 'buffed' : ''}" data-act="roll-stat" data-k="${st.k}" aria-label="${st.name} ${en}, mod ${sign(R.mod(ch, st.k))}. Roll a ${st.name} check" title="${st.name} ${en}${en !== un ? ` (base ${un})` : ''}: roll a Stat Check">
          <span class="ak">${st.k.toUpperCase()}</span><b>${sign(R.mod(ch, st.k))}</b><small>${en}</small></button>`; }).join('')}
        <span class="attr-sep" aria-hidden="true"></span>
        <button class="attr-cell der" data-act="evade" aria-label="Evade ${sign(R.evadeBonus(ch))}. Roll Evade"><span class="ak">Evade</span><b>${sign(R.evadeBonus(ch))}</b></button>
        <button class="attr-cell der" data-act="edit-defense" aria-label="Damage Resistance ${R.drTotal(ch)}"><span class="ak">DR</span><b>${R.drTotal(ch)}</b></button>
        <button class="attr-cell der" data-act="edit-defense" aria-label="Move ${R.move(ch)} feet"><span class="ak">Move</span><b>${R.move(ch)}</b></button>
      </div>
      ${debuffs.length ? `<div class="vit-status v-st">${debuffs.map((d) => `<button class="chip debuff" data-act="debuff-info" data-n="${esc(d.n)}">${esc(d.n)}${d.n === 'Dying' ? ` <span class="n">${d.rounds}</span>` : d.count > 1 ? ` <span class="n">×${d.count}</span>` : ''}</button>`).join('')}<button class="chip" data-act="debuff-add" aria-label="Add a debuff">+</button></div>` : ''}
    </header>`;
  }

  function sideHTML(ch) {
    const rolls = HUD.state.rolls.filter((r) => r.cid === ch.id).slice(0, 10);
    return `<section class="side-sec grow"><div class="bar">Recent rolls</div><div class="box"><div class="inner">${rolls.length
        ? `<ul class="log">${rolls.map((r) => `<li><time>${HUD.timeAgo(r.t)}</time>${esc(r.text)}</li>`).join('')}</ul>`
        : '<p class="muted small" style="margin:0">Nothing rolled yet.</p>'}</div></div></section>`;
  }

  function hotlistHTML(ch) {
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
    return `<div class="hotlist-panel panel"><span class="hl-title">HOTLIST</span><div class="hotlist">${(ch.hotlist || []).map((h, i) => `<button class="hot ${h && h.qty > 1 ? 'has-q' : ''}" data-act="hot" data-i="${i}" aria-label="Hotlist slot ${keys[i]}${h ? ': ' + esc(h.n) : ', empty'}">
      <span class="hk">${keys[i]}</span>${h ? `<span class="hn">${esc(h.n)}</span>${h.qty > 1 ? `<span class="hq">×${h.qty}</span>` : ''}` : ''}</button>`).join('')}</div></div>`;
  }

  // ---------- Base ----------
  function attrTable(ch) {
    return `<table class="attr-table"><thead><tr><th>Attribute</th><th><span class="lg">Enhanced</span><span class="sh">Enh.</span></th><th><span class="lg">Unenhanced</span><span class="sh">Unenh.</span></th><th><span class="lg">Modifier</span><span class="sh">Mod</span></th></tr></thead><tbody>${D.STATS.map((s) => {
      const gear = R.gearBonus(ch, s.k); const adj = +(ch.stats[s.k].adj || 0);
      const notes = [gear ? `gear ${sign(gear)}` : '', adj ? `other ${sign(adj)}` : ''].filter(Boolean).join(', ');
      return `<tr>
        <td><button class="attr-name" data-act="edit-stat" data-k="${s.k}" aria-label="Edit ${s.name}">${icon[s.k]}<span>${s.name}${notes ? `<small>${notes}</small>` : ''}</span></button></td>
        <td>${R.enhanced(ch, s.k)}</td><td class="attr-un">${R.unenhanced(ch, s.k)}</td>
        <td><button class="attr-mod" data-act="roll-stat" data-k="${s.k}" aria-label="Roll a ${s.name} check">${sign(R.mod(ch, s.k))}</button></td></tr>`;
    }).join('')}</tbody></table>`;
  }
  function tilesHTML(ch) {
    const size = D.SIZES.find((z) => z.v === +ch.size);
    const t = (act, ic, v, k) => `<button class="tile tap" data-act="${act}">${icon[ic]}<span class="v">${v}</span><span class="k">${k}</span></button>`;
    return `<div class="tiles" style="background:none;border:0;box-shadow:none;padding:0">
      ${t('evade', 'evade', sign(R.evadeBonus(ch)), 'Evade • roll')}
      ${t('edit-defense', 'shield', R.drTotal(ch), 'Damage Resist.')}
      ${t('edit-defense', 'boot', R.move(ch), 'Move (ft)')}
      ${t('edit-defense', 'stairs', ch.step, 'Step (ft)')}
      ${t('favor', 'star', ch.aiFavor, 'AI Favor')}
      ${t('edit-basics', 'size', ch.size, `Size • ${size ? size.name : ''}`)}
    </div>`;
  }
  function popHTML(ch) {
    const f = (n) => HUD.fmtNum(+n || 0);
    return `<button class="pop panel" data-act="edit-pop" aria-label="Edit Popularity">
      <div><div class="pk">Views</div><div class="pv">${f(ch.views)}</div></div>
      <div><div class="pk">Followers</div><div class="pv">${f(ch.followers)}</div></div>
      <div><div class="pk">Favorites</div><div class="pv">${f(ch.favorites)}</div></div>
      <div><div class="pk">Popularity</div><div class="pv">${f(ch.popularity)}</div></div></button>`;
  }
  function summaryHTML(ch) {
    const total = D.SKILLS.concat(D.SPELLS).filter((x) => !(x.animalOnly && !ch.isAnimal)).length;
    const sig = (ch.attacks || [])[0];
    return `<div class="summary">
      <button data-act="sub" data-tab="skills">${icon.sparkle}<span>Skills learned</span><span class="sv">${(ch.skills || []).length} / ${total}</span></button>
      <button data-act="sub" data-tab="skills">${icon.blade}<span>Signature weapon${sig ? ` • ${esc(sig.n)}` : ''}</span><span class="sv">${sig ? esc(R.attackLine(ch, sig).dmg) : '—'}</span></button>
      <button data-act="edit-trophies">${icon.trophy}<span>Trophies • Boss stars and crawler skulls</span><span class="sv">★ ${+ch.bossStars || 0}   ☠ ${+ch.skulls || 0}</span></button>
    </div>`;
  }
  function debuffsHTML(ch) {
    const pen = R.checkPenalty(ch);
    const chips = (ch.debuffs || []).map((d) => `<button class="chip debuff" data-act="debuff-info" data-n="${esc(d.n)}">${esc(d.n)}${d.count > 1 ? ` <span class="n">×${d.count}</span>` : ''}</button>`).join('');
    const ext = (ch.extBuffs || []).filter(Boolean).map((b) => `<span class="chip buff">${esc(b)}</span>`).join('');
    // Timed effects from items (Iron Skin Potion, and what the GM grants): how long each has left
    const now = Date.now();
    const timed = R.activeEffects(ch, now).map((e) => `<button class="chip buff fx-chip" data-act="fx-info" data-id="${esc(e.id)}">${esc(e.n)}${esc(HUD.effectLeft(e, now))}</button>`).join('');
    // Animal crawlers speak once they eat an Enhanced Pet Biscuit (C&C p.5)
    const voice = ch.isAnimal ? (ch.speaks ? '<button class="chip buff" data-act="voice-info">Can speak</button>' : '<button class="chip warn-chip" data-act="voice-info">Can’t speak yet</button>') : '';
    return `<section><div class="bar">Buffs &amp; Debuffs<span class="bar-act"><button data-act="debuff-add">+ Debuff</button></span></div><div class="box"><div class="inner stack">
      <div class="chips">${voice}${timed}${chips || (timed ? '' : '<span class="muted small">No debuffs. Enjoy it while it lasts.</span>')}</div>
      ${timed ? '<p class="hint" style="margin:0">Tap an effect to see what it does or end it.</p>' : ''}
      ${pen ? `<p class="small" style="margin:0"><b>${sign(-pen)}</b> to all Checks from debuffs. The app applies this to your rolls.</p>` : ''}
      <div><span class="lbl">External Buffs (max 3)</span><div class="chips" style="margin-top:6px">${ext || '<span class="muted small">None active</span>'} <button class="chip" data-act="ext-buffs">Edit</button></div></div>
    </div></div></section>`;
  }
  function tStatus(ch) {
    return `<div class="stack">
      ${HUD.levelStrip ? HUD.levelStrip(ch) : ''}
      ${attrTable(ch)}
      ${tilesHTML(ch)}
      ${popHTML(ch)}
      ${summaryHTML(ch)}
      ${debuffsHTML(ch)}
    </div>`;
  }

  // ---------- Skills ----------
  const KIND_ORDER = [
    { k: 'attack', label: 'Attack skills' }, { k: 'effect', label: 'Damage Effects: add-ons for hand-to-hand attacks' }, { k: 'spell', label: 'Spells' },
    { k: 'utility', label: 'Utility skills' }, { k: 'passive', label: 'Passive skills' },
  ];
  function skillRow(ch, s) {
    const def = D.find(s.n);
    const rank = R.skillRank(ch, s.n);
    const gearR = R.gearSkillBonus(ch, s.n);
    const passive = s.kind === 'passive' || s.kind === 'effect' || (s.kind === 'spell' && def && def.passive);
    // A Damage Effect rides on a hand-to-hand attack: say which, and what it does, right on the row (C&C p.24)
    const fxFor = s.kind === 'effect' && def && def.for ? def.for : null;
    const fxHave = fxFor ? fxFor.filter((n) => R.findSkill(ch, n)) : [];
    const bonus = R.skillBonus(ch, s);
    const open = S.ui.expanded[s.id];
    const up = R.upgradeState(rank, ch.floor);
    const statSel = `<select class="input" data-bind="skills.@${s.id}.stat" data-render="1" style="max-width:160px"><option value="">None</option>${D.STATS.map((x) => `<option value="${x.k}" ${s.stat === x.k ? 'selected' : ''}>${x.name}</option>`).join('')}</select>`;
    return `<div class="row skill-row">
      ${R.canMark(s) ? `<button class="mark-box" data-act="skill-mark" data-id="${s.id}" aria-pressed="${!!s.mark}" aria-label="${esc(s.n)}: ${s.mark ? 'marked' : 'not marked'} for advancement" title="Marked for Skill Advancement"></button>`
        : `<span class="mark-box locked" role="img" aria-label="${esc(s.n)} can’t be marked: it only improves by magic or training" title="Improves only by magic or training"></span>`}
      <div class="main" data-act="${passive ? 'skill-expand' : 'skill-roll'}" data-id="${s.id}" role="button" tabindex="0">
        <div class="t"${HUD.sk(s.n)}>${esc(s.n)}</div>
        ${fxFor ? `<div class="meta"><span class="fx-for">Add-on for ${esc(fxFor.join(' or '))}</span><span>No roll: applies when the attack hits</span>${fxHave.length ? '' : `<span class="fx-miss">You don’t have ${esc(fxFor.join(' or '))} yet</span>`}</div>
        ${def && def.d ? `<div class="fx-d">${esc(def.d)}</div>` : ''}` : `<div class="meta"><span>${s.stat ? HUD.cap(s.stat) + ' ' + sign(R.mod(ch, s.stat)) : 'No stat'}</span><span>${esc(s.check || '')}</span>${up.r5 ? '<span class="r5">Rank 5 upgrade</span>' : ''}${s.grind ? `<span>${s.grind}h ground</span>` : ''}${s.locked ? '<span class="sk-lock">Locked</span>' : ''}${s.fixed === 'floor' ? '<span>Rank = Floor</span>' : ''}</div>`}
      </div>
      <span class="rank" title="Rank${gearR ? ' (includes gear ' + sign(gearR) + ')' : ''}">${rank}</span>
      <span style="display:flex;gap:6px;align-items:center">${passive ? '' : `<span class="bonus-pill" title="Rank + Mod">${sign(bonus)}</span>`}
        <button class="icon-btn sk-more" data-act="skill-expand" data-id="${s.id}" aria-expanded="${!!open}" aria-label="Details for ${esc(s.n)}">${icon.chevron}</button></span>
      ${open ? `<div class="expand stack">
        ${s.locked ? `<p class="small" style="margin:0"><b>Locked:</b> ${esc(s.locked)}</p>` : ''}
        ${s.notes && !def ? `<p class="small" style="margin:0">${esc(s.notes)}</p>` : ''}
        ${def && def.d ? `<p class="small" style="margin:0">${esc(def.d)} <span class="muted">(${def.book === 'Core' ? 'Core' : 'C&amp;C'} p.${def.pg})</span></p>` : ''}
        ${def && def.r5 ? `<div class="upgrade ${up.r5 ? '' : 'locked'}"><b>Rank 5:</b> ${esc(def.r5)}${up.r5 ? '' : ' (locked)'}</div>` : ''}
        ${up.r10 && !up.r10Active ? `<div class="upgrade locked">Rank 10 upgrade waits for the Third Floor.</div>` : ''}
        <div class="inline">
          <span class="lbl">Rank</span>
          <div class="step"><button data-act="skill-rank" data-id="${s.id}" data-d="-1" aria-label="Lower Rank">−</button><output>${s.rank}</output><button data-act="skill-rank" data-id="${s.id}" data-d="1" aria-label="Raise Rank">+</button></div>
          <span class="lbl">Stat</span>${statSel}
        </div>
        <label class="field"><span class="lbl">Check type</span><input class="input" data-bind="skills.@${s.id}.check" value="${esc(s.check || '')}"></label>
        <label class="field"><span class="lbl">Notes &amp; upgrades</span><textarea class="input" rows="2" data-bind="skills.@${s.id}.notes">${esc(s.notes || '')}</textarea></label>
        <div class="inline"><span class="lbl">Grinding hours toward next check</span>
          <div class="step"><button data-act="skill-grind" data-id="${s.id}" data-d="-1" aria-label="Fewer hours">−</button><output>${s.grind || 0}</output><button data-act="skill-grind" data-id="${s.id}" data-d="1" aria-label="More hours">+</button></div></div>
        ${HUD.gearChipsFor ? HUD.gearChipsFor(s.n) : ''}
        ${s.src ? `<p class="hint" style="margin:0">From ${esc(s.src)}</p>` : ''}
        <div class="btn-row">${passive ? '' : `<button class="btn small dice" data-act="skill-roll" data-id="${s.id}">Roll</button>`}<button class="btn small" data-act="skill-del" data-id="${s.id}">Remove skill</button></div>
      </div>` : ''}
    </div>`;
  }
  // Checks Without Skill Ranks (RfS p.12): on Floors 1–2, Skills tried untrained wait here until the 2-hour block ends
  function tried(ch) {
    const list = (ch.untrained || []).filter((n) => !R.findSkill(ch, n));
    if ((+ch.floor || 1) > 2 || !list.length) return '';
    return `<section class="tried"><div class="group-head">Tried untrained this 2-hour block</div>
      <p class="grp-note">Not learned yet. At the end of this 2-hour block, choose <b>one</b> of these to learn at Rank 1. The rest are erased and don’t carry over (RfS p.12).</p>
      <div class="list">${list.map((n) => { const d = D.find(n);
        return `<div class="row tried-row"><div><div class="t" style="font-size:17px"${HUD.sk(n)}>${esc(n)}</div><div class="meta"><span>Rank 0</span><span>Rolls with Disadvantage, no Ranks</span>${d && d.stat ? `<span>${HUD.cap(d.stat)}</span>` : ''}</div></div>
          <button class="btn small dice" data-act="tried-roll" data-n="${esc(n)}">Try again</button></div>`; }).join('')}</div>
      <div class="btn-row" style="margin-top:8px"><button class="btn small primary" data-act="block-end">End 2-hour block and learn one</button></div></section>`;
  }
  function tSkills(ch) {
    const marked = (ch.skills || []).filter((s) => s.mark).length;
    const groups = KIND_ORDER.map((g) => {
      const items = (ch.skills || []).filter((s) => (s.kind || 'utility') === g.k).sort((a, b) => a.n.localeCompare(b.n));
      if (!items.length) return '';
      const note = g.k === 'effect' ? `<p class="grp-note">Passive Skills that ride on a hand-to-hand attack. In Combat, pick one under the attack before you roll. If the attack hits, it applies. No extra Action, no extra roll. When you use one, mark either the attack or the Damage Effect for advancement, not both (C&amp;C pp.24, 42).</p>` : '';
      return `<div class="group-head">${g.label}</div>${note}<div class="list">${items.map((s) => skillRow(ch, s)).join('')}</div>`;
    }).join('');
    const untrained = (ch.untrained || []);
    return `<div class="stack">
      <section><div class="bar">Attacks<span class="bar-act"><button data-act="atk-add">+ Add</button></span></div>
        <div class="list">${(ch.attacks || []).map((a) => attackCard(ch, a)).join('') || '<div class="row empty">No attacks. Add one from your attack skills.</div>'}</div></section>
      <div class="btn-row"><button class="btn primary" data-act="skill-add">${icon.plus} Add skill</button><button class="btn" data-act="untrained">Try untrained</button><button class="btn" data-act="grind">Grind</button></div>
      <div class="ai-note"><b>Advancement</b><div>Rolling a skill marks it. ${marked ? `<b>${marked}</b> marked.` : 'Nothing marked yet.'} At the end of each 2 hours of play, marked skills at Rank 4 or lower roll to advance; Rank 5+ roll at the end of the floor.${ch.floor <= 2 ? ' On Floors 1–2, a Skill you try untrained is listed under “Tried untrained”, and at the end of each 2-hour block you learn one of them at Rank 1.' : ''}
        <div class="btn-row" style="margin-top:8px"><button class="btn small" data-act="block-end">End 2-hour block</button><button class="btn small" data-act="floor-end">End of floor</button></div></div></div>
      ${tried(ch)}
      ${groups || '<div class="empty-state">No skills yet. Add one to get started.</div>'}
    </div>`;
  }

  // ---------- Fight ----------
  function attackCard(ch, a) {
    const line = R.attackLine(ch, a);
    const def = D.find(a.skill);
    const effects = def && def.atk && def.atk.effects ? def.atk.effects.filter((e) => R.skillRank(ch, e) > 0) : [];
    const chosen = S.ui.effect[a.id] || '';
    const isSpell = def && def.kind === 'spell';
    const ammoN = a.ammo ? HUD.countCarried(ch, a.ammo) : null;
    const blocked = isSpell && HUD.inHotlist && !HUD.inHotlist(ch, def.n);
    return `<article class="atk">
      <header class="atk-h"><h3${HUD.sk(a.skill || a.n)}>${esc(a.n)}${a.broken ? ' <span class="atk-broken" title="Broken on a Critical Fail (RfS p.31). Repair can fix it.">Broken</span>' : ''}</h3>
        <p>${[a.skill && a.skill !== a.n ? esc(a.skill) : '', esc(a.type || ''), esc(a.range || 'Melee'), a.mana ? `${a.mana} Mana` : ''].filter(Boolean).join(' \u2022 ')}</p></header>
      <div class="atk-stats">
        <div><b>${sign(line.toHit)}</b><i>To hit</i><small>Rank ${R.attackRank(ch, a)} + ${HUD.cap(a.hit || '')}</small></div>
        <div><b>${esc(line.dmg)}</b><i>Damage</i><small>${esc(a.type || '')}</small></div>
        ${ammoN != null ? `<div class="${ammoN ? '' : 'out'}"><b>${ammoN}</b><i>${esc(a.ammo)}</i><small>${ammoN ? 'carried' : 'none left'}</small></div>` : ''}
      </div>
      ${effects.length ? `<div class="fx-pick"><span class="lbl dim">Damage Effect: pick before you attack</span></div><div class="chips" role="group" aria-label="Damage Effect" style="margin-top:4px">${['', ...effects].map((e) => `<button class="chip ${chosen === e ? 'buff' : ''}" data-act="atk-effect" data-id="${a.id}" data-e="${esc(e)}" aria-pressed="${chosen === e}">${e ? esc(e) : 'No effect'}</button>`).join('')}</div>` : ''}
      ${a.notes ? `<p class="small muted" style="margin:0">${esc(a.notes)}</p>` : ''}
      <div class="atk-acts">
        <button class="btn attack" data-act="atk-roll" data-id="${a.id}" ${blocked ? 'disabled title="Put this Spell in your Hotlist first"' : ''}>${isSpell ? 'Cast' : 'Attack'}</button>
        <button class="btn" data-act="atk-dmg" data-id="${a.id}">Roll damage</button>
        <button class="icon-btn" data-act="atk-edit" data-id="${a.id}" aria-label="Edit ${esc(a.n)}">${icon.pencil}</button>
      </div></article>`;
  }
  // ---------- Gear ----------
  function bonusText(it) {
    const b = it.b || {};
    const parts = ['str', 'int', 'con', 'dex', 'cha'].filter((k) => +b[k]).map((k) => `${HUD.cap(k)} ${sign(+b[k])}`);
    if (+b.dr) parts.push(`DR ${sign(+b.dr)}`);
    if (+b.evade) parts.push(`Evade ${sign(+b.evade)}`);
    if (+b.move) parts.push(`Move ${sign(+b.move)}`);
    (it.sk || []).forEach((x) => parts.push(x.to ? `${x.n} Rank ${x.to}` : `${x.n} ${sign(+x.v)}`));
    (it.res || []).forEach((t) => parts.push(`Resist ${t}`));
    (it.imm || []).forEach((t) => parts.push(`Immune ${t}`));
    (it.buffs || []).forEach((b) => parts.push(b));
    return parts.join(', ');
  }
  // Every weapon you carry, wherever it is, tied to the skill it uses; plus any weapon skill that has none
  function weaponRows(ch) {
    const E = root.Equipment;
    const rows = R.carriedItems(ch).map((c) => ({ c, sk: R.itemWeaponSkill(ch, c.it) })).filter((x) => x.sk);
    const where = (c) => (c.where === 'gear' ? 'In hand' : c.where === 'hot' ? `Hotlist ${c.i === 9 ? 0 : c.i + 1}` : 'Pack');
    const open = (c) => (c.where === 'gear' ? `data-act="item-edit" data-slot="hands" data-id="${c.it.id}"` : c.where === 'hot' ? `data-act="hot" data-i="${c.i}"` : `data-act="inv-edit" data-id="${c.it.id}"`);
    const out = rows.map(({ c, sk }) => {
      const rk = R.skillRank(ch, sk);
      return `<div class="row wpn-row" ${open(c)} role="button" tabindex="0" style="cursor:pointer"><div><div class="t" style="font-size:17px">${esc(c.it.n)}</div>
        <div class="meta"><span class="wpn-skill">${esc(sk)} skill • ${rk ? `Rank ${rk}` : 'untrained'}</span><span>${where(c)}</span></div></div><span class="rank" style="font-size:18px">×${c.it.qty || 1}</span></div>`;
    });
    R.weaponGaps(ch).forEach((sk) => {
      const pw = E.plainWeapon(sk);
      out.push(`<div class="row wpn-gap"><div><div class="t" style="font-size:17px">No ${esc(sk)} weapon</div><div class="meta"><span>You have the ${esc(sk)} skill but carry nothing to use it with.</span></div></div><button class="btn small" data-act="eq-add" data-id="${pw.id}">Add ${esc(pw.n)}</button></div>`);
    });
    return out.join('');
  }
  // Loot boxes come first on the Gear tab, so unopened boxes are never below the fold (user request, Nov 20)
  function boxesHTML(ch) {
    const boxes = HUD.boxes ? HUD.boxes(ch) : [];
    const n = boxes.reduce((a, b) => a + (+b.qty || 1), 0);
    const chest = (icon && icon.chest) || '';
    return `<section class="loot-sec" id="loot-boxes"><div class="bar">Loot boxes${n ? ` <span class="loot-count">${n} unopened</span>` : ''}</div>
      ${boxes.length ? `<div class="loot-grid">${boxes.map((b) => { const tier = String(b.box.tier || 'Bronze'); const tc = tier.toLowerCase();
        return `<div class="loot-card ${tc}"><span class="lc-ic">${chest}</span>
          <div class="lc-txt"><div class="lc-n">${esc(b.n)}${(+b.qty || 1) > 1 ? ` <span class="muted">×${+b.qty}</span>` : ''}</div>
            <div class="lc-m"><span class="tier ${tc}" style="margin:0">${esc(tier)}</span><span>${b.box.items ? 'From your GM • contents ready' : 'Unopened'}</span></div></div>
          <button class="btn primary lc-open" data-act="bx-open" data-id="${b.id}">Open</button></div>`; }).join('')}</div>`
        : `<div class="loot-empty">No unopened boxes. You earn them from achievements, Quests, and Bosses (Atlas pp.20–23). Your GM can send one, or add it yourself when you get it.</div>`}
      ${(ch.lootPending || []).length ? `<div class="loot-wait"><div><b>Waiting for your choice</b><div class="small">${esc(ch.lootPending.map((p) => (root.Equipment.byId(p.eq) || {}).n || 'Item').join(', '))}: your GM left a choice to you (which Stat, Spell, or Gear Slot).</div></div><button class="btn primary" data-act="lp-next">Choose</button></div>` : ''}
      <div class="loot-foot"><button class="btn" data-act="bx-new">${(icon && icon.plus) || ''} Got a loot box</button><button class="btn" data-act="bx-code">Box code</button><span class="hint">Open boxes in a saferoom. What’s inside goes where it belongs: gear on, potions and scrolls in the Hotlist, the rest below.</span></div>
    </section>`;
  }
  function tGear(ch) {
    const slots = D.GEAR_SLOTS.map((g) => {
      const items = ch.gear[g.k] || [];
      const full = items.length >= R.slotMax(ch, g);
      return `<div class="gear-slot"><div class="k">${g.label}${R.slotMax(ch, g) > 1 ? `<div class="muted small" style="font-weight:500">${items.length}/${R.slotMax(ch, g)}</div>` : ''}</div><div class="v">
        ${items.map((it) => `<div class="item-line" data-act="item-edit" data-slot="${g.k}" data-id="${it.id}" role="button" tabindex="0"><span>${esc(it.n)}</span><span class="bn">${esc(bonusText(it))}</span></div>${HUD.gearPowersHTML ? HUD.gearPowersHTML(ch, it) : ''}`).join('')}
        ${full ? '' : `<button class="btn small slot-add" data-act="item-new" data-slot="${g.k}">${icon.plus} Add</button>`}
      </div></div>`;
    }).join('');
    const inv = (ch.inv || []).filter((it) => !it.box && !R.itemWeaponSkill(ch, it)).map((it) => `<div class="row inv-row" data-act="inv-edit" data-id="${it.id}" role="button" tabindex="0" style="cursor:pointer"><div class="inv-main"><div class="t" style="font-size:16px">${esc(it.n)}</div>${it.notes ? `<div class="meta">${esc(it.notes)}</div>` : ''}</div><span class="rank" style="font-size:18px">×${it.qty || 1}</span>${HUD.isUsable && HUD.isUsable(it) ? `<button class="btn small use-btn" data-act="use-item" data-where="inv" data-key="${it.id}" aria-label="${esc(HUD.useLabel(it))} ${esc(it.n)}">${esc(HUD.useLabel(it))}</button>` : ''}</div>`).join('');
    return `<div class="stack">
      <div class="btn-row split"><button class="btn primary" data-act="eq-open">${icon.plus} Equipment list</button><button class="btn" data-act="item-custom" data-slot="inv">Custom item</button></div>
      ${boxesHTML(ch)}
      <section><div class="bar">Inventory<span class="bar-act"><button data-act="inv-new">+ Add</button></span></div>
        <div class="list">
          <div class="row sub-head">Weapons</div>
          ${weaponRows(ch) || '<div class="row empty">No weapons.</div>'}
          <div class="row sub-head">Pack</div>
          ${inv || '<div class="row empty">Empty. Loot something.</div>'}
        </div></section>
      <div class="tiles" style="grid-template-columns:repeat(3,1fr)">
        <div class="tile"><div class="step" style="margin:0 auto"><button data-act="count" data-k="gold" data-d="-1" aria-label="Less gold">−</button><input type="number" data-bind="gold" data-num="1" value="${ch.gold || 0}" aria-label="Gold"><button data-act="count" data-k="gold" data-d="1" aria-label="More gold">+</button></div><span class="k">Gold</span></div>
        <div class="tile"><div class="step" style="margin:0 auto"><button data-act="count" data-k="junk" data-d="-1" aria-label="Less junk">−</button><input type="number" data-bind="junk" data-num="1" value="${ch.junk || 0}" aria-label="Misc. Junk"><button data-act="count" data-k="junk" data-d="1" aria-label="More junk">+</button></div><span class="k">Misc. Junk</span></div>
        <div class="tile"><span class="v">${R.enhanced(ch, 'str') * 15}</span><span class="k">Lift limit (lb)</span></div>
      </div>
      <section><div class="bar">Gear slots<span class="bar-act"><button data-act="ench-new">+ Enchanted</button></span></div><div class="box">${slots}</div></section>
      <p class="hint">Only equipped gear gives bonuses. Stat, DR, Evade, Move, skill bonuses, and resistances flow into your sheet automatically.</p>
    </div>`;
  }

  // ---------- Story ----------
  const STORY_FIELDS = [
    ['trauma', 'Past trauma'], ['loose', 'Loose ends'], ['regret', 'Regrets'], ['avoid', 'Keep off the table'],
    ['achievements', 'Achievements & loot boxes'], ['kills', 'Important things I’ve killed'], ['notes', 'Notes'],
    ['pet', 'Pet'], ['mount', 'Mount / vehicle'], ['racial', 'Racial abilities'], ['classAb', 'Class abilities'],
    ['sponsors', 'Sponsors'], ['clubs', 'Clubs, societies, guilds'], ['deity', 'Deity'], ['space', 'Personal space'],
  ];
  function tStory(ch) {
    const log = (ch.log || []).slice(0, 30);
    return `<div class="stack">
      <div class="story-stats">
        <button class="tile${ch.levelNews && !ch.levelNews.seen ? ' lvl-new' : ''}" data-act="level-up" aria-label="Crawler Level ${ch.level}${ch.levelNews && !ch.levelNews.seen ? `, up from ${ch.levelNews.from}` : ''}: open Level up">${icon.trophy}<span class="v">${ch.level}</span><span class="k">${ch.levelNews && !ch.levelNews.seen ? `Level ▲ from ${ch.levelNews.from}` : 'Crawler Level ›'}</span></button>
        <div class="tile"><span class="v">${ch.grindTotal || 0}<small>/${R.grindProgress(ch).need}h</small></span><span class="k">Grind hours</span></div>
        <div class="tile pop-step"><span class="k">Popularity</span><div class="step"><button data-act="count" data-k="popularity" data-d="-1" aria-label="Less popularity">\u2212</button><input type="number" data-bind="popularity" data-num="1" value="${ch.popularity || 0}" aria-label="Popularity"><button data-act="count" data-k="popularity" data-d="1" aria-label="More popularity">+</button></div></div>
      </div>
      <section><div class="bar">Your story</div><div class="box"><div class="inner story-fields">
      ${STORY_FIELDS.map(([k, label]) => `<label class="field"><span class="lbl">${label}</span><textarea class="input" rows="${['notes', 'achievements', 'kills'].includes(k) ? 4 : 2}" data-bind="story.${k}">${esc(ch.story[k] || '')}</textarea></label>`).join('')}
      </div></div></section>
      <section><div class="bar">History</div><div class="box"><div class="inner"><ul class="log">${log.map((l) => `<li><time>${new Date(l.t).toLocaleDateString()}</time>${esc(l.msg)}</li>`).join('') || '<li class="muted">Nothing yet.</li>'}</ul></div></div></section>
    </div>`;
  }

  // ---------- Party: the campaign, its Quests, everything the GM sent, and the other crawlers ----------
  // What the player has already seen of "From your GM" is kept on this device, per crawler
  const seenKey = (id) => 'hud-feed-seen-' + id;
  const feedSeen = (id) => { try { return +localStorage.getItem(seenKey(id)) || 0; } catch (e) { return 0; } };
  HUD.feedUnread = (ch) => (Array.isArray(ch.gmFeed) ? ch.gmFeed : []).filter((m) => m && m.t > feedSeen(ch.id)).length;
  const markSeen = (ch) => { const f = Array.isArray(ch.gmFeed) ? ch.gmFeed : []; if (!f.length) return; try { localStorage.setItem(seenKey(ch.id), String(Math.max(...f.map((m) => +m.t || 0)))); } catch (e) { /* private mode */ } };
  const Q_ST = { open: 'Open', done: 'Complete', failed: 'Failed' };
  function questsHTML(ch) {
    const list = (Array.isArray(ch.quests) ? ch.quests : []).filter(Boolean);
    const one = (q) => `<article class="pq st-${esc(q.status || 'open')}"><div class="pq-h"><b>${esc(q.title || 'Quest')}</b>${q.floor ? HUD.floorTag(q.floor) : ''}<span class="pq-st">${Q_ST[q.status] || 'Open'}</span></div>
      ${q.text ? `<p>${esc(q.text)}</p>` : ''}${(() => { const rw = String(q.reward || '').split(' • ').filter((x) => x && !(q.text || '').includes(x)); return rw.length ? `<p class="pq-rw">Reward: ${esc(rw.join(' • '))}</p>` : ''; })()}
      <p class="pq-t">${q.official === true ? 'Official Quest' : q.official === 'test' ? 'AI test Quest' : 'From your GM'} • ${esc(HUD.timeAgo(q.at || 0))}</p></article>`;
    const open = list.filter((q) => (q.status || 'open') === 'open'); const over = list.filter((q) => q.status === 'done' || q.status === 'failed');
    return `<section class="p-quests"><div class="bar">Quests${open.length ? ` <span class="bar-n">${open.length}</span>` : ''}</div><div class="box"><div class="inner stack">
      ${open.map(one).join('') || '<p class="muted small" style="margin:0">No open Quests. When your GM announces one, it lands here.</p>'}
      ${over.length ? `<details class="pq-over"><summary>Finished Quests (${over.length})</summary><div class="stack" style="margin-top:10px">${over.map(one).join('')}</div></details>` : ''}
    </div></div></section>`;
  }
  function feedHTML(ch, seen) {
    const feed = (Array.isArray(ch.gmFeed) ? ch.gmFeed : []).filter(Boolean);
    const one = (m) => `<li class="gm-msg${m.bad ? ' bad' : ''}${m.t > seen ? ' new' : ''}"><div class="gm-msg-h"><b>${esc(m.title || 'From your GM')}</b>${m.t > seen ? '<span class="gm-new">New</span>' : ''}<time>${esc(HUD.timeAgo(m.t || 0))}</time></div>${m.msg ? `<p>${esc(m.msg)}</p>` : ''}</li>`;
    return `<section class="p-feed"><div class="bar">From your GM</div><div class="box"><div class="inner">
      ${feed.length ? `<ul class="gm-feed">${feed.slice(0, 5).map(one).join('')}</ul>${feed.length > 5 ? `<details class="pq-over"><summary>Older messages (${feed.length - 5})</summary><ul class="gm-feed">${feed.slice(5).map(one).join('')}</ul></details>` : ''}`
        : '<p class="muted small" style="margin:0">Nothing yet. Levels, loot boxes, Quests, damage and messages your GM sends to this crawler are listed here.</p>'}
    </div></div></section>`;
  }
  function liveLine() {
    const St = HUD.Store;
    if (St.status === 'offline') return '<span class="status-line"><span class="dot off"></span>Offline: your GM’s sends arrive when you’re back</span>';
    if (St.status === 'error') return '<span class="status-line"><span class="dot err"></span>Sync problem</span>';
    if (St.live) return '<span class="status-line"><span class="dot"></span>Live: your GM’s sends arrive right away</span>';
    return '<span class="status-line"><span class="dot off"></span>Connecting…</span>';
  }
  function tParty(ch) {
    const St = HUD.Store;
    // "New" stays on what arrived since the player last opened this screen, until they leave it
    const st = HUD.state; if (!st.feedSeen || st.feedSeen.id !== ch.id) st.feedSeen = { id: ch.id, at: feedSeen(ch.id) };
    const seen = st.feedSeen.at; markSeen(ch);
    const extras = () => `${questsHTML(ch)}${feedHTML(ch, seen)}`;
    const has = (Array.isArray(ch.quests) && ch.quests.length) || (Array.isArray(ch.gmFeed) && ch.gmFeed.length);
    if (!St.cloud) return `<div class="stack"><div class="empty-state stack"><p class="head navy">Party view needs sync</p><p>Your GM sets up a free Supabase project and adds it to <b>config.js</b>. After that, everyone joins with a campaign code and sees each other here.</p></div>${has ? extras() : ''}</div>`;
    if (!St.campaign) return `<div class="stack"><div class="empty-state stack"><p class="head navy">Join your campaign</p><p>Ask your GM for the campaign code. Once you join, your GM sees this crawler, and Quests, loot boxes and Levels from your GM land here.</p><button class="btn primary" data-act="join">Join a campaign</button></div>${has ? extras() : ''}</div>`;
    const members = Object.values(St.party).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    const inIt = ch.campaignId === St.campaign.id;
    return `<div class="stack">
      <div class="camp-head panel"><div class="camp-id"><div class="camp-n">${esc(St.campaign.name)}</div>${liveLine()}</div><span class="chip camp-code" title="Share the code so your party can join">Code ${esc(St.campaign.join_code)}</span></div>
      ${inIt ? '' : `<div class="warn">This crawler isn’t in ${esc(St.campaign.name)} yet, so your GM can’t see it or send it anything. <button class="btn small" data-act="crawler-join">Add to campaign</button></div>`}
      ${extras()}
      <section class="p-party"><div class="bar">Party${members.length ? ` <span class="bar-n">${members.length}</span>` : ''}</div><div class="stack" style="margin-top:10px">
      ${members.map((m) => {
        const d = m.data || {};
        const left = 10 - Math.max(0, Math.min(10, d.hbLost || 0));
        return `<button class="party-card" data-act="party-view" data-id="${m.id}" style="text-align:left;cursor:pointer;font:inherit">
          <div class="pic">${HUD.portrait(d.portrait, d.isAnimal)}</div>
          <div><div style="font:700 20px/1.1 var(--f-label);text-transform:uppercase">${esc(m.name)}</div>
          <div class="tag-row">${HUD.lvlTag(m.level)}${HUD.floorTag(d.floor || 1)}</div><div class="muted small" style="font-family:var(--f-label)">${esc(d.race || '')} • updated ${HUD.timeAgo(new Date(m.updated_at).getTime())}</div>
          <div class="mini-hb" style="--hpc:${hpColor(left * 10)}" aria-label="${left * 10}% health">${Array.from({ length: 10 }, (_, i) => `<i class="${i >= left ? 'lost' : ''}"></i>`).join('')}</div>
          ${(d.debuffs || []).length ? `<div class="chips" style="margin-top:6px">${d.debuffs.map((x) => `<span class="chip debuff">${esc(x.n)}</span>`).join('')}</div>` : ''}</div></button>`;
      }).join('') || '<div class="empty-state">No one else has joined yet. Share the code with your party.</div>'}
      </div></section>
    </div>`;
  }
  HUD.partyMember = (id) => HUD.Store.party[id];
})(window);
