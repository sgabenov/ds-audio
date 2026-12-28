import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { nextVersion } from './next-version.mjs';

const cwd = fileURLToPath(new URL('../desktop/', import.meta.url));
const git = (...args) => execFileSync('git', args, {cwd, encoding:'utf8'}).trim();
const args = process.argv.slice(2);
const tag = args.includes('--tag');
const dryRun = args.includes('--dry-run');
const increments = args.filter(arg => arg !== '--tag' && arg !== '--dry-run');
if (increments.length > 1 || (tag && dryRun)) throw new Error('Use [auto|patch|minor|major] [--tag|--dry-run]');
const base = JSON.parse(readFileSync(new URL('../desktop/package.json', import.meta.url), 'utf8')).version;
const tags = git('tag', '--merged', 'HEAD', '--list').split(/\r?\n/);
const version = nextVersion(base, tags, increments[0]);
if (tag) {
  if (git('branch', '--show-current') !== 'main' || git('status', '--porcelain')) {
    throw new Error('Tag releases from a clean main branch');
  }
  if (git('tag', '--list', version)) throw new Error('That version tag already exists');
}
if (!dryRun && version !== base) {
  execFileSync('npm', ['version', version, '--no-git-tag-version', '--ignore-scripts'], {cwd});
  if (tag) git('commit', '-S', '-m', 'Release DS Audio ' + version, '--', 'package.json', 'package-lock.json');
}
if (tag) git('tag', '-s', '-m', 'DS Audio ' + version, version);
console.log(version);
