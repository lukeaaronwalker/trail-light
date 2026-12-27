// Refuses to publish private data: node scripts/checkPrivate.ts [commit...], HEAD by default. It
// reads every version of every file in the commits' history, their messages and their authors,
// because a public branch shows all of them. Deleting a line in a later commit doesn't unpublish it.
// The pre-push hook runs it before anything leaves the machine, and CI runs it again.

import { execFileSync } from 'node:child_process';
import { findPrivate, isNoReply, refuseFile } from './privacy.ts';

const git = (...args: string[]) => execFileSync('git', args, { maxBuffer: 1 << 30 });
const commits = process.argv.slice(2);
if (commits.length === 0) commits.push('HEAD');
if (git('rev-parse', '--is-shallow-repository').toString().trim() === 'true') {
  throw new Error('This clone lacks its history. Run: git fetch --unshallow');
}

const problems: string[] = [];

for (const record of git('log', '--format=%h%x00%ae%x00%ce%x00%B%x01', ...commits).toString().split('\x01')) {
  const [id, author, committer, message] = record.trimStart().split('\0');
  if (!id) continue;
  if (!isNoReply(author!) || !isNoReply(committer!)) {
    problems.push(`${id}: author or committer email isn't a no-reply address`);
  }
  for (const { rule, line } of findPrivate(message!)) problems.push(`${id}: message line ${line}: ${rule}`);
}

for (const object of git('rev-list', '--objects', ...commits).toString().trim().split('\n')) {
  const [id, ...rest] = object.split(' ');
  const path = rest.join(' ');
  if (!path || git('cat-file', '-t', id!).toString().trim() !== 'blob') continue;
  const bytes = git('cat-file', 'blob', id!);
  const where = `${path} (${id!.slice(0, 7)})`;
  const refused = refuseFile(path, bytes);
  if (refused) problems.push(`${where}: ${refused}`);
  for (const { rule } of findPrivate(path)) problems.push(`${where}: file name: ${rule}`);
  if (bytes.includes(0)) continue; // not text
  for (const { rule, line } of findPrivate(bytes.toString())) problems.push(`${where} line ${line}: ${rule}`);
}

if (problems.length > 0) {
  console.error(`Private data must not be published. Rewrite the commits that hold it, not just the files:\n${problems.join('\n')}`);
  process.exit(1);
}
console.log('No private data found.');
