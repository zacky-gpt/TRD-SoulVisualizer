// ============================================================
// state.js — GameState (パーティ / 階層 / 寿命 / セーブ・ロード)
// ============================================================
'use strict';

class GameState {
  constructor() {
    this.reset();
  }

  reset() {
    this.phase = 'title';        // title | create | explore | battle | chest | flux | gameover | clear
    this.party = [];             // Character[] (人数ハードコードなし)
    this.floor = 1;
    this.life = DATA.CONST.LIFE_START;
    this.exploreCount = 0;       // 現階層での探索回数 (Pity用)
    this.stairsFound = false;
    this.unlockedJobs = ['novice'];
    this.items = { potion: 1, ether: 1, bomb: 0 };
    this.battle = null;          // { enemies: [], order: [], turnIdx, actIdx }
    this.pendingFlux = null;     // { axis, dir, target } 磁場変動の予告
    this.pendingGrowth = [];     // レベルアップ時のTDR選択待ち [{memberIdx}]
    this.bossDefeated = {};      // { 5: true, ... }
  }

  // ---- キャラクター生成 ----
  static makeCharacter(name, presetId, row) {
    const preset = DATA.PRESETS.find(p => p.id === presetId) || DATA.PRESETS[5];
    const ch = {
      name: name || 'Adventurer',
      race: 'human',                          // 拡張の器
      level: 1, exp: 0, next: DATA.CONST.NEXT_START,
      axes: Object.assign({}, preset.axes),
      job: 'novice',
      row: row || 'front',                    // 'front' | 'back'
      buffs: [], stance: null,
      cd: {},                                 // { skillId: 残りCD }
    };
    GameState.refreshStats(ch, true);
    return ch;
  }

  static refreshStats(ch, full) {
    ch.stats = Logic.calcStats(ch);
    ch.maxhp = Logic.calcMaxHP(ch, ch.stats);
    ch.maxmp = Logic.calcMaxMP(ch, ch.stats);
    if (full) { ch.hp = ch.maxhp; ch.mp = ch.maxmp; }
    else {
      ch.hp = Math.min(ch.hp, ch.maxhp);
      ch.mp = Math.min(ch.mp, ch.maxmp);
    }
  }

  alive() { return this.party.filter(c => c.hp > 0); }
  frontRow() {
    const f = this.alive().filter(c => c.row === 'front');
    return f.length ? f : this.alive(); // 前衛全滅時は後衛が晒される
  }

  // ---- 経験値付与 → レベルアップ (余剰持ち越しなし: Nextのみ減算) ----
  gainExp(amount, logFn) {
    for (const ch of this.alive()) {
      ch.exp += amount;
      while (ch.exp >= ch.next) {
        ch.exp -= ch.next;
        ch.next = Math.floor(ch.next * DATA.CONST.NEXT_RATE);
        ch.level++;
        GameState.refreshStats(ch, false);
        // レベルアップ時は少し回復
        ch.hp = Math.min(ch.maxhp, ch.hp + Math.floor(ch.maxhp * 0.2));
        ch.mp = Math.min(ch.maxmp, ch.mp + Math.floor(ch.maxmp * 0.2));
        if (logFn) logFn(ch.name + ' は Lv' + ch.level + ' に上がった！');
        this.pendingGrowth.push({ memberIdx: this.party.indexOf(ch) }); // TDR成長の選択待ち
        this.checkUnlocks(ch, logFn);
      }
    }
  }

  // ---- ジョブ解禁チェック (パラメータ変動タイミングで呼ぶ) ----
  checkUnlocks(ch, logFn) {
    const newly = Logic.checkJobUnlock(ch, this.unlockedJobs);
    for (const id of newly) {
      this.unlockedJobs.push(id);
      if (logFn) logFn('魂の新たな可能性... [' + DATA.JOBS[id].name + '] に目覚めた！');
    }
  }

  // ---- 時間経過 (探索/休息/戦闘ターンで CD・バフを進める) ----
  tickTime() {
    for (const ch of this.party) {
      for (const k in ch.cd) if (ch.cd[k] > 0) ch.cd[k]--;
      ch.buffs = (ch.buffs || []).filter(b => --b.turns > 0);
    }
  }

  // ---- 寿命消費 ----
  spendLife(n) {
    this.life -= n;
    return this.life > 0;
  }

  // ---- セーブ / ロード (localStorage) ----
  save() {
    try {
      const data = {
        phase: this.phase === 'battle' ? 'explore' : this.phase, // 戦闘中はセーブしない扱い
        party: this.party, floor: this.floor, life: this.life,
        exploreCount: this.exploreCount, stairsFound: this.stairsFound,
        unlockedJobs: this.unlockedJobs, items: this.items,
        bossDefeated: this.bossDefeated, pendingGrowth: this.pendingGrowth,
      };
      localStorage.setItem(DATA.CONST.SAVE_KEY, JSON.stringify(data));
    } catch (e) { /* file:// 等で失敗しても続行 */ }
  }

  load() {
    try {
      const raw = localStorage.getItem(DATA.CONST.SAVE_KEY);
      if (!raw) return false;
      const d = JSON.parse(raw);
      Object.assign(this, d);
      this.battle = null; this.pendingFlux = null;
      for (const ch of this.party) {
        GameState.refreshStats(ch, false);
        this.checkUnlocks(ch);
      }
      return true;
    } catch (e) { return false; }
  }

  static hasSave() {
    try { return !!localStorage.getItem(DATA.CONST.SAVE_KEY); }
    catch (e) { return false; }
  }

  static clearSave() {
    try { localStorage.removeItem(DATA.CONST.SAVE_KEY); } catch (e) { }
  }
}
