const ENEMIES = {
  slime: { id: "slime", hpMod: 0.8, defMod: 1.5, mDefMod: 0.2, eva: 0.0, affinity: "MND", attackStat: "MND", atk: 19 },
  bat: { id: "bat", hpMod: 0.6, defMod: 0.5, mDefMod: 0.5, eva: 0.25, affinity: "AGI", attackStat: "AGI", atk: 19 },
  golem: { id: "golem", hpMod: 1.4, defMod: 1.1, mDefMod: 0.8, eva: -0.1, affinity: "VIT", attackStat: "STR", atk: 19 },
  ghost: { id: "ghost", hpMod: 0.6, defMod: 2.5, mDefMod: 0.4, eva: 0.1, affinity: "INT", attackStat: "INT", atk: 19 },
};

const HEX_ADV = { STR: "INT", INT: "AGI", AGI: "VIT", VIT: "DEX", DEX: "MND", MND: "STR" };

const PRESETS = {
  current: {
    name: "current",
    levelScale: 4.0,
    enemyAffinityScale: 1.35,
    enemyAttackScale: 1.2,
    hitAgiCoeff: 0.025,
    critChanceCoeff: 0.02,
    defCutCoeff: 0.01,
    vitMitigationCoeff: 0.002,
    defenseStatDivisor: 200,
  },
  mid: {
    name: "mid",
    levelScale: 3.5,
    enemyAffinityScale: 1.25,
    enemyAttackScale: 1.15,
    hitAgiCoeff: 0.02,
    critChanceCoeff: 0.015,
    defCutCoeff: 0.008,
    vitMitigationCoeff: 0.0018,
    defenseStatDivisor: 210,
  },
  softer: {
    name: "softer",
    levelScale: 3.0,
    enemyAffinityScale: 1.2,
    enemyAttackScale: 1.1,
    hitAgiCoeff: 0.015,
    critChanceCoeff: 0.01,
    defCutCoeff: 0.0075,
    vitMitigationCoeff: 0.0015,
    defenseStatDivisor: 220,
  },
};

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function getStats(level, axis, preset) {
  const base = 5 + level * preset.levelScale;
  return {
    STR: Math.floor(base * (axis.T / 50)),
    INT: Math.floor(base * ((100 - axis.T) / 50)),
    VIT: Math.floor(base * (axis.D / 50)),
    AGI: Math.floor(base * ((100 - axis.D) / 50)),
    DEX: Math.floor(base * (axis.R / 50)),
    MND: Math.floor(base * ((100 - axis.R) / 50)),
  };
}

function getEnemySoulStats(level, enemy, preset) {
  const base = 5 + level * preset.levelScale;
  const stats = { STR: base, INT: base, VIT: base, AGI: base, DEX: base, MND: base };
  stats[enemy.affinity] = Math.floor(stats[enemy.affinity] * preset.enemyAffinityScale);
  stats[enemy.attackStat] = Math.floor(stats[enemy.attackStat] * preset.enemyAttackScale);
  stats.VIT = Math.max(1, Math.floor(stats.VIT * enemy.hpMod));
  stats.MND = Math.max(1, Math.floor(stats.MND * enemy.defMod));
  stats.STR = Math.max(1, Math.floor(stats.STR * enemy.mDefMod));
  const evasiveScale = 1 + enemy.eva;
  stats.AGI = Math.max(1, Math.floor(stats.AGI * evasiveScale));
  stats.DEX = Math.max(1, Math.floor(stats.DEX * Math.max(0.8, evasiveScale)));
  return stats;
}

function getHexMultiplier(attackerStat, defenderAffinity) {
  if (HEX_ADV[attackerStat] === defenderAffinity) return 1.3;
  if (HEX_ADV[defenderAffinity] === attackerStat) return 0.75;
  return 1.0;
}

function getDefenseRate(stat, preset, defenseCut = 0) {
  return clamp((stat / preset.defenseStatDivisor) * (1 - defenseCut), 0, 0.8);
}

function getVitCut(vit, preset) {
  return clamp(vit * preset.vitMitigationCoeff, 0, 0.4);
}

function applyCrossDefense(raw, defenseStat, vitStat, preset, defenseCut = 0) {
  const afterDefense = raw * (1 - getDefenseRate(defenseStat, preset, defenseCut));
  return Math.max(1, Math.floor(afterDefense * (1 - getVitCut(vitStat, preset))));
}

function getPhysicalHitChance(acc, attackerAgi, defenderAgi, preset) {
  return clamp(acc + (attackerAgi - defenderAgi) * preset.hitAgiCoeff, 0.05, 1.0);
}

function getCritChance(attackerDex, defenderDex, preset, bonus = 0) {
  return clamp(0.05 + bonus + (attackerDex - defenderDex) * preset.critChanceCoeff, 0.05, 1.0);
}

function getDefenseCutRate(attackerDex, defenderDex, preset) {
  return clamp(0.5 + (attackerDex - defenderDex) * preset.defCutCoeff, 0.5, 1.0);
}

function spectrumDamage(playerStats, axis, enemyStats, preset, power = 1.0, defenseCut = 0) {
  const raw = Math.max(1, Math.floor(((playerStats.STR + playerStats.INT) * 0.5) * power));
  const physRatio = axis.T / 100;
  const magRatio = (100 - axis.T) / 100;
  const phys = applyCrossDefense(raw * physRatio, enemyStats.MND, enemyStats.VIT, preset, defenseCut);
  const mag = applyCrossDefense(raw * magRatio, enemyStats.STR, enemyStats.VIT, preset, 0);
  return phys + mag;
}

function reportScenario({ level, enemyLevel, enemyId, axis, presetName }) {
  const preset = PRESETS[presetName];
  const enemy = ENEMIES[enemyId];
  const player = getStats(level, axis, preset);
  const enemyStats = getEnemySoulStats(enemyLevel, enemy, preset);
  const hit = getPhysicalHitChance(0.95, player.AGI, enemyStats.AGI, preset);
  const crit = getCritChance(player.DEX, enemyStats.DEX, preset, 0);
  const pen = getDefenseCutRate(player.DEX, enemyStats.DEX, preset);
  const affinity = getHexMultiplier(axis.T >= 50 ? "STR" : "INT", enemy.affinity);
  const damage = Math.floor(spectrumDamage(player, axis, enemyStats, preset, 1.0, pen) * affinity);
  return { preset: preset.name, enemy: enemyId, axis, player, enemyStats, hit, crit, pen, damage };
}

function formatPct(v) {
  return `${Math.round(v * 100)}%`;
}

function runSweep() {
  const axisCases = [
    { name: "D50", axis: { T: 50, D: 50, R: 50 } },
    { name: "D70", axis: { T: 50, D: 70, R: 50 } },
    { name: "D85", axis: { T: 50, D: 85, R: 50 } },
    { name: "Shallow70", axis: { T: 50, D: 30, R: 50 } },
  ];
  const enemyOrder = ["slime", "bat", "golem", "ghost"];
  const presetOrder = ["current", "mid", "softer"];

  for (const presetName of presetOrder) {
    console.log(`\n=== preset: ${presetName} ===`);
    for (const axisCase of axisCases) {
      console.log(`\n${axisCase.name} axis=${JSON.stringify(axisCase.axis)}`);
      for (const enemyId of enemyOrder) {
        const r = reportScenario({
          level: 10,
          enemyLevel: 7,
          enemyId,
          axis: axisCase.axis,
          presetName,
        });
        console.log(
          `${enemyId.padEnd(6)} hit=${formatPct(r.hit).padStart(4)} crit=${formatPct(r.crit).padStart(4)} pen=${formatPct(r.pen).padStart(4)} dmg≈${String(r.damage).padStart(3)} AGI ${String(r.player.AGI).padStart(2)} vs ${String(r.enemyStats.AGI).padStart(2)}`
        );
      }
    }
  }
}

runSweep();
