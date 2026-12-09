// node scripts/simulate-balance.cjs [runs per scenario]
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const runs = Number(process.argv[2] ?? 300);
if (!Number.isInteger(runs) || runs < 1 || runs > 10000) {
  throw new Error('Provide a run count between 1 and 10000.');
}

const scheduled = [];
const context = vm.createContext({
  console, runs, scheduled,
  document: { addEventListener() {} },
  setTimeout(callback) { scheduled.push(callback); },
});
for (const file of ['data', 'logic', 'state', 'main']) {
  const source = path.join(__dirname, '..', 'js', file + '.js');
  vm.runInContext(readFileSync(source, 'utf8'), context, { filename: source });
}
vm.runInContext('(' + simulate.toString() + ')()', context);

function simulate() {
  // Keep the game's turn queue, damage, exploration, loot and leveling.
  // The harness always opens chests safely, keeps TDR axes and skips magnetic drift.
  const elements = {};
  const UI = {
    $: id => (elements[id] ??= {}),
    log() {}, show() {}, renderHeader() {}, renderParty() {}, renderEnemies() {},
    setGamePhase() {}, renderCommands() {},
  };
  globalThis.UI = UI;

  let seed, actor, targetPolicy;
  Math.random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  renderBattleCommands = member => { actor = member; };
  selectTarget = (_, callback) => callback(chooseTarget());
  selectAlly = (_, callback, includeDead) => callback(weakest(includeDead ? g.party : g.alive()));
  processGrowthQueue = done => { g.pendingGrowth.length = 0; done(); };
  startChest = chestLoot;
  startFlux = () => afterEventSettled();

  const candidates = {
    sentinel: { axes: { T: 78, D: 78, R: 50 }, ai: { charge: 0.3, strong: 0.2 }, hpMul: 1.1 },
    mendicant: { axes: { T: 22, D: 50, R: 22 }, ai: { magic: 1, magicPwr: 0.75 }, hpMul: 0.95 },
    stalker: { axes: { T: 50, D: 22, R: 78 }, ai: { strong: 0.4 }, hpMul: 0.9 },
  };
  for (const [id, definition] of Object.entries(candidates)) {
    DATA.ENEMIES[id] = { id, name: id, lvOff: 0, statMul: 1.1, ...definition };
  }
  const baseEncounter = makeEncounter;
  const baseStartBattle = startBattle;
  const baseEnemyAct = enemyAct;
  const baseResolveAttack = Logic.resolveAttack;
  let prototype = false;
  let matchLevel = false;
  let activeHealing = false;
  let mixedEncounters = false;
  let signatureSkills = false;
  let useProduction = false;
  let productionRoster;
  let moderateStrike = false;
  let delayedStrike = false;
  makeEncounter = () => {
    const enemies = baseEncounter(useProduction, productionRoster === 'production-six');
    // Replace one slot per encounter. Keep the same draw count for initial generation.
    if (prototype && g.floor >= 6 && enemies.length >= 2) {
      const candidatesForSlot = { golem: 'sentinel', magician: 'mendicant', bee: 'stalker' };
      const id = candidatesForSlot[enemies[0].id];
      if (id) enemies[0] = replaceEnemy(enemies[0], id);
      if (mixedEncounters && enemies[0].id === 'sentinel' && enemies[1].id === 'magician') {
        enemies[1] = replaceEnemy(enemies[1], 'mendicant');
      }
    }
    return enemies;
  };

  function replaceEnemy(original, id) {
    const definition = DATA.ENEMIES[id];
    const offset = definition.lvOff;
    try {
      if (matchLevel) definition.lvOff = DATA.ENEMIES[original.id].lvOff;
      return Logic.makeEnemy(id, g.floor);
    } finally {
      definition.lvOff = offset;
    }
  }

  Logic.resolveAttack = (attacker, defender, options) => {
    const result = baseResolveAttack(attacker, defender, options);
    if (signatureSkills && !attacker.isEnemy && defender.id === 'mendicant' &&
        options.atkType !== 'mag' && result.dmg > 0 &&
        aliveEnemies().some(enemy => enemy.id === 'sentinel')) {
      result.dmg = Math.max(1, Math.floor(result.dmg * 0.5));
      g.battle.enemyCovers = (g.battle.enemyCovers ?? 0) + 1;
    }
    return result;
  };

  // Show the first mark when the formation appears, before either side acts.
  startBattle = enemies => {
    if (signatureSkills && (!moderateStrike || g.floor >= 8)) {
      for (const enemy of enemies.filter(candidate => candidate.id === 'stalker')) {
        enemy.marked = { memberIdx: g.party.indexOf(weakest(g.alive())), due: delayedStrike ? 2 : 1 };
      }
    }
    baseStartBattle(enemies);
  };

  enemyAct = enemy => {
    if (signatureSkills && enemy.hp > 0 && g.battle) {
      if (enemy.id === 'mendicant') {
        if (enemy.healing) {
          const target = enemy.healing;
          enemy.healing = null;
          if (target.hp > 0) {
            target.hp = Math.min(target.maxhp, target.hp + Math.floor(target.maxhp * 0.50));
            g.battle.enemyHeals = (g.battle.enemyHeals ?? 0) + 1;
          }
          processQueue();
          return;
        }
        const ally = weakest(aliveEnemies());
        if (ally.hp <= ally.maxhp * 0.9) enemy.healing = ally;
      }
      if (enemy.id === 'stalker') {
        if (enemy.marked && enemy.marked.due <= g.battle.round) {
          const target = g.party[enemy.marked.memberIdx];
          enemy.marked = null;
          if (target.hp > 0) {
            const hit = Logic.resolveAttack(enemy, target, { atkType: 'phys', pwr: delayedStrike ? 0.9 : moderateStrike ? 0.75 : 1.1, base: 'DEX2' });
            if (hit.hit) {
              applyDamage(target, hit.dmg, 'Marked Strike');
              g.battle.markedHits = (g.battle.markedHits ?? 0) + 1;
              g.battle.markedDamage = (g.battle.markedDamage ?? 0) + hit.dmg;
            }
            if (hit.counter) applyDamage(enemy, hit.counter, 'Counter');
          }
          if (!checkWipe() && !checkBattleEnd()) processQueue();
          return;
        }
        if (!enemy.marked && g.battle.round % 3 === 1) {
          const target = weakest(g.alive());
          enemy.marked = { memberIdx: g.party.indexOf(target), due: g.battle.round + 1 };
        }
      }
      baseEnemyAct(enemy);
      return;
    }
    if (enemy.id === 'mendicant' && enemy.hp > 0 && g.battle) {
      const threshold = activeHealing ? 0.8 : 0.65;
      const allies = aliveEnemies().filter(ally => ally !== enemy && ally.hp < ally.maxhp * threshold);
      if (allies.length && (activeHealing || g.battle.round % 2 === 0)) {
        const ally = weakest(allies);
        const recovery = activeHealing ? 0.42 : 0.28;
        ally.hp = Math.min(ally.maxhp, ally.hp + Math.floor(ally.maxhp * recovery));
        g.battle.enemyHeals = (g.battle.enemyHeals ?? 0) + 1;
        processQueue();
        return;
      }
    }
    baseEnemyAct(enemy);
  };

  function weakest(units) {
    return [...units].sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0];
  }

  function chooseTarget() {
    const enemies = aliveEnemies();
    if (targetPolicy !== 'low-hp') {
      const preferred = targetPolicy === 'support-first' ? 'mendicant' : 'sentinel';
      const enemy = targetPolicy === 'interrupt-first'
        ? enemies.find(candidate => candidate.marked || candidate.healing)
        : enemies.find(candidate => candidate.id === preferred);
      if (enemy) return enemy;
    }
    return enemies.sort((a, b) => a.hp - b.hp)[0];
  }

  function startRun(index, policy) {
    seed = Math.imul(index, 2654435761) >>> 0;
    g.reset();
    scheduled.length = 0;
    actor = null;
    const formation = policy === 'healer'
      ? [['fighter', 'warrior'], ['priest', 'cleric'], ['mage', 'wizard']]
      : [['fighter', 'warrior'], ['thief', 'hunter'], ['mage', 'wizard']];
    g.party = formation.map(([preset, job], i) => {
      const member = GameState.makeCharacter(preset, preset, i === 2 ? 'back' : 'front');
      if (!Logic.meetsReq(member, DATA.JOBS[job].req)) throw new Error('Invalid formation: ' + job);
      member.job = job;
      GameState.refreshStats(member, true);
      return member;
    });
    g.phase = 'explore';
  }

  function stepBattle() {
    if (scheduled.length) {
      scheduled.shift()();
      return;
    }
    if (!actor) throw new Error('Battle has no scheduled actor.');
    const member = actor;
    actor = null;
    const target = chooseTarget();
    const weak = weakest(g.alive());
    const skills = Logic.getSkills(member);
    const unique = DATA.JOBS[member.job].unique;
    const memberIndex = g.party.indexOf(member);
    const threatened = aliveEnemies().some(enemy =>
      enemy.charging?.memberIdx === memberIndex || enemy.marked?.memberIdx === memberIndex);
    if (g.items.potion && g.party.some(ally => ally.hp <= 0)) useItem('potion', member);
    else if (unique.type === 'healAll' && !member.cd[unique.id] && weak.hp < weak.maxhp * 0.7) execUnique(member, unique);
    else if (skills.rSkill.type === 'heal' && member.mp >= skills.rSkill.mp && weak.hp < weak.maxhp * 0.55) {
      execHeal(member, weak, skills.rSkill);
    } else if (threatened && member.hp < member.maxhp * 0.75) {
      member.stance = skills.dSkill.id;
      afterPlayerAction(member);
    } else if (g.items.bomb && target.hp >= 35) useItem('bomb', member);
    else if (unique.type === 'attack' && !member.cd[unique.id]) execUnique(member, unique);
    else if (member.mp >= skills.tSkill.mp) execAxisAttack(member, target, skills.tSkill);
    else execAttack(member, target, { atkType: 'normal', pwr: 1 });
  }

  function average(values) {
    return values.length ? Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(2)) : null;
  }

  function expedition(formation, mode) {
    productionRoster = mode;
    useProduction = mode === 'production' || mode === 'production-six';
    prototype = mode !== 'current' && !useProduction;
    mixedEncounters = mode.startsWith('mixed');
    signatureSkills = mode.startsWith('mixed-signatures');
    delayedStrike = mode.includes('-delayed');
    moderateStrike = mode.endsWith('-moderate') || delayedStrike;
    matchLevel = mode === 'prototype-matched-level' || mixedEncounters;
    targetPolicy = mode.endsWith('-interrupt') ? 'interrupt-first' : 'low-hp';
    const result = { clear: 0, wiped: 0, lifeExpired: 0, reachedB6: 0, wipedFromB6: 0 };
    const remainingLife = [];
    const lateFights = [];
    const lateClass2Appearances = {};
    for (let index = 1; index <= runs; index++) {
      startRun(index, formation);
      for (let step = 0; g.phase === 'explore' || g.phase === 'battle'; step++) {
        if (step >= 10000) throw new Error('Expedition exceeded step limit at seed ' + index);
        if (g.phase === 'battle') {
          stepBattle();
        } else {
          if (g.items.potion && g.party.some(ally => ally.hp <= 0 || ally.maxhp - ally.hp >= 45)) useItem('potion', null);
          else if (g.alive().some(ally => ally.hp < ally.maxhp * 0.66 || ally.mp < ally.maxmp * 0.22)) doRest();
          else if (g.stairsFound) doDescend();
          else doExplore();
          if (g.floor >= 6 && g.battle) {
            lateFights.push(g.battle);
            for (const enemy of g.battle.enemies) {
              if (Object.values(DATA.LATE_CLASS2_ENCOUNTERS).some(entry => entry.id === enemy.id)) {
                lateClass2Appearances[enemy.id] = (lateClass2Appearances[enemy.id] ?? 0) + 1;
              }
            }
          }
        }
      }
      if (g.floor >= 6) result.reachedB6++;
      if (g.phase === 'clear') {
        result.clear++;
        remainingLife.push(g.life);
      } else if (g.life <= 0) result.lifeExpired++;
      else {
        result.wiped++;
        if (g.floor >= 6) result.wipedFromB6++;
      }
    }
    return { formation, mode, runs, ...result, lifeAtClear: average(remainingLife),
      roundsFromB6: average(lateFights.map(fight => fight.round)), lateClass2Appearances };
  }

  function encounter(policy, healMode) {
    targetPolicy = policy;
    activeHealing = healMode === 'frequent';
    signatureSkills = healMode.startsWith('signatures');
    delayedStrike = healMode.endsWith('-delayed');
    moderateStrike = healMode.endsWith('-moderate') || delayedStrike;
    const rounds = [];
    const heals = [];
    const covers = [];
    const markedHits = [];
    const markedDamage = [];
    const remaining = [];
    let wins = 0;
    for (let index = 1; index <= runs; index++) {
      startRun(index, 'healer');
      g.floor = 8;
      g.items = {};
      for (const member of g.party) {
        member.level = 9;
        GameState.refreshStats(member, true);
        member.hp = Math.ceil(member.maxhp * 0.7);
        member.mp = Math.ceil(member.maxmp * 0.35);
      }
      startBattle(['sentinel', 'mendicant', 'stalker'].map(id => Logic.makeEnemy(id, g.floor)));
      const fight = g.battle;
      for (let step = 0; g.phase === 'battle'; step++) {
        if (step >= 10000) throw new Error('Encounter exceeded step limit at seed ' + index);
        stepBattle();
      }
      heals.push(fight.enemyHeals ?? 0);
      covers.push(fight.enemyCovers ?? 0);
      markedHits.push(fight.markedHits ?? 0);
      markedDamage.push(fight.markedDamage ?? 0);
      if (g.phase === 'explore') {
        wins++;
        rounds.push(fight.round);
        remaining.push(g.party.reduce((sum, ally) => sum + ally.hp, 0));
      }
    }
    return { encounter: 'B8 mixed prototype', policy, healMode, runs, wins, enemyHeals: average(heals), covers: average(covers), markedHits: average(markedHits), markedDamage: average(markedDamage),
      roundsAtWin: average(rounds), partyHpAtWin: average(remaining) };
  }

  for (const formation of ['healer', 'offense']) {
    for (const mode of ['current', 'production', 'production-six', 'prototype-low-hp', 'prototype-matched-level', 'mixed-standard', 'mixed-signatures', 'mixed-signatures-moderate', 'mixed-signatures-delayed', 'mixed-signatures-delayed-interrupt']) {
      console.log(JSON.stringify(expedition(formation, mode)));
    }
  }
  for (const healMode of ['standard', 'frequent', 'signatures', 'signatures-moderate', 'signatures-delayed']) {
    for (const policy of ['low-hp', 'support-first', 'sentinel-first']) {
      console.log(JSON.stringify(encounter(policy, healMode)));
    }
  }
  console.log(JSON.stringify(encounter('interrupt-first', 'signatures-delayed')));
}
