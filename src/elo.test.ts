import assert from 'node:assert/strict';
import { expected, update, cpl, acplToElo, nextBotElo, placementElo } from './elo.ts';

assert.equal(expected(1500, 1500), 0.5);
assert.equal(update(1500, 1500, 1), 1516);
assert.equal(update(1500, 1500, 0), 1484);
assert.equal(update(1500, 1500, 0.5), 1500);
assert.equal(cpl(50, -60), 0); // moved into a better position: no loss
assert.equal(cpl(100, 30), 130);
assert.equal(cpl(0, 5000), 300); // capped
assert.ok(acplToElo(15) > acplToElo(40) && acplToElo(40) > acplToElo(80));
assert.ok(nextBotElo(0) <= 2400 && nextBotElo(1000) >= 600);
assert.ok(placementElo(40, 1200, 1) > placementElo(40, 1200, 0));
console.log('elo ok');
