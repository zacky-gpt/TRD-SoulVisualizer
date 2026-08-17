// ============================================================
// ui.js — DOM描画 (状態を受け取って描くだけ。ロジックは持たない)
// ============================================================
'use strict';

const UI = {};

UI.$ = (id) => document.getElementById(id);

UI.show = function (screenId) {
  for (const s of document.querySelectorAll('.screen')) s.classList.remove('active');
  UI.$(screenId).classList.add('active');
};

// CSSが探索/戦闘の配置を切り替えられるよう、ゲーム画面にフェーズを付ける。
UI.setGamePhase = function (phase) {
  const screen = UI.$('screen-game');
  screen.classList.toggle('is-battle', phase === 'battle');
  screen.classList.toggle('is-explore', phase === 'explore');
  screen.dataset.phase = phase;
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
  UI.$('hd-life').className = g.life <= 10 ? 'danger' : '';
  UI.$('hd-explore').textContent = g.exploreCount;
  UI.$('hd-stairs').textContent = g.stairsFound ? '発見済' : '未発見';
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
    const art = DATA.ART[e.id] || '';
    const trait = (DATA.ENEMIES[e.id] && DATA.ENEMIES[e.id].trait) || '';
    el.innerHTML =
      '<div class="e-art"><svg viewBox="0 0 64 64" aria-hidden="true">' + art + '</svg>' +
      (e.hp <= 0 ? '<div class="e-defeated">✕</div>' : '') + '</div>' +
      '<div class="e-icons">' + UI.enemyIcons(e) + '</div>' +
      '<div class="e-name">' + e.name + '</div>' +
      '<div class="e-lv">Lv' + e.level + (e.boss ? ' · BOSS' : '') + '</div>' +
      (trait ? '<div class="e-trait"><b>特徴</b> ' + UI.esc(trait) + '</div>' : '') +
      '<div class="bar hp"><div class="fill" style="width:' + pct + '%"></div>' +
      '<span>' + Math.max(0, e.hp) + '/' + e.maxhp + '</span></div>';
    el.dataset.enemy = i;
    area.appendChild(el);
  });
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
