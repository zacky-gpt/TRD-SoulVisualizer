// ============================================================
// main.js — ゲームループ / イベントハンドラ
// ============================================================
'use strict';

const g = new GameState();

// ------------------------------------------------------------
// 起動・画面遷移
// ------------------------------------------------------------
function init() {
  UI.$('btn-newgame').addEventListener('click', showCreate);
  UI.$('btn-continue').addEventListener('click', () => {
    if (g.load()) { g.phase = 'explore'; enterGame(); UI.log('冒険を再開した。'); }
  });
  UI.$('btn-continue').disabled = !GameState.hasSave();
  UI.$('btn-start').addEventListener('click', startNewGame);
  UI.$('modal-close').addEventListener('click', UI.closeModal);
  UI.$('log-toggle').addEventListener('click', toggleLog);

  // パーティカードのボタン (委譲)
  UI.$('party').addEventListener('click', (ev) => {
    const jb = ev.target.closest('.job-btn');
    const rb = ev.target.closest('.row-btn');
    if (g.phase !== 'explore') return; // 戦闘中は転職・隊列変更不可
    if (jb) openJobModal(Number(jb.dataset.member));
    if (rb) toggleRow(Number(rb.dataset.member));
  });

  buildCreateForm();
  UI.show('screen-title');
}

function showCreate() { UI.show('screen-create'); }

function buildCreateForm() {
  const box = UI.$('create-rows');
  box.innerHTML = '';
  const defaults = [
    { name: 'Alto', preset: 'fighter', row: 'front' },
    { name: 'Blume', preset: 'thief', row: 'front' },
    { name: 'Ciel', preset: 'mage', row: 'back' },
  ];
  defaults.forEach((d, i) => {
    const preset = DATA.PRESETS.find(p => p.id === d.preset);
    const row = document.createElement('div');
    row.className = 'create-row';
    let presetBtns = '';
    for (const p of DATA.PRESETS) {
      presetBtns += '<button class="preset-btn" data-i="' + i + '" data-p="' + p.id + '" title="' +
        p.desc + '">' + p.name + '</button>';
    }
    let sliders = '';
    for (const key of ['T', 'D', 'R']) {
      const info = DATA.AXIS_INFO[key];
      sliders +=
        '<div class="slider-row ax-' + key + '">' +
        '<span class="sl-pole low ' + UI.sc(info.lowKey) + '">' + info.low + '</span>' +
        '<input type="range" aria-label="魂' + (i + 1) + ' ' + info.lowKey + 'と' + info.highKey + 'の配分" min="0" max="100" step="1" value="' + preset.axes[key] +
        '" id="cr-' + key + '-' + i + '" data-i="' + i + '" class="axis-slider">' +
        '<span class="sl-pole high ' + UI.sc(info.highKey) + '">' + info.high + '</span>' +
        '<span class="sl-val"><em>' + key + '</em>' +
        '<b id="cr-val-' + key + '-' + i + '">' + preset.axes[key] + '</b></span>' +
        '</div>';
    }
    row.innerHTML =
      '<div class="create-head">' +
      '<span class="create-no">' + (i + 1) + '</span>' +
      '<input type="text" aria-label="魂' + (i + 1) + 'の名前" id="cr-name-' + i + '" value="' + d.name + '" maxlength="10">' +
      '<select aria-label="魂' + (i + 1) + 'の隊列" id="cr-row-' + i + '">' +
      '<option value="front"' + (d.row === 'front' ? ' selected' : '') + '>前衛</option>' +
      '<option value="back"' + (d.row === 'back' ? ' selected' : '') + '>後衛</option></select>' +
      '<span class="preset-group">' + presetBtns + '</span>' +
      '</div>' +
      '<div class="slider-box">' + sliders + '</div>' +
      '<div class="create-preview" id="cr-prev-' + i + '"></div>';
    box.appendChild(row);
  });
  // スライダー/プリセットのイベント
  for (const el of document.querySelectorAll('.axis-slider')) {
    el.addEventListener('input', () => updateCreatePreview(Number(el.dataset.i)));
  }
  for (const btn of document.querySelectorAll('.preset-btn')) {
    btn.addEventListener('click', () => {
      const i = Number(btn.dataset.i);
      const p = DATA.PRESETS.find(x => x.id === btn.dataset.p);
      for (const key of ['T', 'D', 'R']) UI.$('cr-' + key + '-' + i).value = p.axes[key];
      updateCreatePreview(i);
    });
  }
  for (let i = 0; i < 3; i++) updateCreatePreview(i);
}

// 作成画面: スライダーの値からLv1ステータスを即時プレビュー
function readCreateAxes(i) {
  return {
    T: Number(UI.$('cr-T-' + i).value),
    D: Number(UI.$('cr-D-' + i).value),
    R: Number(UI.$('cr-R-' + i).value),
  };
}

function updateCreatePreview(i) {
  const axes = readCreateAxes(i);
  for (const btn of document.querySelectorAll('.preset-btn[data-i="' + i + '"]')) {
    const preset = DATA.PRESETS.find(p => p.id === btn.dataset.p);
    const selected = ['T', 'D', 'R'].every(key => axes[key] === preset.axes[key]);
    btn.classList.toggle('selected', selected);
    btn.setAttribute('aria-pressed', String(selected));
  }
  for (const key of ['T', 'D', 'R']) UI.$('cr-val-' + key + '-' + i).textContent = axes[key];
  const ch = { level: 1, axes, race: 'human', job: 'novice' };
  const s = Logic.calcStats(ch);
  const hp = Logic.calcMaxHP(ch, s), mp = Logic.calcMaxMP(ch, s);
  const st = (k) => '<span class="' + UI.sc(k) + '">' + k + ' ' + s[k] + '</span>';
  // 就ける見込みのジョブ (軸条件のみ / レベル条件は無視して目標として提示)
  const fit = Object.values(DATA.JOBS).filter(j =>
    j.req && Logic.meetsReq({ level: 99, axes }, j.req)).map(j => j.name);
  UI.$('cr-prev-' + i).innerHTML =
    '<b>HP</b> ' + hp + ' <b>MP</b> ' + mp + ' / ' +
    [st('STR'), st('INT'), st('VIT'), st('AGI'), st('DEX'), st('MND')].join(' ') +
    '<br><span class="prev-jobs">この座標で狙えるジョブ: ' + (fit.length ? fit.join(', ') : 'Novice のみ (中庸)') + '</span>';
}

function startNewGame() {
  g.reset();
  for (let i = 0; i < 3; i++) {
    const ch = GameState.makeCharacter(
      UI.$('cr-name-' + i).value.trim() || 'No.' + (i + 1),
      'balance',
      UI.$('cr-row-' + i).value);
    ch.axes = readCreateAxes(i);       // スライダーの値を採用
    GameState.refreshStats(ch, true);
    g.party.push(ch);
  }
  g.phase = 'explore';
  for (const ch of g.party) g.checkUnlocks(ch, m => UI.log(m, 'sys'));
  enterGame();
  UI.log('=== 深淵の迷宮へようこそ ===', 'sys');
  UI.log('寿命 (Life) が尽きる前に B10F の主を討て。');
  g.save();
  showInitialJobGuide();
}

function enterGame() {
  UI.show('screen-game');
  renderAll();
  renderExploreCommands();
}

function renderAll(activeIdx) {
  UI.setGamePhase(g.phase);
  UI.renderHeader(g);
  UI.renderParty(g, activeIdx);
  UI.renderEnemies(g);
}

// ------------------------------------------------------------
// 探索フェーズ
// ------------------------------------------------------------
function renderExploreCommands() {
  const btns = [
    { label: '探索する', cls: 'primary', onClick: doExplore, title: '寿命-1。何かが起こる' },
    { label: '休息する', onClick: doRest, title: '寿命-2。HP/MP回復 (MND依存)' },
  ];
  if (g.stairsFound) {
    btns.push({ label: '▼ 降りる', cls: 'descend', onClick: doDescend });
  }
  btns.push({ label: 'アイテム', onClick: () => openItemMenu(null) });
  UI.renderCommands(btns, 'B' + g.floor + 'F — どうする？ (転職/隊列はキャラ枠から)');
}

function doExplore() {
  if (!g.spendLife(1)) return gameOver('寿命が尽きた...');
  g.tickTime();
  g.exploreCount++;

  // 階段発見 (Pity: 独立判定)
  if (!g.stairsFound && Math.random() < g.exploreCount * DATA.EXPLORE.stairsPity) {
    g.stairsFound = true;
    UI.log('下り階段を発見した！', 'good');
  }

  const r = Math.random();
  const E = DATA.EXPLORE;
  if (r < E.battle) {
    startBattle(makeEncounter());
  } else if (r < E.battle + E.chest) {
    startChest();
  } else if (r < E.battle + E.chest + E.flux) {
    startFlux();
  } else {
    UI.log('……何も起こらなかった。 (Exp+5)');
    g.gainExp(5, m => UI.log(m, 'good'));
    afterEventSettled();
  }
  g.save();
  UI.renderHeader(g);
}

function doRest() {
  if (!g.spendLife(DATA.CONST.REST_COST)) return gameOver('寿命が尽きた...');
  g.tickTime();
  for (const ch of g.alive()) {
    const rec = Logic.restRecover(ch.stats);
    ch.hp = Math.min(ch.maxhp, ch.hp + rec.hp);
    ch.mp = Math.min(ch.maxmp, ch.mp + rec.mp);
  }
  UI.log('安全な場所で休息した。(寿命-' + DATA.CONST.REST_COST + ')');
  g.save();
  renderAll();
  renderExploreCommands();
}

function doDescend() {
  g.floor++;
  g.exploreCount = 0;
  g.stairsFound = false;
  UI.log('=== B' + g.floor + 'F へ降りた ===', 'sys');
  g.save();
  renderAll();
  const bossId = DATA.CONST.BOSS_FLOORS[g.floor];
  if (bossId && !g.bossDefeated[g.floor]) {
    UI.log('強大な気配……！', 'bad');
    startBattle([Logic.makeEnemy(bossId, g.floor)]);
  } else {
    renderExploreCommands();
  }
}

// ------------------------------------------------------------
// 磁場変動 (抑えめ仕様: ±3 / 予告して選択制)
// ------------------------------------------------------------
function startFlux() {
  const axes = ['T', 'D', 'R'];
  const alive = g.alive();
  g.pendingFlux = {
    axis: axes[Math.floor(Math.random() * 3)],
    delta: (Math.random() < 0.5 ? 1 : -1) * DATA.EXPLORE.fluxAmount,
    memberIdx: g.party.indexOf(alive[Math.floor(Math.random() * alive.length)]),
  };
  const f = g.pendingFlux;
  const ch = g.party[f.memberIdx];
  UI.log('磁場変動！ ' + ch.name + ' の ' + f.axis + '軸 が ' +
    (f.delta > 0 ? '+' : '') + f.delta + ' 変動しようとしている……', 'flux');
  UI.renderCommands([
    { label: '受け入れる', cls: 'primary', onClick: acceptFlux, title: '軸が変動する' },
    {
      label: '踏ん張る (寿命-' + DATA.EXPLORE.fluxResistCost + ')', onClick: resistFlux,
      title: '寿命を消費して変動を無効化する',
    },
  ], '魂が揺らいでいる——');
}

function acceptFlux() {
  const f = g.pendingFlux;
  const ch = g.party[f.memberIdx];
  ch.axes[f.axis] = Math.max(0, Math.min(100, ch.axes[f.axis] + f.delta));
  GameState.refreshStats(ch, false);
  g.checkUnlocks(ch, m => UI.log(m, 'good'));
  UI.log(ch.name + ' の ' + f.axis + '軸 → ' + ch.axes[f.axis], 'flux');
  g.pendingFlux = null;
  g.save();
  renderAll();
  renderExploreCommands();
}

function resistFlux() {
  if (!g.spendLife(DATA.EXPLORE.fluxResistCost)) return gameOver('寿命が尽きた...');
  UI.log('魂を固定し、変動を退けた。');
  g.pendingFlux = null;
  g.save();
  renderAll();
  renderExploreCommands();
}

// ------------------------------------------------------------
// 宝箱
// ------------------------------------------------------------
function startChest() {
  g.chest = { trap: Math.random() < 0.4, inspected: false, revealed: null };
  UI.log('宝箱を発見した！', 'good');
  renderChestCommands();
}

function bestStat(key) {
  return g.alive().reduce((m, c) => Math.max(m, c.stats[key]), 0);
}

function renderChestCommands() {
  const c = g.chest;
  const info = c.revealed === null ? '罠の有無: 不明' :
    (c.revealed ? '⚠ 罠がある！' : '罠はない');
  UI.renderCommands([
    {
      label: '鑑定 (INT)', disabled: c.inspected, onClick: chestInspect,
      title: 'パーティ最高INTで罠を見抜く',
    },
    { label: '解除して開ける (DEX)', onClick: chestDisarm, title: '失敗すると罠が発動' },
    { label: '強引に開ける', onClick: () => chestOpen(true), title: '罠があれば必ず発動' },
    { label: '立ち去る', onClick: chestIgnore },
  ], '宝箱 — ' + info);
}

function chestInspect() {
  g.chest.inspected = true;
  const chance = Math.min(0.95, 0.3 + bestStat('INT') * 0.01);
  if (Math.random() < chance) {
    g.chest.revealed = g.chest.trap;
    UI.log('鑑定成功。' + (g.chest.trap ? '罠が仕掛けられている！' : '罠はないようだ。'));
  } else {
    UI.log('鑑定失敗……中身は分からない。');
  }
  renderChestCommands();
}

function chestDisarm() {
  if (!g.chest.trap) {
    UI.log('罠はなかった。そのまま開けた。');
    return chestLoot();
  }
  const chance = Math.min(0.95, 0.3 + bestStat('DEX') * 0.01);
  if (Math.random() < chance) {
    UI.log('罠を解除した！', 'good');
    chestLoot();
  } else {
    UI.log('解除失敗！罠が発動した！', 'bad');
    triggerTrap();
    if (checkWipe()) return;
    chestLoot();
  }
}

function chestOpen(force) {
  if (g.chest.trap) {
    UI.log('罠が発動した！', 'bad');
    triggerTrap();
    if (checkWipe()) return;
  }
  chestLoot();
}

function chestIgnore() {
  UI.log('宝箱を無視して先へ進んだ。');
  g.chest = null;
  renderAll();
  renderExploreCommands();
}

function triggerTrap() {
  const alive = g.alive();
  const ch = alive[Math.floor(Math.random() * alive.length)];
  const dmg = 10 + g.floor * 5;
  applyDamage(ch, dmg, '罠');
  renderAll();
}

function chestLoot() {
  if (Math.random() < 0.15) {
    g.life += 10;
    UI.log('Clock を見つけた。時を継ぎ足した…… (寿命+10)', 'good');
  } else {
    const pool = Object.keys(DATA.ITEMS).filter(id => (g.items[id] || 0) < DATA.ITEMS[id].max);
    if (pool.length === 0) {
      UI.log('中身はあったが、これ以上持てない……。');
    } else {
      const id = pool[Math.floor(Math.random() * pool.length)];
      g.items[id] = (g.items[id] || 0) + 1;
      UI.log(DATA.ITEMS[id].name + ' を手に入れた！', 'good');
    }
  }
  g.chest = null;
  g.save();
  renderAll();
  renderExploreCommands();
}

// ------------------------------------------------------------
// 戦闘フェーズ
// ------------------------------------------------------------
function makeEncounter() {
  const table = DATA.FLOOR_TABLE[Math.min(g.floor, 10) - 1];
  // 3人パーティ向け: 複数出現を積極化 (2体が標準、深層は3体も)
  const count = 1 + (Math.random() < Math.min(0.9, 0.3 + g.floor * 0.07) ? 1 : 0) +
    (g.floor >= 4 && Math.random() < 0.35 ? 1 : 0);
  const enemies = [];
  for (let i = 0; i < count; i++) {
    enemies.push(Logic.makeEnemy(table[Math.floor(Math.random() * table.length)], g.floor));
  }
  return enemies;
}

function startBattle(enemies) {
  g.phase = 'battle';
  g.battle = { enemies, queue: [], round: 0 };
  UI.log('--- 戦闘開始: ' + enemies.map(e => e.name).join(', ') + ' ---', 'sys');
  renderAll();
  startRound();
}

function startRound() {
  const b = g.battle;
  if (!b) return;
  b.round++;
  if (b.round > 1) g.tickTime(); // バフ/CDはラウンド経過で進む (探索と同じ時計)
  const units = [];
  for (const ch of g.alive()) units.push(ch);
  for (const e of b.enemies) if (e.hp > 0) units.push(e);
  units.sort((a, b2) => b2.stats.AGI - a.stats.AGI);
  b.queue = units;
  processQueue();
}

function processQueue() {
  const b = g.battle;
  if (!b) return;
  if (checkBattleEnd()) return;
  const unit = b.queue.shift();
  if (!unit) return startRound();
  if (unit.hp <= 0) return processQueue();
  if (unit.isEnemy) {
    renderAll();
    setTimeout(() => { enemyAct(unit); }, 350);
  } else {
    unit.stance = null; // 防御姿勢は自分の手番開始で解除
    renderAll(g.party.indexOf(unit));
    renderBattleCommands(unit);
  }
}

// ---- プレイヤーの手番 ----
// 敵1体のときコマンドに命中率を添える (複数時は対象選択画面で表示)
function hitPct(ch, opts) {
  const es = aliveEnemies();
  if (es.length !== 1) return '';
  return ' 命中' + Math.round(Logic.hitChance(ch, es[0], opts) * 100) + '%';
}

function renderBattleCommands(ch) {
  const sk = Logic.getSkills(ch);
  const job = DATA.JOBS[ch.job];
  const uq = job.unique;
  const cdLeft = ch.cd[uq.id] || 0;
  const normalOpts = { atkType: 'normal', pwr: 1.0, label: '通常攻撃' };
  const tOpts = { atkType: sk.tSkill.atkType, sure: sk.tSkill.sure, accCap: sk.tSkill.accCap };
  const btns = [
    {
      label: '通常攻撃' + hitPct(ch, normalOpts), cls: 'primary', kind: '複合', kindClass: 'mixed',
      title: '物理と魔法をT軸で分ける通常攻撃',
      help: 'STRとINTを足した力の60%を、T軸に応じて物理と魔法に分けます。物理は敵のMND、魔法は敵のSTRで別々に防がれ、最後に合計します。',
      onClick: () => selectTarget(ch, t => execAttack(ch, t, normalOpts), normalOpts),
    },
    {
      label: sk.tSkill.name + ' (MP' + sk.tSkill.mp + ')' + hitPct(ch, tOpts),
      kind: attackKind(sk.tSkill.atkType), kindClass: attackKindClass(sk.tSkill.atkType),
      disabled: ch.mp < sk.tSkill.mp, title: sk.tSkill.desc,
      onClick: () => selectTarget(ch, t => execAxisAttack(ch, t, sk.tSkill), tOpts),
    },
  ];
  // Rスキル
  const r = sk.rSkill;
  if (r.type === 'heal') {
    btns.push({
      label: r.name + ' (MP' + r.mp + ')', kind: '回復', kindClass: 'heal',
      disabled: ch.mp < r.mp, title: r.desc,
      onClick: () => selectAlly(ch, a => execHeal(ch, a, r)),
    });
  } else if (r.type === 'buff') {
    btns.push({
      label: r.name, kind: '補助', kindClass: 'support', title: r.desc,
      onClick: () => {
        ch.buffs.push({ id: 'focus', name: 'Focus', turns: 2 });
        UI.log(ch.name + ' は精神を統一した。(次ターン DEX×1.5)');
        afterPlayerAction(ch);
      },
    });
  } else {
    const rOpts = { atkType: r.atkType, sure: r.sure };
    btns.push({
      label: r.name + ' (MP' + r.mp + ')' + hitPct(ch, rOpts),
      kind: attackKind(r.atkType), kindClass: attackKindClass(r.atkType),
      disabled: ch.mp < r.mp, title: r.desc,
      onClick: () => selectTarget(ch, t => execAxisAttack(ch, t, r), rOpts),
    });
  }
  // D防御
  const d = sk.dSkill;
  btns.push({
    label: d.name, kind: '防御', kindClass: 'defense', title: d.desc,
    onClick: () => {
      ch.stance = d.id;
      if (d.id === 'evasion') ch.buffs.push({ id: 'evasion', name: 'Evasion', turns: 2 });
      UI.log(ch.name + ' は ' + d.name + ' の構えを取った。');
      afterPlayerAction(ch);
    },
  });
  // ジョブ固有技
  btns.push({
    label: '★' + uq.name + (cdLeft > 0 ? ' (CD' + cdLeft + ')' : '') +
      (uq.type === 'attack' && uq.target !== 'all' && cdLeft === 0
        ? hitPct(ch, { atkType: uq.atkType, sure: uq.sure }) : ''),
    cls: 'unique', kind: uniqueKind(uq), kindClass: uniqueKindClass(uq),
    disabled: cdLeft > 0, title: uq.desc,
    onClick: () => execUnique(ch, uq),
  });
  btns.push({
    label: 'アイテム', kind: '道具', kindClass: 'item',
    help: '所持している道具を使います。戦闘中は手番を消費します。',
    onClick: () => openItemMenu(ch),
  });
  const isBoss = g.battle.enemies.some(e => e.boss);
  btns.push({
    label: '逃走', kind: '補助', kindClass: 'support', disabled: isBoss,
    title: isBoss ? 'ボスからは逃げられない' : 'AGIが高いほど成功しやすい。',
    onClick: () => tryRun(ch),
  });
  UI.renderCommands(btns, '▶ ' + ch.name + ' の手番');
}

function attackKind(atkType) {
  if (atkType === 'phys') return '物理';
  if (atkType === 'mag') return '魔法';
  return '複合';
}

function attackKindClass(atkType) {
  if (atkType === 'phys') return 'physical';
  if (atkType === 'mag') return 'magic';
  return 'mixed';
}

function uniqueKind(uq) {
  if (uq.type === 'healAll') return '回復';
  if (uq.type === 'buff') return '補助';
  return attackKind(uq.atkType);
}

function uniqueKindClass(uq) {
  if (uq.type === 'healAll') return 'heal';
  if (uq.type === 'buff') return 'support';
  return attackKindClass(uq.atkType);
}

function aliveEnemies() { return g.battle.enemies.filter(e => e.hp > 0); }

function selectTarget(ch, cb, opts) {
  const es = aliveEnemies();
  if (es.length === 1) return cb(es[0]);
  const btns = es.map(e => ({
    label: e.name + ' (' + e.hp + '/' + e.maxhp + ')' +
      (opts ? ' 命中' + Math.round(Logic.hitChance(ch, e, opts) * 100) + '%' : ''),
    onClick: () => cb(e),
  }));
  btns.push({ label: 'キャンセル', onClick: () => renderBattleCommands(ch) });
  UI.renderCommands(btns, '対象を選択');
}

function selectAlly(ch, cb, includeDead) {
  const list = g.party.filter(c => includeDead ? true : c.hp > 0);
  const btns = list.map(a => ({
    label: a.name + ' (HP' + Math.max(0, a.hp) + '/' + a.maxhp + ')',
    onClick: () => cb(a),
  }));
  btns.push({ label: 'キャンセル', onClick: () => (g.phase === 'battle' && ch) ? renderBattleCommands(ch) : renderExploreCommands() });
  UI.renderCommands(btns, '対象を選択');
}

function execAttack(ch, target, opts) {
  const res = Logic.resolveAttack(ch, target, opts);
  for (const l of res.log) UI.log(l);
  if (res.evaded) {
    UI.log(ch.name + ' の' + (opts.label || '攻撃') + 'は避けられた！');
    if (res.counter) applyDamage(ch, res.counter, target.name + ' のカウンター');
  } else {
    applyDamage(target, res.dmg, ch.name + ' の' + (opts.label || '攻撃'));
    if (res.counter) applyDamage(ch, res.counter, target.name + ' の反撃');
  }
  afterPlayerAction(ch);
}

function execAxisAttack(ch, target, skill) {
  ch.mp -= skill.mp;
  execAttack(ch, target, {
    atkType: skill.atkType, pwr: skill.pwr, sure: skill.sure,
    accCap: skill.accCap, base: skill.base, label: skill.name,
  });
}

function execHeal(ch, ally, skill) {
  ch.mp -= skill.mp;
  const amount = Logic.healAmount(ch);
  ally.hp = Math.min(ally.maxhp, ally.hp + amount);
  UI.log(ch.name + ' の ' + skill.name + '！ ' + ally.name + ' のHPが ' + amount + ' 回復。', 'good');
  afterPlayerAction(ch);
}

function execUnique(ch, uq) {
  ch.cd[uq.id] = uq.cd;
  if (uq.type === 'buff') {
    if (uq.id === 'guts') {
      ch.buffs.push({ id: 'guts', name: 'Guts', turns: uq.dur + 1 });
      UI.log(ch.name + ' は食いしばりの構え！ (' + uq.dur + 'T)', 'good');
    } else if (uq.id === 'ironwall') {
      for (const a of g.alive()) a.buffs.push({ id: 'ironwall_party', name: 'IronWall', turns: uq.dur + 1 });
      UI.log(ch.name + ' の鉄壁！パーティの被ダメージ50%カット (' + uq.dur + 'T)', 'good');
    } else if (uq.id === 'mantra') {
      for (const a of g.alive()) a.buffs.push({ id: 'mantra_party', name: 'Mantra', turns: uq.dur + 1 });
      UI.log(ch.name + ' の真言！パーティの被ダメージ40%カット (' + uq.dur + 'T)', 'good');
    }
    afterPlayerAction(ch);
  } else if (uq.type === 'healAll') {
    const jm = (DATA.JOBS[ch.job].passive.heal || 1);
    for (const a of g.alive()) {
      const amount = Math.floor(a.maxhp * uq.ratio * jm);
      a.hp = Math.min(a.maxhp, a.hp + amount);
      if (uq.mpGain) a.mp = Math.min(a.maxmp, a.mp + uq.mpGain);
    }
    UI.log(ch.name + ' の ' + uq.name + '！ パーティ全体が大きく回復した。', 'good');
    afterPlayerAction(ch);
  } else if (uq.target === 'all') {
    for (const e of aliveEnemies()) {
      const res = Logic.resolveAttack(ch, e, { atkType: uq.atkType, pwr: uq.pwr, sure: true });
      applyDamage(e, res.dmg, ch.name + ' の ' + uq.name);
    }
    afterPlayerAction(ch);
  } else {
    selectTarget(ch, t => {
      const hits = uq.hits || 1;
      for (let i = 0; i < hits && t.hp > 0; i++) {
        const res = Logic.resolveAttack(ch, t, {
          atkType: uq.atkType, pwr: uq.pwr, base: uq.base, critBonus: uq.critBonus, label: uq.name,
        });
        for (const l of res.log) UI.log(l);
        if (res.evaded) {
          UI.log(ch.name + ' の ' + uq.name + ' は避けられた！');
          if (res.counter) applyDamage(ch, res.counter, t.name + ' のカウンター');
        } else {
          applyDamage(t, res.dmg, ch.name + ' の ' + uq.name);
          if (res.counter) applyDamage(ch, res.counter, t.name + ' の反撃');
        }
      }
      afterPlayerAction(ch);
    }, { atkType: uq.atkType, sure: uq.sure });
  }
}

function tryRun(ch) {
  const pAGI = g.alive().reduce((s, c) => s + c.stats.AGI, 0) / g.alive().length;
  const eAGI = aliveEnemies().reduce((s, e) => s + e.stats.AGI, 0) / aliveEnemies().length;
  const chance = Math.max(0.1, Math.min(0.95, 0.5 + (pAGI - eAGI) * 0.02));
  if (Math.random() < chance) {
    UI.log('うまく逃げ出した！', 'good');
    endBattle(false);
  } else {
    UI.log('逃げられなかった！', 'bad');
    afterPlayerAction(ch);
  }
}

function afterPlayerAction(ch) {
  renderAll();
  if (checkBattleEnd()) return;
  if (checkWipe()) return;
  // AGI再行動判定
  if (ch.hp > 0 && Math.random() < Logic.extraActChance(ch)) {
    UI.log('⚡ ' + ch.name + ' は再行動できる！', 'good');
    renderAll(g.party.indexOf(ch));
    renderBattleCommands(ch);
    return;
  }
  processQueue();
}

const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];

// ---- 敵の手番 ----
function enemyAct(e) {
  if (!g.battle || e.hp <= 0) return processQueue();
  let opts, target;

  // ---- タメ攻撃の解放 (前ターンに予告済み) ----
  if (e.charging) {
    let tgt = g.party[e.charging.memberIdx];
    if (!tgt || tgt.hp <= 0) { // 狙いが倒れていたら前衛から選び直す
      const front = g.frontRow();
      tgt = front[Math.floor(Math.random() * front.length)];
    }
    e.charging = null;
    const res = Logic.resolveAttack(e, tgt, { atkType: 'phys', pwr: 2.2 });
    for (const l of res.log) UI.log(l);
    if (res.evaded) {
      UI.log(tgt.name + ' は ' + e.name + ' の渾身の一撃を回避！', 'good');
      if (res.counter) applyDamage(e, res.counter, tgt.name + ' のカウンター');
    } else {
      applyDamage(tgt, res.dmg, e.name + ' の渾身の一撃');
      if (res.counter) applyDamage(e, res.counter, tgt.name + ' の反撃');
    }
    renderAll();
    if (checkWipe()) return;
    if (checkBattleEnd()) return;
    return processQueue();
  }

  const ai = e.ai || {};

  // ---- 全体魔法 / 単体魔法 (必中・回避もカウンターも起きない) ----
  if (ai.magic && Math.random() < ai.magic) {
    const targets = ai.aoe ? g.alive() : [pickRandom(g.alive())];
    const label = ai.aoe ? '滅びの波動' : '魔法弾';
    UI.log(e.name + ' の' + label + '！', 'bad');
    for (const tgt of targets) {
      const res = Logic.resolveAttack(e, tgt, { atkType: 'mag', pwr: ai.magicPwr || 1.2 });
      applyDamage(tgt, res.dmg, label);
    }
    renderAll();
    if (checkWipe()) return;
    if (checkBattleEnd()) return;
    return processQueue();
  }

  // ---- タメ開始: 狙いを予告する ----
  if (ai.charge && Math.random() < ai.charge) {
    const tgt = pickRandom(g.frontRow());
    e.charging = { memberIdx: g.party.indexOf(tgt) };
    UI.log('⚠ ' + e.name + ' は大きく力を溜めている…… 狙い: ' + tgt.name, 'bad');
    renderAll();
    return processQueue();
  }

  // ---- 物理系: 前衛優先 ----
  target = pickRandom(g.frontRow());
  opts = (ai.strong && Math.random() < ai.strong)
    ? { atkType: 'phys', pwr: 1.6, label: '強撃' }
    : { atkType: 'normal', pwr: 1.0, label: '攻撃' };
  const res = Logic.resolveAttack(e, target, opts);
  for (const l of res.log) UI.log(l);
  if (res.evaded) {
    UI.log(target.name + ' は ' + e.name + ' の' + opts.label + 'を回避！');
    if (res.counter) applyDamage(e, res.counter, target.name + ' のカウンター');
  } else {
    applyDamage(target, res.dmg, e.name + ' の' + opts.label);
    if (res.counter) applyDamage(e, res.counter, target.name + ' の反撃');
  }
  renderAll();
  if (checkWipe()) return;
  if (checkBattleEnd()) return;
  processQueue();
}

// ---- ダメージ適用 (Guts判定込み) ----
function applyDamage(unit, dmg, sourceLabel) {
  unit.hp -= dmg;
  UI.log(sourceLabel + ' → ' + unit.name + ' に ' + dmg + ' ダメージ', unit.isEnemy ? '' : 'bad');
  if (unit.hp <= 0) {
    if (!unit.isEnemy && Logic.hasBuff(unit, 'guts')) {
      unit.hp = 1;
      UI.log(unit.name + ' は食いしばった！ (HP1)', 'good');
    } else {
      unit.hp = 0;
      UI.log(unit.name + ' は倒れた！', unit.isEnemy ? 'good' : 'bad');
    }
  }
}

function checkBattleEnd() {
  if (!g.battle) return true;
  if (aliveEnemies().length === 0) { victory(); return true; }
  return false;
}

function checkWipe() {
  if (g.alive().length === 0) { gameOver('パーティは全滅した……'); return true; }
  return false;
}

function victory() {
  const b = g.battle;
  const exp = b.enemies.reduce((s, e) => s + Logic.expForKill(e.level), 0);
  const wasBossFloor = b.enemies.some(e => e.boss);
  UI.log('--- 勝利！ Exp+' + exp + ' ---', 'good');
  g.gainExp(exp, m => UI.log(m, 'good'));
  // ドロップ
  if (Math.random() < 0.10) {
    g.life += 10;
    UI.log('Clock を拾った。時を継ぎ足した…… (寿命+10)', 'good');
  } else if (Math.random() < 0.30) {
    const pool = Object.keys(DATA.ITEMS).filter(id => (g.items[id] || 0) < DATA.ITEMS[id].max);
    if (pool.length) {
      const id = pool[Math.floor(Math.random() * pool.length)];
      g.items[id] = (g.items[id] || 0) + 1;
      UI.log(DATA.ITEMS[id].name + ' を拾った！', 'good');
    }
  }
  if (wasBossFloor) {
    g.bossDefeated[g.floor] = true;
    if (g.floor >= DATA.CONST.MAX_FLOOR) return gameClear();
    UI.log('この階層の主を討ち取った！', 'sys');
  }
  endBattle(true);
}

function endBattle() {
  g.battle = null;
  g.phase = 'explore';
  for (const ch of g.party) ch.stance = null;
  g.save();
  afterEventSettled();
}

// イベント終息後の共通処理: レベルアップのTDR成長選択を消化してから探索に戻る
function afterEventSettled() {
  processGrowthQueue(() => {
    renderAll();
    renderExploreCommands();
  });
}

// ------------------------------------------------------------
// TDR選択成長 (レベルアップごとに任意の軸を±2、または維持)
// ------------------------------------------------------------
function processGrowthQueue(done) {
  if (!g.pendingGrowth || g.pendingGrowth.length === 0) { UI.closeModal(); return done(); }
  const item = g.pendingGrowth[0];
  const ch = g.party[item.memberIdx];
  if (!ch) { g.pendingGrowth.shift(); return processGrowthQueue(done); }
  const STEP = DATA.CONST.GROWTH_STEP;
  let html = '<p class="modal-note">' + UI.esc(ch.name) + ' Lv' + ch.level +
    ' — 動かす軸を1つ選ぶ (' + STEP + 'ずつ変化)</p>';
  // 左右対称の2列: 「減る側 ⇔ 増える側」を横に並べて対応関係を見せる
  const opts = [];
  html += '<div class="growth-grid">';
  for (const key of ['T', 'D', 'R']) {
    const info = DATA.AXIS_INFO[key];
    const v = ch.axes[key];
    const iLow = opts.length;
    opts.push({ axis: key, d: -STEP });
    const iHigh = opts.length;
    opts.push({ axis: key, d: +STEP });
    html +=
      '<button class="growth-pick g-low ' + UI.sc(info.lowKey) + '" data-g="' + iLow + '">' +
      '<b>◀ ' + info.low + '</b><span>' + key + ' ' + v + ' → ' + Math.max(0, v - STEP) + '</span></button>' +
      '<span class="g-axis ax-' + key + '">' + key + '<i>' + v + '</i></span>' +
      '<button class="growth-pick g-high ' + UI.sc(info.highKey) + '" data-g="' + iHigh + '">' +
      '<b>' + info.high + ' ▶</b><span>' + key + ' ' + v + ' → ' + Math.min(100, v + STEP) + '</span></button>';
  }
  html += '</div>';
  const iKeep = opts.length;
  opts.push({ axis: null, d: 0 });
  html += '<button class="growth-pick g-keep" data-g="' + iKeep + '"><b>変化なし (中庸を保つ)</b></button>';
  UI.modal('レベルアップ — 魂の成長', html);
  UI.$('modal-close').style.display = 'none'; // 選択必須
  for (const btn of document.querySelectorAll('.growth-pick')) {
    btn.addEventListener('click', () => {
      const o = opts[Number(btn.dataset.g)];
      if (o.axis) {
        ch.axes[o.axis] = Math.max(0, Math.min(100, ch.axes[o.axis] + o.d));
        UI.log(ch.name + ' の ' + o.axis + '軸 → ' + ch.axes[o.axis], 'flux');
        GameState.refreshStats(ch, false);
        g.checkUnlocks(ch, m => UI.log(m, 'good'));
      } else {
        UI.log(ch.name + ' は中庸を保った。');
      }
      g.pendingGrowth.shift();
      g.save();
      renderAll();
      UI.$('modal-close').style.display = '';
      processGrowthQueue(done);
    });
  }
}

// ------------------------------------------------------------
// アイテム
// ------------------------------------------------------------
function openItemMenu(battleActor) {
  const entries = Object.keys(DATA.ITEMS).filter(id => (g.items[id] || 0) > 0);
  const btns = entries.map(id => ({
    label: DATA.ITEMS[id].name + ' ×' + g.items[id],
    title: DATA.ITEMS[id].desc,
    onClick: () => useItem(id, battleActor),
  }));
  if (!entries.length) {
    btns.push({ label: '(何も持っていない)', disabled: true, onClick: () => { } });
  }
  btns.push({
    label: '戻る',
    onClick: () => battleActor ? renderBattleCommands(battleActor) : renderExploreCommands(),
  });
  UI.renderCommands(btns, 'アイテム' + (battleActor ? ' (使用でターン消費)' : ' (探索中はターン消費なし)'));
}

function useItem(id, battleActor) {
  const done = () => {
    renderAll();
    if (battleActor) afterPlayerAction(battleActor);
    else { g.save(); renderExploreCommands(); }
  };
  if (id === 'potion') {
    selectAlly(battleActor, (a) => {
      g.items.potion--;
      const revive = a.hp <= 0;
      a.hp = Math.min(a.maxhp, Math.max(0, a.hp) + 50);
      UI.log(a.name + ' に Potion を使った。HP+' + 50 + (revive ? ' (蘇生！)' : ''), 'good');
      done();
    }, true);
  } else if (id === 'ether') {
    selectAlly(battleActor, (a) => {
      g.items.ether--;
      a.mp = Math.min(a.maxmp, a.mp + 20);
      UI.log(a.name + ' に Ether を使った。MP+20', 'good');
      done();
    });
  } else if (id === 'bomb') {
    if (!g.battle) { UI.log('戦闘中しか使えない。'); return openItemMenu(null); }
    selectTarget(battleActor || g.alive()[0], (t) => {
      g.items.bomb--;
      applyDamage(t, 50, 'Bomb (防御無視)');
      done();
    });
  }
}

// ------------------------------------------------------------
// 転職 / 隊列
// ------------------------------------------------------------
function openJobModal(idx) {
  const ch = g.party[idx];
  let html = '<p class="modal-note">' + UI.esc(ch.name) + ' — T:' + ch.axes.T +
    ' D:' + ch.axes.D + ' R:' + ch.axes.R + '</p>';
  for (const job of Object.values(DATA.JOBS)) {
    const unlocked = g.unlockedJobs.includes(job.id);
    const reqTxt = Logic.reqText(job.req);
    if (unlocked) {
      const cur = ch.job === job.id;
      html += '<button class="job-pick' + (cur ? ' current' : '') + '" data-job="' + job.id +
        '" data-member="' + idx + '"' + (cur ? ' disabled' : '') + '>' +
        '<b>' + job.name + '</b>' + (cur ? ' (現在)' : '') +
        '<span>' + job.desc + ' 固有技: ' + job.unique.name + '</span></button>';
    } else {
      const tier = job.priority >= 3 ? '上級職 (2軸)' : '特化職 (1軸)';
      html += '<div class="job-pick locked"><b>？？？ <small>' + tier + '</small></b>' +
        '<span>条件: ' + reqTxt + '</span></div>';
    }
  }
  UI.modal('クラスチェンジ', html);
  for (const btn of document.querySelectorAll('.job-pick[data-job]')) {
    btn.addEventListener('click', () => {
      const c = g.party[Number(btn.dataset.member)];
      c.job = btn.dataset.job;
      GameState.refreshStats(c, false);
      UI.log(c.name + ' は ' + DATA.JOBS[c.job].name + ' になった！', 'sys');
      UI.closeModal();
      g.save();
      renderAll();
    });
  }
}

// 新規開始からのみ呼ぶため、既存セーブの再開で繰り返し表示されない。
function showInitialJobGuide() {
  const unlocked = g.unlockedJobs.filter(id => id !== 'novice' && DATA.JOBS[id]);
  const novices = g.party.filter(ch => ch.job === 'novice');
  if (!unlocked.length || !novices.length) return;
  const jobNames = unlocked.map(id => UI.esc(DATA.JOBS[id].name)).join(' / ');
  UI.modal('転職できます',
    '<p class="job-hint">解放されたジョブ：<b>' + jobNames + '</b></p>' +
    '<p>Noviceのキャラは転職できます。この案内を閉じ、キャラ枠の「Novice」を押してジョブを選んでください。</p>');
}

function toggleRow(idx) {
  const ch = g.party[idx];
  ch.row = ch.row === 'front' ? 'back' : 'front';
  UI.log(ch.name + ' は' + (ch.row === 'front' ? '前衛' : '後衛') + 'に移動した。');
  g.save();
  renderAll();
}

function toggleLog() {
  const log = UI.$('log');
  const button = UI.$('log-toggle');
  const expanded = log.classList.toggle('expanded');
  button.textContent = expanded ? 'ログを短くする' : 'ログをすべて見る';
  button.setAttribute('aria-expanded', String(expanded));
  UI.$('screen-game').classList.toggle('is-log-expanded', expanded);
}

// ------------------------------------------------------------
// 終了処理
// ------------------------------------------------------------
function gameOver(reason) {
  g.phase = 'gameover';
  g.battle = null;
  GameState.clearSave();
  UI.$('end-title').textContent = 'GAME OVER';
  UI.$('end-msg').textContent = reason + ' — B' + g.floor + 'F / Lv' +
    Math.max(...g.party.map(c => c.level)) + ' の冒険だった。';
  UI.show('screen-end');
}

function gameClear() {
  g.phase = 'clear';
  g.battle = null;
  GameState.clearSave();
  UI.$('end-title').textContent = '🏆 DUNGEON CLEAR';
  UI.$('end-msg').textContent = 'B10Fの主を討ち取った！ 残り寿命 ' + g.life +
    ' / 到達Lv' + Math.max(...g.party.map(c => c.level)) + '。見事な冒険だった。';
  UI.show('screen-end');
}

document.addEventListener('DOMContentLoaded', () => {
  init();
  UI.$('btn-restart').addEventListener('click', () => location.reload());
});
