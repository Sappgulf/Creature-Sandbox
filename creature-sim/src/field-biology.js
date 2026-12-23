// Field observations only describe the simulated animals and events we saw.
export function livingFamily(animals, root, parents) {
  if (root == null) return [];
  return animals
    .filter(a => {
      if (!a || a.alive === false) return false;
      let id = a.id;
      const seen = new Set();
      while (id != null && !seen.has(id)) {
        if (id === root) return true;
        seen.add(id);
        id = parents.get(id);
      }
      return false;
    })
    .sort((a, b) => (a.generation ?? 0) - (b.generation ?? 0) || a.id - b.id);
}
export function intervention(world, target, type) {
  if (!target || !Number.isFinite(target.x) || !Number.isFinite(target.y)) return false;
  const { x, y } = target;
  if (type === 'refuge') {
    world.addCalmZone(x, y, 100, 45, 0.8);
    return true;
  }
  if (type !== 'food') return false;
  // Fixed positions so comparing the treatment does not depend on pointer jitter.
  for (let i = 0; i < 16; i++) {
    const angle = i * 2.399963,
      distance = 8 + Math.sqrt(i) * 8;
    world.addFood(
      Math.max(1, Math.min(world.width - 1, x + Math.cos(angle) * distance)),
      Math.max(1, Math.min(world.height - 1, y + Math.sin(angle) * distance)),
      2,
      'grass'
    );
  }
  return true;
}
export function traitLabel(animal) {
  if (!animal) return '';
  const gene = animal.genes || {},
    value = gene.diet?.value ?? gene.diet;
  return (
    (gene.predator || value > 0.7 ? 'hunter' : value > 0.3 ? 'omnivore' : 'grazer') +
    ' · ' +
    (animal.ageStage || animal.lifeStage || 'age unknown')
  );
}
export function fieldSnapshot(world, saveSystem) {
  const save = saveSystem.serialize(world, { x: 0, y: 0, zoom: 1 }, null, null, { sessionSeed: 'field' });
  return {
    state: save.world,
    version: save.version,
    tuning: {
      foodRate: world.environment?.foodRateMultiplier,
      autoBalance: { ...world.autoBalanceSettings },
      randomDisasters: world.randomDisasters
    }
  };
}
