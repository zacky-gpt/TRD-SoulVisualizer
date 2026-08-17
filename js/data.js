// ============================================================
// data.js — 定数定義 (Jobs, Enemies, Items, Races, Skills, Presets)
// ============================================================
'use strict';

const DATA = {};

// ---- 種族 (拡張の器: human のみ実装。statMod は乗算補正) ----
DATA.RACES = {
  human: { id: 'human', name: 'Human', statMod: {} }, // 全1.0
  // 例: elf: { statMod: { INT: 1.1, VIT: 0.9 } } を追加すれば動く
};

// ---- 軸の意味 (UI表示用: 左極 ⇔ 右極) ----
DATA.AXIS_INFO = {
  T: { name: 'T (Temperature)', low: 'INT 知性/氷', high: 'STR 筋力/火', lowKey: 'INT', highKey: 'STR' },
  D: { name: 'D (Depth)',       low: 'AGI 敏捷/風', high: 'VIT 耐久/土', lowKey: 'AGI', highKey: 'VIT' },
  R: { name: 'R (Rigidity)',    low: 'MND 精神/水', high: 'DEX 技術/雷', lowKey: 'MND', highKey: 'DEX' },
};

// ---- 敵のSVGアート (viewBox 0 0 64 64 / 外部画像なし・単体生成) ----
DATA.ART = {
  slime: '<ellipse cx="32" cy="44" rx="24" ry="16" fill="#4dd0a5" opacity=".85"/>' +
    '<path d="M8 44c0-16 10-26 24-26s24 10 24 26z" fill="#66e6bd" opacity=".7"/>' +
    '<circle cx="24" cy="40" r="3.5" fill="#0a2a20"/><circle cx="40" cy="40" r="3.5" fill="#0a2a20"/>' +
    '<ellipse cx="22" cy="30" rx="5" ry="3" fill="#fff" opacity=".35"/>',
  bat: '<path d="M32 30 L6 18 L12 34 L4 32 L18 44 Z" fill="#8e7bc9"/>' +
    '<path d="M32 30 L58 18 L52 34 L60 32 L46 44 Z" fill="#8e7bc9"/>' +
    '<ellipse cx="32" cy="34" rx="8" ry="11" fill="#6b5ba8"/>' +
    '<path d="M26 22 L28 14 L32 22 L36 14 L38 22 Z" fill="#6b5ba8"/>' +
    '<circle cx="29" cy="31" r="2" fill="#ffd54f"/><circle cx="35" cy="31" r="2" fill="#ffd54f"/>',
  skeleton: '<path d="M20 22a12 12 0 0 1 24 0v10c0 6-4 8-12 8s-12-2-12-8z" fill="#e8e3d3"/>' +
    '<circle cx="26" cy="27" r="4" fill="#2b2b33"/><circle cx="38" cy="27" r="4" fill="#2b2b33"/>' +
    '<path d="M30 34h4v4h-4z" fill="#2b2b33"/>' +
    '<rect x="30" y="42" width="4" height="18" fill="#e8e3d3"/>' +
    '<rect x="18" y="46" width="28" height="3" rx="1.5" fill="#e8e3d3"/>' +
    '<rect x="20" y="53" width="24" height="3" rx="1.5" fill="#e8e3d3"/>',
  magician: '<path d="M32 8 L48 46 H16 Z" fill="#5c6bc0"/>' +
    '<circle cx="32" cy="32" r="7" fill="#f5d5b0"/>' +
    '<path d="M32 8 L44 34 H20 Z" fill="#7986cb" opacity=".8"/>' +
    '<circle cx="29" cy="31" r="1.6" fill="#1a1a2e"/><circle cx="35" cy="31" r="1.6" fill="#1a1a2e"/>' +
    '<rect x="50" y="18" width="3" height="38" rx="1.5" fill="#8d6e63"/>' +
    '<circle cx="51.5" cy="16" r="5" fill="#4fc3f7" opacity=".9"/>',
  golem: '<rect x="14" y="24" width="36" height="30" rx="4" fill="#8d7b6b"/>' +
    '<rect x="20" y="10" width="24" height="18" rx="3" fill="#a08a76"/>' +
    '<circle cx="27" cy="19" r="3" fill="#ff7043"/><circle cx="37" cy="19" r="3" fill="#ff7043"/>' +
    '<rect x="4" y="28" width="10" height="22" rx="3" fill="#7a6a5c"/>' +
    '<rect x="50" y="28" width="10" height="22" rx="3" fill="#7a6a5c"/>' +
    '<path d="M18 38h28M18 46h28" stroke="#5e5045" stroke-width="2"/>',
  bee: '<ellipse cx="32" cy="38" rx="13" ry="17" fill="#ffca28"/>' +
    '<path d="M19 32h26M19 40h26M22 48h20" stroke="#3e2723" stroke-width="4"/>' +
    '<circle cx="32" cy="18" r="8" fill="#3e2723"/>' +
    '<circle cx="29" cy="17" r="2" fill="#fff"/><circle cx="35" cy="17" r="2" fill="#fff"/>' +
    '<ellipse cx="16" cy="28" rx="9" ry="5" fill="#b3e5fc" opacity=".7" transform="rotate(-25 16 28)"/>' +
    '<ellipse cx="48" cy="28" rx="9" ry="5" fill="#b3e5fc" opacity=".7" transform="rotate(25 48 28)"/>' +
    '<path d="M32 55 L29 62 L35 62 Z" fill="#3e2723"/>',
  overlord: '<path d="M14 26h36v22c0 8-8 12-18 12s-18-4-18-12z" fill="#7b1fa2"/>' +
    '<path d="M12 26 L18 8 L24 20 L32 6 L40 20 L46 8 L52 26 Z" fill="#ce93d8"/>' +
    '<circle cx="25" cy="38" r="4" fill="#ff1744"/><circle cx="39" cy="38" r="4" fill="#ff1744"/>' +
    '<path d="M24 50 q8 6 16 0" stroke="#ce93d8" stroke-width="2.5" fill="none"/>',
  dungeonlord: '<path d="M32 4 L54 20 V44 L32 60 L10 44 V20 Z" fill="#37474f"/>' +
    '<path d="M32 12 L46 23 V41 L32 52 L18 41 V23 Z" fill="#546e7a"/>' +
    '<path d="M6 16 L16 6 L18 20 Z" fill="#263238"/><path d="M58 16 L48 6 L46 20 Z" fill="#263238"/>' +
    '<circle cx="32" cy="32" r="9" fill="#ffca28" opacity=".95"/>' +
    '<circle cx="32" cy="32" r="4" fill="#bf360c"/>',
};

// ---- パーティ作成プリセット (TDR初期値) ----
DATA.PRESETS = [
  { id: 'fighter',  name: '戦士型',     desc: 'STR/VIT寄り。前衛の壁兼アタッカー', axes: { T: 70, D: 65, R: 50 } },
  { id: 'mage',     name: '魔法型',     desc: 'INT寄り。必中魔法で削る',           axes: { T: 25, D: 40, R: 55 } },
  { id: 'priest',   name: '僧侶型',     desc: 'MND寄り。回復と物理受け',           axes: { T: 40, D: 55, R: 25 } },
  { id: 'thief',    name: '盗賊型',     desc: 'AGI/DEX寄り。回避と罠解除',         axes: { T: 50, D: 28, R: 70 } },
  { id: 'sniper',   name: '狙撃型',     desc: 'DEX特化。クリティカルで貫く',       axes: { T: 55, D: 45, R: 80 } },
  { id: 'balance',  name: 'バランス型', desc: '全て中庸。Novice適性・器用貧乏',    axes: { T: 50, D: 50, R: 50 } },
];

// ---- ジョブ定義 ----
// req: 条件関数への入力 { axis: 'T'|'D'|'R', dir: 'high'|'low', val } / null=初期
// statMod: 特化ステータス補正 (最終ステータスに乗算, 特化1系統のみ)
// passive: ダメージ/確率系の補正
// unique: ジョブ固有スキル (CD制, MP不使用)
DATA.JOBS = {
  novice: {
    id: 'novice', name: 'Novice', req: null, priority: 1,
    statMod: {}, passive: {},
    desc: '基本職。各ジョブに強力な固有技が存在する。',
    unique: { id: 'guts', name: 'Guts', type: 'buff', cd: 15, dur: 3,
      desc: '食いしばり(3T)。致死ダメージをHP1で耐える。' },
  },
  warrior: {
    id: 'warrior', name: 'Warrior', req: { axis: 'T', dir: 'high', val: 70 }, priority: 2,
    statMod: { STR: 1.15 }, passive: { physDmg: 1.2 },
    desc: 'STR特化。物理与ダメ×1.2 / STR+15%。',
    unique: { id: 'braver', name: 'Braver', type: 'attack', atkType: 'phys', pwr: 2.5, cd: 8,
      desc: '超火力の一撃 (物理2.5倍)。' },
  },
  wizard: {
    id: 'wizard', name: 'Wizard', req: { axis: 'T', dir: 'low', val: 30 }, priority: 2,
    statMod: { INT: 1.15 }, passive: { magDmg: 1.2 },
    desc: 'INT特化。魔法与ダメ×1.2 / INT+15%。',
    unique: { id: 'meteor', name: 'Meteor', type: 'attack', atkType: 'mag', pwr: 1.8, target: 'all', cd: 8,
      desc: '敵全体に必中魔法 (1.8倍)。' },
  },
  guardian: {
    id: 'guardian', name: 'Guardian', req: { axis: 'D', dir: 'high', val: 70 }, priority: 2,
    statMod: { VIT: 1.15 }, passive: { dmgTaken: 0.85 },
    desc: 'VIT特化。被ダメ×0.85 / VIT+15%。',
    unique: { id: 'ironwall', name: 'IronWall', type: 'buff', cd: 10, dur: 2,
      desc: '鉄壁(2T)。パーティ全体の被ダメを50%カット。' },
  },
  rogue: {
    id: 'rogue', name: 'Rogue', req: { axis: 'D', dir: 'low', val: 30 }, priority: 2,
    statMod: { AGI: 1.15 }, passive: { extraAct: 0.10 },
    desc: 'AGI特化。再行動率+10% / AGI+15%。',
    unique: { id: 'fleet', name: 'FleetAttack', type: 'attack', atkType: 'phys', pwr: 0.9, hits: 2, cd: 6,
      desc: '神速の2連撃 (0.9倍×2)。' },
  },
  hunter: {
    id: 'hunter', name: 'Hunter', req: { axis: 'R', dir: 'high', val: 70 }, priority: 2,
    statMod: { DEX: 1.15 }, passive: { crit: 0.10 },
    desc: 'DEX特化。クリ率+10% / DEX+15%。',
    unique: { id: 'snipe', name: 'Snipe', type: 'attack', atkType: 'phys', pwr: 1.2, base: 'DEX2', critBonus: 0.5, cd: 8,
      desc: '急所撃ち (DEX×2参照, クリ率+50%)。' },
  },
  cleric: {
    id: 'cleric', name: 'Cleric', req: { axis: 'R', dir: 'low', val: 30 }, priority: 2,
    statMod: { MND: 1.15 }, passive: { heal: 1.25 },
    desc: 'MND特化。回復量×1.25 / MND+15%。',
    unique: { id: 'sanctuary', name: 'Sanctuary', type: 'healAll', ratio: 0.4, cd: 10,
      desc: '聖域。パーティ全員のHPを最大値の40%回復。' },
  },
  // ---- T3: 2軸特化の上級職 ----
  paladin: {
    id: 'paladin', name: 'Paladin', priority: 3,
    req: { level: 8, axes: [{ axis: 'T', dir: 'high', val: 78 }, { axis: 'D', dir: 'high', val: 78 }] },
    statMod: { STR: 1.1, VIT: 1.1 }, passive: { physDmg: 1.15, dmgTaken: 0.9 },
    desc: '聖騎士 (STR+VIT)。物理×1.15 / 被ダメ×0.9。',
    unique: { id: 'holyblade', name: 'HolyBlade', type: 'attack', atkType: 'hyb', pwr: 2.2, cd: 8,
      desc: '聖剣の一閃 (複合2.2倍)。' },
  },
  reaper: {
    id: 'reaper', name: 'Reaper', priority: 3,
    req: { level: 8, axes: [{ axis: 'T', dir: 'low', val: 22 }, { axis: 'R', dir: 'high', val: 78 }] },
    statMod: { INT: 1.1, DEX: 1.1 }, passive: { magDmg: 1.15, crit: 0.10 },
    desc: '死神 (INT+DEX)。魔法×1.15 / クリ率+10%。',
    unique: { id: 'soulreap', name: 'SoulReap', type: 'attack', atkType: 'mag', pwr: 1.8, critBonus: 0.3, cd: 8,
      desc: '魂刈り (必中魔法1.8倍, クリ率+30%)。' },
  },
  berserker: {
    id: 'berserker', name: 'Berserker', priority: 3,
    req: { level: 8, axes: [{ axis: 'T', dir: 'high', val: 78 }, { axis: 'D', dir: 'low', val: 22 }] },
    statMod: { STR: 1.1, AGI: 1.1 }, passive: { physDmg: 1.2, extraAct: 0.10 },
    desc: '狂戦士 (STR+AGI)。物理×1.2 / 再行動+10%。',
    unique: { id: 'rampage', name: 'Rampage', type: 'attack', atkType: 'phys', pwr: 1.1, hits: 2, cd: 8,
      desc: '暴走連撃 (1.1倍×2)。' },
  },
  sage: {
    id: 'sage', name: 'Sage', priority: 3,
    req: { level: 8, axes: [{ axis: 'T', dir: 'low', val: 22 }, { axis: 'R', dir: 'low', val: 22 }] },
    statMod: { INT: 1.1, MND: 1.1 }, passive: { magDmg: 1.15, heal: 1.25 },
    desc: '賢者 (INT+MND)。魔法×1.15 / 回復×1.25。',
    unique: { id: 'genesis', name: 'Genesis', type: 'healAll', ratio: 0.3, mpGain: 8, cd: 10,
      desc: '創世。全員HP30%回復＋MP8回復。' },
  },
  monk: {
    id: 'monk', name: 'Monk', priority: 3,
    req: { level: 8, axes: [{ axis: 'D', dir: 'high', val: 78 }, { axis: 'R', dir: 'low', val: 22 }] },
    statMod: { VIT: 1.1, MND: 1.1 }, passive: { dmgTaken: 0.85, heal: 1.15 },
    desc: '修行僧 (VIT+MND)。被ダメ×0.85 / 回復×1.15。',
    unique: { id: 'mantra', name: 'Mantra', type: 'buff', cd: 10, dur: 2,
      desc: '真言(2T)。パーティの被ダメ40%カット。' },
  },
  ninja: {
    id: 'ninja', name: 'Ninja', priority: 3,
    req: { level: 8, axes: [{ axis: 'D', dir: 'low', val: 22 }, { axis: 'R', dir: 'high', val: 78 }] },
    statMod: { AGI: 1.1, DEX: 1.1 }, passive: { crit: 0.10, extraAct: 0.10 },
    desc: '忍 (AGI+DEX)。クリ率+10% / 再行動+10%。',
    unique: { id: 'assassinate', name: 'Assassinate', type: 'attack', atkType: 'phys', pwr: 1.5, critBonus: 1.0, cd: 8,
      desc: '暗殺 (1.5倍, 必ずクリティカル)。' },
  },
};

// ---- 軸スキル (TDR軸値で決まる。Battle Skill仕様書準拠) ----
// T軸: 攻撃 / R軸: テクニカル。D軸は防御アクション(getDefenseSkill)。
DATA.AXIS_SKILLS = {
  T: [
    { max: 30,  id: 'icebolt',    name: 'IceBolt',    mp: 15, atkType: 'mag',  pwr: 1.5, sure: true,
      desc: '氷の槍。必中魔法 (INT 1.5倍)。' },
    { max: 69,  id: 'fireblade',  name: 'FireBlade',  mp: 7,  atkType: 'hyb',  pwr: 1.3,
      desc: '炎の剣。複合属性 (STR+INT 1.3倍)。' },
    { max: 100, id: 'heavyslash', name: 'HeavySlash', mp: 5,  atkType: 'phys', pwr: 1.6, accCap: 0.8,
      desc: '大振りな一撃 (STR 1.6倍, 命中80%上限)。' },
  ],
  R: [
    { max: 30,  id: 'heal',     name: 'Heal',     mp: 10, type: 'heal',
      desc: '癒やしの光。MND×1.5+20 回復。' },
    { max: 69,  id: 'focus',    name: 'Focus',    mp: 0,  type: 'buff', dur: 1,
      desc: '精神統一。次ターンの DEX×1.5。' },
    { max: 100, id: 'headshot', name: 'Headshot', mp: 8,  atkType: 'phys', pwr: 1.0, base: 'DEX2',
      desc: '狙撃。DEX×2 を参照する物理攻撃。' },
  ],
};

// D軸: 防御アクション (そのターンの被弾に適用)
DATA.DEFENSE_SKILLS = [
  { max: 30,  id: 'evasion', name: 'Evasion', desc: '回避専念。AGI×1.5で回避判定。' },
  { max: 69,  id: 'parry',   name: 'Parry',   desc: '受け流し。物理50〜100%カット。90%以上でカウンター。' },
  { max: 100, id: 'guard',   name: 'Guard',   desc: '鉄壁。75〜100%カット。90%以上でシールドバッシュ。' },
];

// ---- アイテム ----
DATA.ITEMS = {
  potion: { id: 'potion', name: 'Potion', max: 3, desc: 'HP50回復。戦闘不能者にも使える(蘇生)。' },
  ether:  { id: 'ether',  name: 'Ether',  max: 3, desc: 'MP20回復。' },
  bomb:   { id: 'bomb',   name: 'Bomb',   max: 3, desc: '敵に防御無視の50ダメージ。' },
  // clock はインベントリに入らず即時発動 (寿命+10)
};

// ---- 敵図鑑 (axes からステータス算出。各特化の教科書) ----
DATA.ENEMIES = {
  slime:    { id: 'slime',    name: 'Slime',    axes: { T: 45, D: 55, R: 15 }, lvOff: 0,
              trait: '物理を受け流す流動体。魔法かDEXで貫け。' },
  bat:      { id: 'bat',      name: 'Bat',      axes: { T: 40, D: 15, R: 50 }, lvOff: 0,
              trait: '超回避。必中の魔法が特効。' },
  skeleton: { id: 'skeleton', name: 'Skeleton', axes: { T: 80, D: 50, R: 45 }, lvOff: 1,
              trait: '骨は魔力を拡散する(高魔防)。物理で殴り合え。' },
  magician: { id: 'magician', name: 'Magician', axes: { T: 18, D: 45, R: 55 }, lvOff: 1,
              trait: '必中の魔法弾。接近して物理で潰せ。' },
  golem:    { id: 'golem',    name: 'Golem',    axes: { T: 55, D: 88, R: 50 }, lvOff: 2,
              trait: '圧倒的HP。防御は薄い、手数で削れ。' },
  bee:      { id: 'bee',      name: 'Bee',      axes: { T: 50, D: 40, R: 88 }, lvOff: 1,
              trait: '巨大針の急所狙い(高クリ)。VITで受けろ。' },
  // ボス (statMul/hpMul で個別に強さを調整。ai で行動パターンを定義)
  overlord: {
    id: 'overlord', name: 'Overlord', axes: { T: 70, D: 65, R: 60 }, lvOff: 3, boss: true,
    statMul: 1.45, hpMul: 2.3,
    ai: { charge: 0.35, strong: 0.3 },
    trait: '5Fの支配者。渾身の一撃を溜める。',
  },
  dungeonlord: {
    id: 'dungeonlord', name: 'Dungeon Lord', axes: { T: 60, D: 78, R: 75 }, lvOff: 4, boss: true,
    statMul: 1.45, hpMul: 2.15,
    // 単体では3人パーティに手数で負けるため、全体魔法で前衛の壁を無視する
    ai: { magic: 0.4, aoe: true, magicPwr: 0.85, charge: 0.35 },
    trait: '最深部の主。全体を焼く魔法と渾身の一撃を持つ。',
  },
};

// ---- 通常敵の行動パターン (未定義なら通常攻撃のみ) ----
DATA.ENEMY_AI = {
  magician: { magic: 1.0, magicPwr: 1.2 },   // 常に必中魔法 (単体)
  golem: { charge: 0.35 },                   // タメ攻撃
};

// 階層ごとの出現テーブル
DATA.FLOOR_TABLE = [
  /* 1F */ ['slime', 'bat'],
  /* 2F */ ['slime', 'bat', 'skeleton'],
  /* 3F */ ['skeleton', 'magician', 'slime'],
  /* 4F */ ['magician', 'bee', 'skeleton'],
  /* 5F */ ['bee', 'golem'],            // + ボス overlord
  /* 6F */ ['golem', 'bee', 'magician'],
  /* 7F */ ['skeleton', 'golem', 'bee'],
  /* 8F */ ['magician', 'golem', 'bee'],
  /* 9F */ ['golem', 'bee', 'skeleton'],
  /* 10F */ ['golem', 'bee'],           // + ボス dungeonlord
];

// ---- 探索イベント確率 (TDR変動抑えめ: 磁場変動 5%, ±3) ----
DATA.EXPLORE = {
  battle: 0.60, chest: 0.10, flux: 0.05, nothing: 0.25,
  fluxAmount: 3,          // 磁場変動の変化量 (旧±5 → ±3)
  fluxResistCost: 1,      // 「踏ん張る」の追加寿命コスト
  stairsPity: 0.10,       // 探索回数×10%
};

// ---- 各種定数 ----
DATA.CONST = {
  LIFE_START: 55,
  REST_COST: 2,
  MAX_FLOOR: 10,
  BOSS_FLOORS: { 5: 'overlord', 10: 'dungeonlord' },
  EXP_BASE: 14, EXP_PER_LV: 5,
  NEXT_START: 60, NEXT_RATE: 1.24,    // Lv ≒ 階層+1 で推移し、F10でLv11前後 (敵と同等)
  T2_LEVEL: 1,            // 特化職(1軸)の必要レベル
  T3_LEVEL: 8,            // 上級職(2軸)の必要レベル
  BACKROW_PHYS: 0.7,      // 後衛: 物理与ダメ・被物理ダメ×0.7
  ENEMY_MUL: 1.15,        // 通常敵のステータス倍率 (3人パーティ対応)
  GROWTH_STEP: 2,         // レベルアップ時のTDR選択変動量 (±2)
  SAVE_KEY: 'tdrgame_save_v2',
};
