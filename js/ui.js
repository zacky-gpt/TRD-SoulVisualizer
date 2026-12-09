// ============================================================
// ui.js — DOM描画 (状態を受け取って描くだけ。ロジックは持たない)
// ============================================================
'use strict';

const UI = {};

UI.$ = (id) => document.getElementById(id);

UI.show = function (screenId) {
  for (const s of document.querySelectorAll('.screen')) s.classList.remove('active');
  UI.$(screenId).classList.add('active');
  window.scrollTo(0, 0);
};

// CSSが探索/戦闘の配置を切り替えられるよう、ゲーム画面にフェーズを付ける。
UI.setGamePhase = function (phase) {
  const screen = UI.$('screen-game');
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
  box.innerHTML = '';
  // タメ攻撃で狙われているメンバーの集合
  const targeted = new Set();
  if (g.battle) {
    for (const e of g.battle.enemies) {
      if (e.hp > 0 && e.charging) targeted.add(e.charging.memberIdx);
    }
  }
  g.party.forEach((ch, i) => {
    const job = DATA.JOBS[ch.job];
    const readyJobs = ch.job === 'novice'
      ? g.unlockedJobs.filter(id => id !== 'novice' && DATA.JOBS[id])
      : [];
    const card = document.createElement('div');
    card.className = 'member' + (ch.hp <= 0 ? ' dead' : '') + (i === activeIdx ? ' active' : '') +
      (targeted.has(i) ? ' targeted' : '') + (readyJobs.length ? ' job-ready' : '');
    const hpPct = Math.max(0, ch.hp / ch.maxhp * 100);
    const mpPct = Math.max(0, ch.mp / ch.maxmp * 100);
    card.innerHTML =
      '<div class="soul-emblem" aria-hidden="true">' + UI.soulEmblem(ch.axes) + '</div>' +
      (targeted.has(i) ? '<div class="target-warn">⚠ 狙われている！</div>' : '') +
      '<div class="m-head">' +
      '<span class="m-name">' + UI.esc(ch.name) + '</span>' +
      '<span class="m-lv">Lv' + ch.level + '</span>' +
      '</div>' +
      '<div class="m-sub">' +
      '<button class="job-btn" data-member="' + i + '">' + job.name + '</button>' +
      '<button class="row-btn" data-member="' + i + '">' + (ch.row === 'front' ? '前衛' : '後衛') + '</button>' +
      '</div>' +
      (readyJobs.length ? '<div class="job-hint">転職できます：' +
        readyJobs.map(id => UI.esc(DATA.JOBS[id].name)).join(' / ') +
        '<br>上の「Novice」を押して選べます。</div>' : '') +
      '<div class="bar hp"><div class="fill" style="width:' + hpPct + '%"></div>' +
      '<span>HP ' + Math.max(0, ch.hp) + '/' + ch.maxhp + '</span></div>' +
      '<div class="bar mp"><div class="fill" style="width:' + mpPct + '%"></div>' +
      '<span>MP ' + ch.mp + '/' + ch.maxmp + '</span></div>' +
      '<div class="m-stats">' + UI.statLine(ch) + '</div>' +
      UI.axisBars(ch.axes) +
      '<div class="m-buffs">' + UI.buffTags(ch) + '</div>';
    box.appendChild(card);
  });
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
      '<div class="e-name">' + e.name + '</div>' +
      '<div class="e-lv">Lv' + e.level + (e.boss ? ' · BOSS' :
        (definition.tier === 2 ? ' · クラス2' : '')) + '</div>' +
      (intent ? '<div class="e-intent">' + intent + '</div>' : '') +
      (definition.trait ? '<div class="e-trait"><b>特徴</b> ' + UI.esc(definition.trait) + '</div>' : '') +
      '<div class="bar hp"><div class="fill" style="width:' + pct + '%"></div>' +
      '<span>' + Math.max(0, e.hp) + '/' + e.maxhp + '</span></div>';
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
UI.renderCommands = function (buttons, caption) {
  UI.$('cmd-caption').textContent = caption || '';
  const box = UI.$('commands');
  box.innerHTML = '';
  let firstHelp = null;
  for (const b of buttons) {
    const btn = document.createElement('button');
    const kindClass = b.kindClass || 'other';
    btn.className = 'cmd' + (b.cls ? ' ' + b.cls : '') + (b.kind ? ' kind-' + kindClass : '');
    btn.innerHTML = (b.kind ? '<span class="cmd-kind">' + UI.esc(b.kind) + '</span> ' : '') +
      '<span class="cmd-label">' + UI.esc(b.label) + '</span>';
    if (b.title) btn.title = b.title;
    btn.setAttribute('aria-describedby', 'cmd-help');
    btn.disabled = !!b.disabled;
    const showHelp = () => UI.showCommandHelp(b);
    btn.addEventListener('focus', showHelp);
    btn.addEventListener('mouseenter', showHelp);
    btn.addEventListener('click', (ev) => {
      showHelp();
      b.onClick(ev);
    });
    box.appendChild(btn);
    if (!firstHelp && !b.disabled) firstHelp = b;
  }
  if (firstHelp) UI.showCommandHelp(firstHelp);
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
