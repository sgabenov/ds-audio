const semver = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

function parts(value) {
  const numbers = value.split('.').map(Number);
  if (!semver.test(value) || !numbers.every(Number.isSafeInteger)) {
    throw new Error('Expected major.minor.patch with safe integer components');
  }
  return numbers;
}

function compare(a, b) {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}

// Callers supply only release tags reachable from this line of development.
// Auto respects an untagged starting version and otherwise bumps the patch.
export function nextVersion(base, tags, bump = 'auto') {
  if (!['auto', 'patch', 'minor', 'major'].includes(bump)) throw new Error('Unknown version increment');
  const current = parts(base);
  const last = tags.filter(tag => semver.test(tag)).map(parts).sort(compare).at(-1);
  const ahead = !last || compare(current, last) > 0;
  if (bump === 'auto' && ahead) return base;
  const [major, minor, patch] = ahead ? current : last;
  const next = bump === 'major' ? [major + 1, 0, 0]
    : bump === 'minor' ? [major, minor + 1, 0]
    : [major, minor, patch + 1];
  if (!next.every(Number.isSafeInteger)) throw new Error('Version number too large');
  return next.join('.');
}
