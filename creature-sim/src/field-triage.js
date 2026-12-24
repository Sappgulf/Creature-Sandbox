import { isPredatorCreature } from './gameplay-objectives.js';

// A single actual animal to examine before applying a supply. Choosing a
// target never heals, teleports, or otherwise changes the simulation.
export function pickRescueSubject(metrics, scenario, herd) {
  const stressHigh = scenario.maxStress != null && metrics.averageStress > scenario.maxStress;
  const foodLow = scenario.minFood != null && metrics.food < scenario.minFood;
  const hungry = metrics.hungryShare >= 0.35;
  if (!stressHigh && !foodLow && !hungry) return null;

  const kind = stressHigh ? 'refuge' : 'food';
  const need = stressHigh ? 'stress' : 'hunger';
  let target = null;
  let highest = stressHigh ? scenario.maxStress : foodLow ? 20 : 54;
  for (const animal of herd) {
    if (!animal || animal.id == null || animal.alive === false || isPredatorCreature(animal)) continue;
    const score = Number(animal.needs?.[need]);
    if (score > highest) {
      highest = score;
      target = animal;
    }
  }
  return target ? { kind, id: target.id } : null;
}
