// Compare the exact same varying-soil temperature/capacity workload on Node.
// Optionally pass another checkout's src directory.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const src = process.argv[2] ? pathToFileURL(resolve(process.argv[2]) + '/') : new URL('../src/', import.meta.url);
const { Land, GN } = await import(new URL('sim/land.js', src));
const land = new Land(4243, { wide: true });
let result = 0;
const times = [];
for (let batch = 0; batch < 11; batch++) {
  let count = 0;
  const start = performance.now();
  for (let pass = 0; pass < 80; pass++) {
    for (let k = 0; k < GN * GN; k++) {
      land.wet[k] = ((k + pass) % 17) / 16;
      land.bare[k] = ((k + pass) % 19) / 18;
      count += land.cap(k) + land.baseT(k);
    }
  }
  times.push(performance.now() - start);
  if (!batch) result = count;
  else assert.equal(count, result);
}
console.log(JSON.stringify({ seed: 4243, pairsPerBatch: 80 * GN * GN,
  medianMsPerBatch: times.sort((a, b) => a - b)[5], checksum: result }));
