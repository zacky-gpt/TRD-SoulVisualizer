// ============================================================
// logic.js — 純関数 (ステータス算出 / ダメージ計算 / 判定)
// 6すくみ (Hex Cycle):
//   STR=物攻/魔防  INT=魔攻/鑑定  VIT=HP/最終軽減
//   AGI=回避/再行動  DEX=クリ/貫通/解除  MND=回復/物防
// ============================================================
'use strict';

const Logic = {};

// ---------- ステータス算出 ----------
// Base = 5 + Level×4, Stat = floor(Base × 軸値/50) × 種族補正 × ジョブ特化補正
Logic.calcStats = function (ch) {
  const base = 5 + ch.level * 4;
  const a = ch.axes;
  const raw = {
    STR: base * (a.T / 50),
    INT: base * ((100 - a.T) / 50),
    VIT: base * (a.D / 50),
    AGI: base * ((100 - a.D) / 50),
    DEX: base * (a.R / 50),
    MND: base * ((100 - a.R) / 50),
  };
  const race = (DATA.RACES[ch.race] || DATA.RACES.human).statMod;
  const job = (DATA.JOBS[ch.job] || DATA.JOBS.novice).statMod;
  const stats = {};
  for (const k of ['STR', 'INT', 'VIT', 'AGI', 'DEX', 'MND']) {
    stats[k] = Math.floor(raw[k] * (race[k] || 1) * (job[k] || 1));
  }
  return stats;
};

Logic.calcMaxHP = (ch, stats) => 20 + ch.level * 5 + stats.VIT * 3;
// MPは絞りぎみ: スキル使い放題を防ぎ、休息(寿命)との駆け引きを作る
Logic.calcMaxMP = (ch, stats) => 8 + ch.level * 1 + Math.floor(stats.INT * 0.6) + stats.MND * 1;

// ---------- カット率 (防御) ----------
Logic.physCut = (stats) => Math.min(0.8, stats.MND / 200); // 物理はMNDで受け流す
Logic.magCut  = (stats) => Math.min(0.8, stats.STR / 200); // 魔法はSTRで相殺する
Logic.vitCut  = (stats) => Math.min(0.4, stats.VIT * 0.002); // 最終軽減 (貫通不可)

// ---------- 回避 / クリティカル ----------
Logic.evadeChance = (defAGI, atkAGI) => Math.max(0, Math.min(0.75, (defAGI - atkAGI) * 0.025));
Logic.counterChance = Logic.evadeChance; // 同式で2段判定 (Mechanics Refinement)
Logic.critChance = (atkDEX, defDEX, bonus) =>
  Math.max(0, Math.min(0.95, 0.05 + (atkDEX - defDEX) * 0.02 + (bonus || 0)));
// クリ時: 防御カット率を 50%+(DEX差)×1% 無視 (min50% / max100%)
Logic.critPenetration = (atkDEX, defDEX) =>
  Math.max(0.5, Math.min(1.0, 0.5 + (atkDEX - defDEX) * 0.01));

// ---------- 攻撃力 ----------
// atkType: 'phys' (STR) | 'mag' (INT) | 'hyb' ((STR+INT)×0.6) | base:'DEX2' (DEX×2)
Logic.attackBase = function (stats, atkType, baseOverride) {
  if (baseOverride === 'DEX2') return stats.DEX * 2;
  if (atkType === 'phys') return stats.STR;
  if (atkType === 'mag') return stats.INT;
  // 'hyb' と通常攻撃 ('normal') はハイブリッド参照 (STR+INT)×0.6
  if (atkType === 'hyb' || atkType === 'normal') return (stats.STR + stats.INT) * 0.6;
  return stats.STR;
};

// ============================================================
// ダメージ解決の中核
// attacker/defender: { stats, axes, job, row, buffs }  (敵はrow/job省略可)
// opts: { atkType, pwr, sure, accCap, base, critBonus, forceCrit, rng }
// 戻り値: { hit, evaded, crit, dmg, counter, log[] }
// ============================================================
Logic.resolveAttack = function (attacker, defender, opts) {
  const rng = opts.rng || Math.random;
  const log = [];
  const atkType = opts.atkType;
  const aJob = DATA.JOBS[attacker.job] || { passive: {} };
  const dJob = DATA.JOBS[defender.job] || { passive: {} };
  const aStats = Logic.applyBuffStats(attacker);
  const dStats = Logic.applyBuffStats(defender);

  const result = { hit: false, evaded: false, crit: false, dmg: 0, counter: 0, log };

  // ---- 命中判定 (魔法は必中 / 物理・複合・通常攻撃は回避可) ----
  const evadable = atkType !== 'mag' && !opts.sure;
  if (evadable) {
    let defAGI = dStats.AGI;
    if (Logic.hasBuff(defender, 'evasion')) defAGI = Math.floor(defAGI * 1.5);
    let evaC = Logic.evadeChance(defAGI, aStats.AGI);
    if (opts.accCap) evaC = Math.max(evaC, 1 - opts.accCap); // HeavySlash: 命中80%上限
    if (rng() < evaC) {
      result.evaded = true;
      // カウンター判定 (2段目)
      if (rng() < Logic.counterChance(defAGI, aStats.AGI)) {
        result.counter = Math.floor(defAGI * 0.5);
        log.push('ソニックカウンター！');
      } else {
        log.push('回避された！');
      }
      return result;
    }
  }
  result.hit = true;

  // ---- クリティカル判定 ----
  const critC = Logic.critChance(aStats.DEX, dStats.DEX, (aJob.passive.crit || 0) + (opts.critBonus || 0));
  let pen = 0;
  if (opts.forceCrit || rng() < critC) {
    result.crit = true;
    pen = Logic.critPenetration(aStats.DEX, dStats.DEX);
    log.push('クリティカル！ (貫通 ' + Math.round(pen * 100) + '%)');
  }

  // ---- 攻撃力 ----
  const basePow = Logic.attackBase(aStats, atkType, opts.base);
  let jobMul = 1.0;
  if (atkType === 'phys' && aJob.passive.physDmg) jobMul = aJob.passive.physDmg;
  if (atkType === 'mag' && aJob.passive.magDmg) jobMul = aJob.passive.magDmg;
  if (atkType === 'hyb') jobMul = Math.max(aJob.passive.physDmg || 1, aJob.passive.magDmg || 1);
  let atkPower = basePow * (opts.pwr || 1.0) * jobMul;

  // 後衛の物理与ダメ減衰 (魔法は無補正)
  if (attacker.row === 'back' && atkType !== 'mag') atkPower *= DATA.CONST.BACKROW_PHYS;

  // ---- 防御適用 ----
  let dmg;
  if (atkType === 'normal') {
    // ★ 通常攻撃 (Spectrum Strike): T軸比率で物魔分割 → 個別カット → 合算
    const rP = attacker.axes.T / 100;
    const rM = (100 - attacker.axes.T) / 100;
    const cutP = Logic.physCut(dStats) * (1 - pen);
    const cutM = Logic.magCut(dStats) * (1 - pen);
    dmg = atkPower * rP * (1 - cutP) + atkPower * rM * (1 - cutM);
  } else if (atkType === 'hyb') {
    // 複合スキル: 50/50 分割で両防御に当てる
    const cutP = Logic.physCut(dStats) * (1 - pen);
    const cutM = Logic.magCut(dStats) * (1 - pen);
    dmg = atkPower * 0.5 * (1 - cutP) + atkPower * 0.5 * (1 - cutM);
  } else {
    const cut = (atkType === 'mag' ? Logic.magCut(dStats) : Logic.physCut(dStats)) * (1 - pen);
    dmg = atkPower * (1 - cut);
  }

  // ---- VIT最終軽減 (貫通不可) ----
  dmg *= (1 - Logic.vitCut(dStats));

  // ---- 被ダメ側の補正 ----
  if (dJob.passive.dmgTaken) dmg *= dJob.passive.dmgTaken;             // Guardian
  if (defender.row === 'back' && atkType !== 'mag') dmg *= DATA.CONST.BACKROW_PHYS;
  if (Logic.hasBuff(defender, 'ironwall_party')) dmg *= 0.5;           // IronWall
  if (Logic.hasBuff(defender, 'mantra_party')) dmg *= 0.6;             // Mantra (Monk)

  // ---- 防御アクション (Parry/Guard) ----
  const stance = defender.stance;
  if (stance === 'parry' && atkType !== 'mag') {
    const cutRate = 0.5 + rng() * 0.5; // 50〜100%
    dmg *= (1 - cutRate);
    log.push('パリィ！ (' + Math.round(cutRate * 100) + '%カット)');
    if (cutRate >= 0.9) {
      result.counter = Math.max(dStats.AGI, dStats.VIT);
      log.push('ジャストパリィ！反撃！');
    }
  } else if (stance === 'guard') {
    const cutRate = 0.75 + rng() * 0.25; // 75〜100%
    dmg *= (1 - cutRate);
    log.push('ガード！ (' + Math.round(cutRate * 100) + '%カット)');
    if (cutRate >= 0.9) {
      result.counter = Math.floor(dStats.VIT * 1.5);
      log.push('シールドバッシュ！');
    }
  }

  result.dmg = Math.max(1, Math.floor(dmg));
  return result;
};

// ---------- バフ処理 ----------
Logic.hasBuff = (unit, id) => (unit.buffs || []).some(b => b.id === id && b.turns > 0);
Logic.applyBuffStats = function (unit) {
  const s = Object.assign({}, unit.stats);
  if (Logic.hasBuff(unit, 'focus')) s.DEX = Math.floor(s.DEX * 1.5);
  return s;
};

// ---------- 回復 ----------
Logic.healAmount = function (caster) {
  const job = DATA.JOBS[caster.job] || { passive: {} };
  return Math.floor((caster.stats.MND * 1.5 + 20) * (job.passive.heal || 1));
};
Logic.restRecover = (stats) => ({
  hp: Math.floor(30 + stats.MND * 1.0),
  mp: Math.floor(10 + stats.MND * 0.5),
});

// ---------- 再行動 (AGI) ----------
Logic.extraActChance = function (unit) {
  const job = DATA.JOBS[unit.job] || { passive: {} };
  return Math.max(0, (unit.stats.AGI - 50) * 0.005 + (job.passive.extraAct || 0));
};

// ---------- 命中率の事前計算 (UI表示用) ----------
Logic.hitChance = function (attacker, defender, opts) {
  if (opts.atkType === 'mag' || opts.sure) return 1.0; // 必中
  const aStats = Logic.applyBuffStats(attacker);
  const dStats = Logic.applyBuffStats(defender);
  let defAGI = dStats.AGI;
  if (Logic.hasBuff(defender, 'evasion')) defAGI = Math.floor(defAGI * 1.5);
  let evaC = Logic.evadeChance(defAGI, aStats.AGI);
  if (opts.accCap) evaC = Math.max(evaC, 1 - opts.accCap);
  return Math.max(0.05, 1 - evaC);
};

// ---------- 軸スキル取得 ----------
Logic.getAxisSkill = (list, val) => list.find(s => val <= s.max);
Logic.getSkills = function (ch) {
  return {
    tSkill: Logic.getAxisSkill(DATA.AXIS_SKILLS.T, ch.axes.T),
    rSkill: Logic.getAxisSkill(DATA.AXIS_SKILLS.R, ch.axes.R),
    dSkill: Logic.getAxisSkill(DATA.DEFENSE_SKILLS, ch.axes.D),
  };
};

// ---------- ジョブ解禁判定 ----------
Logic.meetsReq = function (ch, req) {
  if (!req) return true;
  const need = req.level || DATA.CONST.T2_LEVEL;
  if (ch.level < need) return false;
  const one = (r) => {
    const v = ch.axes[r.axis];
    return r.dir === 'high' ? v >= r.val : v <= r.val;
  };
  return req.axes ? req.axes.every(one) : one(req); // 2軸(T3)/1軸(T2)両対応
};

Logic.jobGaps = function (ch, req) {
  if (!req) return [];
  const levelGap = (req.level || DATA.CONST.T2_LEVEL) - ch.level;
  const gaps = levelGap > 0 ? ['Lvあと' + levelGap] : [];
  for (const rule of req.axes || [req]) {
    const delta = rule.val - ch.axes[rule.axis];
    if ((rule.dir === 'high' && delta > 0) || (rule.dir === 'low' && delta < 0)) {
      gaps.push(rule.axis + 'を' + (delta > 0 ? '+' : '−') + Math.abs(delta));
    }
  }
  return gaps;
};

// 解禁条件の表示テキスト
Logic.reqText = function (req) {
  if (!req) return '初期職';
  const list = req.axes || [req];
  const axisTxt = list.map(r => {
    const info = DATA.AXIS_INFO[r.axis];
    const pole = r.dir === 'high' ? info.highKey : info.lowKey;
    return r.axis + (r.dir === 'high' ? '≧' : '≦') + r.val + ' (' + pole + '寄り)';
  }).join(' かつ ');
  const lv = req.level || DATA.CONST.T2_LEVEL;
  return (lv > 1 ? 'Lv' + lv + '以上 / ' : '') + axisTxt;
};

Logic.checkJobUnlock = function (ch, unlockedJobs) {
  const newly = [];
  for (const job of Object.values(DATA.JOBS)) {
    if (!job.req || unlockedJobs.includes(job.id)) continue;
    if (Logic.meetsReq(ch, job.req)) newly.push(job.id);
  }
  return newly;
};

// ---------- 敵生成 ----------
Logic.makeEnemy = function (enemyId, floor) {
  const def = DATA.ENEMIES[enemyId];
  const level = Math.max(1, floor + def.lvOff - (!def.boss && floor >= 3 && floor <= 7 ? 1 : 0));
  const e = {
    id: def.id, name: def.name, level, axes: Object.assign({}, def.axes),
    race: 'human', job: null, row: 'front', buffs: [], stance: null,
    isEnemy: true, boss: !!def.boss,
  };
  e.stats = Logic.calcStats(e);
  // 通常敵: 3人パーティに合わせた底上げ / ボス: 定義ごとの個別倍率
  const mul = def.statMul || (def.boss ? 1.35 : DATA.CONST.ENEMY_MUL);
  for (const k in e.stats) e.stats[k] = Math.floor(e.stats[k] * mul);
  e.maxhp = Math.floor(Logic.calcMaxHP(e, e.stats) * (def.hpMul || 1));
  e.hp = e.maxhp;
  e.ai = def.ai || DATA.ENEMY_AI[def.id] || {};
  return e;
};

// ---------- 経験値 ----------
Logic.expForKill = (enemyLevel) => DATA.CONST.EXP_BASE + enemyLevel * DATA.CONST.EXP_PER_LV;

// ============================================================
// バランス検証用シミュレータ (コンソールから: Logic.simulateBattle('fighter','slime',100))
// ============================================================
Logic.simulateBattle = function (presetId, enemyId, n, floor) {
  n = n || 100; floor = floor || 1;
  const preset = DATA.PRESETS.find(p => p.id === presetId);
  if (!preset) return 'unknown preset: ' + presetId;
  let wins = 0, totalTurns = 0;
  for (let i = 0; i < n; i++) {
    const ch = {
      name: 'Sim', race: 'human', level: floor, axes: Object.assign({}, preset.axes),
      job: 'novice', row: 'front', buffs: [], stance: null,
    };
    ch.stats = Logic.calcStats(ch);
    ch.maxhp = Logic.calcMaxHP(ch, ch.stats);
    ch.hp = ch.maxhp;
    const en = Logic.makeEnemy(enemyId, floor);
    let turns = 0;
    while (ch.hp > 0 && en.hp > 0 && turns < 50) {
      turns++;
      const r1 = Logic.resolveAttack(ch, en, { atkType: 'normal', pwr: 1.0, base: null });
      if (r1.hit) en.hp -= r1.dmg;
      if (r1.counter) ch.hp -= r1.counter;
      if (en.hp <= 0) break;
      const r2 = Logic.resolveAttack(en, ch, { atkType: 'normal', pwr: 1.0 });
      if (r2.hit) ch.hp -= r2.dmg;
      if (r2.counter) en.hp -= r2.counter;
    }
    if (en.hp <= 0) { wins++; totalTurns += turns; }
  }
  return presetId + ' vs ' + enemyId + ' (F' + floor + '): win ' +
    (wins / n * 100).toFixed(0) + '%, avg ' + (wins ? (totalTurns / wins).toFixed(1) : '-') + ' turns';
};
