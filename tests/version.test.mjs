import assert from 'node:assert/strict';
import test from 'node:test';
import { nextVersion } from '../scripts/next-version.mjs';

test('a fresh line starts at its declared version then selects the next unused patch', () => {
  assert.equal(nextVersion('0.1.0', []), '0.1.0');
  assert.equal(nextVersion('0.1.0', ['0.1.9', '0.1.10', 'unrelated', 'v1.6.15-dev.615.0c370c5ceb']), '0.1.11');
  assert.equal(nextVersion('0.2.0', ['0.1.5']), '0.2.0');
});
test('explicit semantic increments reset lower components', () => {
  assert.equal(nextVersion('0.1.2', [], 'patch'), '0.1.3');
  assert.equal(nextVersion('0.1.2', [], 'minor'), '0.2.0');
  assert.equal(nextVersion('0.1.2', [], 'major'), '1.0.0');
  assert.throws(() => nextVersion('0.1.0-dev.1', []), /major.minor.patch/);
  assert.throws(() => nextVersion('0.1.0', [], 'other'), /Unknown/);
});
