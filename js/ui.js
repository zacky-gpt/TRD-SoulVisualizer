// ============================================================
// ui.js — DOM描画 (状態を受け取って描くだけ。ロジックは持たない)
// ============================================================
'use strict';

const UI = {};

UI.$ = (id) => document.getElementById(id);

UI.show = function (screenId) {
  if (UI.$('party-detail').open) UI.$('party-detail').close();
  for (const s of document.querySelectorAll('.screen')) s.classList.remove('active');
  UI.$(screenId).classList.add('active');
  if (screenId === 'screen-game') UI.$('game-view').scrollTop = 0;
  window.scrollTo(0, 0);
};

// CSSが探索/戦闘の配置を切り替えられるよう、ゲーム画面にフェーズを付ける。
UI.setGamePhase = function (phase) {
  const screen = UI.$('screen-game');
  if (phase === 'battle' && screen.dataset.phase !== phase) UI.$('game-view').scrollTop = 0;
  screen.classList.toggle('is-battle', phase === 'battle');
  screen.classList.toggle('is-explore', phase === 'explore');
  screen.dataset.phase = phase;
  UI.$('scene-mode').textContent = phase === 'battle' ? 'ENCOUNTER' : 'EXPLORATION';
  UI.$('scene-status').textContent = phase === 'battle' ? '◇ 戦闘中' : '◇ 探索中';
};

// ---- ログ ----
UI.log = function (msg, cls) {
  const el = document.createElement('div');
  el.className = 'log-line' + (cls ? ' ' + cls : '');
  el.textContent = msg;
  const box = UI.$('log');
  box.appendChild(el);
  box.scrollTop = box.scrollHeight;
  while (box.children.length > 60) box.removeChild(box.firstChild);
};

// ---- ヘッダ ----
UI.renderHeader = function (g) {
  UI.$('hd-floor').textContent = 'B' + g.floor + 'F';
  UI.$('hd-life').textContent = g.life;
  const meter = UI.$('life-meter');
  meter.max = DATA.CONST.LIFE_START;
  meter.value = g.life;
  meter.dataset.reserve = g.life <= 10 ? 'critical' : g.life <= 24 ? 'low' : 'steady';
  UI.$('hd-life').classList.toggle('life-critical', g.life <= 10);
  UI.$('dungeon-scene').dataset.region = g.floor >= 8 ? 'deep' : g.floor >= 4 ? 'middle' : 'upper';
  if (g.battle) {
    const next = g.battle.queue.filter(unit => unit.hp > 0).slice(0, 2);
    UI.$('scene-status').textContent = next.length
      ? '次  ' + next.map(unit => unit.name).join(' → ') : 'ラウンド最後の手番';
  }
  UI.$('scene-round').textContent = g.battle ? 'ラウンド ' + g.battle.round : '';
  UI.$('hd-explore').textContent = g.exploreCount;
  UI.$('hd-stairs').textContent = g.stairsFound ? '発見済' : '未発見';
  UI.$('scene-depth').textContent = 'DEPTH / ' + String(g.floor).padStart(2, '0');
  UI.$('scene-title').textContent = g.floor === 1 ? '深淵への入口' : '地下' + g.floor + '階の迷宮';
  const nextBoss = DATA.CONST.BOSS_FLOORS[g.floor + 1];
  UI.$('scene-description').textContent = g.stairsFound
    ? (nextBoss ? '階段の先に ' + DATA.ENEMIES[nextBoss].name + ' の気配。' : '下層へ続く階段を発見。')
    : '探索を続けて、下層への階段を探す。';
};

// ---- パーティパネル ----
UI.renderParty = function (g, activeIdx) {
  const box = UI.$('party');
  const focused = box.contains(document.activeElement) ? document.activeElement.dataset.member : null;
  box.replaceChildren();
  const targeted = new Set();
  for (const enemy of g.battle?.enemies || []) {
    if (enemy.hp <= 0) continue;
    if (enemy.charging) targeted.add(enemy.charging.memberIdx);
    if (enemy.marked) targeted.add(enemy.marked.memberIdx);
    if (enemy.runeTarget) targeted.add(g.party.indexOf(enemy.runeTarget));
  }

  g.party.forEach((ch, i) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'party-card';
    card.dataset.member = i;
    card.classList.toggle('is-targeted', targeted.has(i));
    card.classList.toggle('is-downed', ch.hp <= 0);
    card.setAttribute('aria-haspopup', 'dialog');
    if (i === activeIdx) card.setAttribute('aria-current', 'true');
    const marker = ch.hp <= 0 ? ' ×' : targeted.has(i) ? ' ⚠' : '';
    card.innerHTML = '<span class="party-name">' + UI.esc(ch.name) + marker + '</span>' +
      UI.resourceStrip('HP', ch.hp, ch.maxhp) + UI.resourceStrip('MP', ch.mp, ch.maxmp);
    box.appendChild(card);
  });
  if (focused != null) box.querySelector('[data-member="' + focused + '"]')?.focus({ preventScroll: true });

  const detail = UI.$('party-detail');
  if (detail.open) UI.renderPartyDetail(g, Number(detail.dataset.member));
};

UI.resourceStrip = function (label, value, max) {
  const current = Math.max(0, value);
  const fill = max > 0 ? Math.min(100, current / max * 100) : 0;
  return '<span class="party-resource ' + label.toLowerCase() + '" style="--fill:' + fill + '%">' +
    '<span>' + label + '</span><b>' + current + '/' + max + '</b></span>';
};

UI.renderPartyDetail = function (g, index) {
  const ch = g.party[index];
  const job = DATA.JOBS[ch.job];
  const skills = Logic.getSkills(ch);
  UI.$('party-detail-title').textContent = ch.name;
  UI.$('party-detail-body').innerHTML =
    '<div class="soul-emblem" aria-hidden="true">' + UI.soulEmblem(ch.axes) + '</div>' +
    '<p class="modal-note">Lv' + ch.level + ' · ' + UI.esc(job.name) + ' · ' +
      (ch.row === 'front' ? '前衛' : '後衛') + '</p>' +
    '<div class="party-detail-resources">' + UI.resourceStrip('HP', ch.hp, ch.maxhp) +
      UI.resourceStrip('MP', ch.mp, ch.maxmp) + '</div>' +
    '<p class="m-stats">' + UI.statLine(ch) + '</p>' + UI.axisBars(ch.axes) +
    '<div class="m-buffs">' + UI.buffTags(ch) + '</div>' +
    '<dl class="party-skill-list">' + [skills.tSkill, skills.rSkill, skills.dSkill, job.unique].map(skill =>
      '<dt>' + UI.esc(skill.name) + '</dt><dd>' + UI.esc(skill.desc) + '</dd>').join('') + '</dl>';
  const canChange = g.phase === 'explore' && !g.chest && !g.pendingFlux && !g.pendingGrowth.length;
  UI.$('party-change-job').hidden = !canChange;
  UI.$('party-change-row').hidden = !canChange;
};

// ステータス名 → 色クラス (CSS の --c-* と対応)
UI.sc = (statKey) => 's-' + statKey.toLowerCase();

// 魂の座標を反映する紋章。人数やジョブを固定しない純粋な装飾。
UI.soulEmblem = function (axes) {
  const color = axes.T > 60 ? '#dfad78' : axes.T < 40 ? '#9abde0' : '#85c8b5';
  return '<svg viewBox="0 0 80 80" fill="none"><circle cx="40" cy="40" r="33" stroke="' + color + '" opacity=".25"/>' +
    '<path d="M40 5 70 22v36L40 75 10 58V22Z M40 14 62 27v26L40 66 18 53V27Z M40 5v70M10 22l60 36M70 22 10 58" stroke="' + color + '" opacity=".5"/>' +
    '<path d="M40 21 51 40 40 59 29 40Z" fill="' + color + '" fill-opacity=".2" stroke="' + color + '"/><circle cx="40" cy="40" r="4" fill="' + color + '"/></svg>';
};

// 3軸を「左極 ⇔ 右極」のバーで可視化 (数値だけでは意味が伝わらないため)
UI.axisBars = function (axes) {
  let html = '<div class="axis-bars">';
  for (const key of ['T', 'D', 'R']) {
    const info = DATA.AXIS_INFO[key];
    const v = axes[key];
    html +=
      '<div class="axis-row ax-' + key + '">' +
      '<span class="ax-pole low ' + UI.sc(info.lowKey) + '">' + info.lowKey + '</span>' +
      '<span class="ax-track"><i style="left:' + v + '%"></i></span>' +
      '<span class="ax-pole high ' + UI.sc(info.highKey) + '">' + info.highKey + '</span>' +
      '<span class="ax-val"><em>' + key + '</em>' + v + '</span>' +
      '</div>';
  }
  return html + '</div>';
};

// ステータス6種を軸の色で表示
UI.statLine = function (ch) {
  const s = ch.stats;
  const one = (k) => '<span class="' + UI.sc(k) + '">' + k + ' ' + s[k] + '</span>';
  return one('STR') + ' / ' + one('INT') + ' / ' + one('VIT') +
    '<br>' + one('AGI') + ' / ' + one('DEX') + ' / ' + one('MND');
};

UI.buffTags = function (ch) {
  let t = '';
  for (const b of ch.buffs || []) t += ' <span class="buff">' + b.name + '(' + b.turns + ')</span>';
  if (ch.stance) t += ' <span class="buff stance">' + ch.stance + '</span>';
  return t;
};

// ---- 敵表示 ----
// 縦に大きめの枠。アート枠は将来の画像差し替え/状態異常アイコン置き場も兼ねる。
UI.renderEnemies = function (g) {
  const area = UI.$('enemies');
  if (!g.battle) { area.innerHTML = ''; area.classList.remove('on'); return; }
  area.classList.add('on');
  area.innerHTML = '';
  g.battle.enemies.forEach((e, i) => {
    const el = document.createElement('div');
    el.className = 'enemy' + (e.hp <= 0 ? ' dead' : '') + (e.boss ? ' boss' : '') +
      (e.charging && e.hp > 0 ? ' charging' : '');
    const pct = Math.max(0, e.hp / e.maxhp * 100);
    const art = UI.enemyArt(e.id);
    const chargeTarget = e.hp > 0 && e.charging ? g.party[e.charging.memberIdx] : null;
    let intent = chargeTarget ? '強打の構え → ' + UI.esc(chargeTarget.name) : '';
    if (e.hp > 0 && e.healing) intent = '次の手番に回復 → ' + UI.esc(e.healing.name);
    if (e.hp > 0 && e.marked) {
      intent = '第' + e.marked.due + 'ラウンドに狙撃 → ' + UI.esc(g.party[e.marked.memberIdx].name);
    }
    if (e.hp > 0 && e.runeTarget) intent = '次の手番に刻印魔弾 → ' + UI.esc(e.runeTarget.name);
    if (e.hp > 0 && e.ward) intent = '魔法結界 · 次の魔法を' + Math.round(e.ai.ward * 100) + '%軽減';
    const definition = DATA.ENEMIES[e.id];
    el.innerHTML =
      '<div class="e-art">' + art +
      (e.hp <= 0 ? '<div class="e-defeated">✕</div>' : '') + '</div>' +
      '<div class="e-icons">' + UI.enemyIcons(e) + '</div>' +
      '<div class="e-name"></div>' +
      '<div class="e-lv">Lv' + e.level + (e.boss ? ' · BOSS' :
        (definition.tier === 2 ? ' · クラス2' : '')) + '</div>' +
      (intent ? '<div class="e-intent">' + intent + '</div>' : '') +
      (definition.trait ? '<div class="e-trait"><b>特徴</b> ' + UI.esc(definition.trait) + '</div>' : '') +
      '<div class="bar hp"><div class="fill" style="width:' + pct + '%"></div>' +
      '<span>' + Math.max(0, e.hp) + '/' + e.maxhp + '</span></div>';
    const info = document.createElement('button');
    info.type = 'button';
    info.className = 'enemy-info';
    info.textContent = e.name;
    info.setAttribute('aria-label', e.name + ' の詳細');
    info.onclick = () => UI.modal(e.name + ' · Lv' + e.level,
      '<p>HP ' + Math.max(0, e.hp) + ' / ' + e.maxhp + '</p>' +
      (intent ? '<p class="e-intent">' + intent + '</p>' : '') +
      '<p>' + UI.esc(definition.trait || '特殊な特性なし') + '</p>');
    el.querySelector('.e-name').replaceChildren(info);
    el.dataset.enemy = i;
    area.appendChild(el);
  });
};

// 4×2 のアトラスをSVGの表示範囲で切り出す。未知の敵は既存のSVGへフォールバック。
UI.enemyArt = function (id) {
  const class2 = ['gate_sentinel', 'lantern_mendicant', 'needle_stalker',
    'glyph_reaper', 'cinder_jackal', 'votive_turtle'].indexOf(id);
  if (class2 >= 0) {
    const atlas = class2 < 3 ? 'bestiary-class2.png' : 'bestiary-class2-depths.png';
    return '<svg class="enemy-illustration class2-art" viewBox="0 0 512 590" aria-hidden="true">' +
      '<svg viewBox="' + (class2 % 3 * 512) + ' 190 512 590" overflow="hidden">' +
      '<image href="assets/' + atlas + '" width="1536" height="1024"/></svg></svg>';
  }
  const ids = ['slime', 'bat', 'skeleton', 'magician', 'golem', 'bee', 'overlord', 'dungeonlord'];
  const index = ids.indexOf(id);
  if (index < 0) return '<svg viewBox="0 0 64 64" aria-hidden="true">' + (DATA.ART[id] || '') + '</svg>';
  const x = (index % 4) * 384, y = Math.floor(index / 4) * 512;
  return '<svg class="enemy-illustration" viewBox="0 0 384 512" aria-hidden="true">' +
    '<svg width="384" height="512" viewBox="' + x + ' ' + y + ' 384 512" overflow="hidden">' +
    '<image href="assets/bestiary.png" width="1536" height="1024"/></svg></svg>';
};

// 状態表示アイコン列 (現状はタメのみ。状態異常を追加する場合はここに足す)
UI.enemyIcons = function (e) {
  if (e.hp <= 0) return '';
  let s = '';
  if (e.charging) s += '<span class="icon charge" title="力を溜めている">⚡</span>';
  for (const b of e.buffs || []) s += '<span class="icon" title="' + b.name + '">✦</span>';
  return s;
};

// ---- コマンドボタン ----
// buttons: [{ label, cls, kind, kindClass, disabled, title/help, onClick }]
UI.renderCommands = function (buttons, caption, canInspect = true) {
  UI.$('cmd-caption').textContent = caption || '';
  const box = UI.$('commands');
  box.innerHTML = '';
  box.scrollTop = 0;
  const details = UI.$('command-help-toggle');
  details.hidden = !canInspect || !buttons.length;
  const inspecting = () => !details.hidden && details.open;
  const confirm = UI.$('cmd-confirm');
  let selected = null;
  let firstHelp = null;
  const clearSelection = () => {
    selected?.button.classList.remove('is-picked');
    selected?.button.setAttribute('aria-pressed', 'false');
    selected = null;
    confirm.disabled = true;
  };
  clearSelection();
  details.ontoggle = () => {
    if (!inspecting()) clearSelection();
    for (const button of box.querySelectorAll('button')) {
      if (inspecting()) button.setAttribute('aria-pressed', String(selected?.button === button));
      else button.removeAttribute('aria-pressed');
    }
  };
  confirm.onclick = (event) => {
    if (!selected || !inspecting()) return;
    const { command, button } = selected;
    clearSelection();
    button.focus({ preventScroll: true });
    command.onClick(event);
  };
  for (const b of buttons) {
    const btn = document.createElement('button');
    const kindClass = b.kindClass || 'other';
    btn.className = 'cmd' + (b.cls ? ' ' + b.cls : '') + (b.kind ? ' kind-' + kindClass : '');
    btn.innerHTML = (b.kind ? '<span class="cmd-kind">' + UI.esc(b.kind) + '</span> ' : '') +
      '<span class="cmd-label">' + UI.esc(b.label) + '</span>';
    if (b.title) btn.title = b.title;
    btn.setAttribute('aria-describedby', 'cmd-help');
    btn.disabled = !!b.disabled;
    if (inspecting()) btn.setAttribute('aria-pressed', 'false');
    const showHelp = () => { if (!selected) UI.showCommandHelp(b); };
    btn.addEventListener('focus', showHelp);
    btn.addEventListener('mouseenter', showHelp);
    btn.addEventListener('click', (ev) => {
      UI.showCommandHelp(b);
      if (!inspecting()) {
        b.onClick(ev);
        return;
      }
      clearSelection();
      selected = { command: b, button: btn };
      btn.classList.add('is-picked');
      btn.setAttribute('aria-pressed', 'true');
      confirm.disabled = false;
    });
    box.appendChild(btn);
    if (!firstHelp && !b.disabled) firstHelp = b;
  }
  if (firstHelp) UI.showCommandHelp(firstHelp);
  else {
    UI.$('cmd-help-kind').textContent = '';
    UI.$('cmd-help-text').textContent = '行動できるまでお待ちください。';
  }
};

// hoverしなくても現在のコマンド説明が残る。タップ/キーボード操作でも更新する。
UI.showCommandHelp = function (command) {
  UI.$('cmd-help-kind').textContent = command.kind ? command.kind + '：' : '操作の説明：';
  UI.$('cmd-help-text').textContent = command.help || command.title ||
    command.label + 'を選びます。';
};

// ---- モーダル ----
UI.modal = function (title, bodyHtml) {
  UI.$('modal-title').textContent = title;
  UI.$('modal-body').innerHTML = bodyHtml;
  UI.$('modal').classList.add('on');
};
UI.closeModal = function () { UI.$('modal').classList.remove('on'); };

UI.esc = function (s) {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c]);
};


UI.showFlux = function (ch, flux, next) {
  const row = document.createElement('div');
  row.className = 'flux-axes';
  for (const key of ['T', 'D', 'R']) {
    const cell = document.createElement('span');
    cell.textContent = key + ' ' + ch.axes[key];
    if (key === flux.axis) {
      const axis = DATA.AXIS_INFO[key];
      const direction = flux.delta > 0 ? axis.high : axis.low;
      cell.className = 'changing';
      cell.textContent += ' → ' + next;
      const note = document.createElement('small');
      note.textContent = next === ch.axes[key] ? '変化なし' : direction + ' 寄り';
      cell.append(note);
    }
    row.append(cell);
  }
  UI.$('cmd-caption').append(row);
};
