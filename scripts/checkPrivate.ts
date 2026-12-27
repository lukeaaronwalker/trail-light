// Refuses to publish private data: node scripts/checkPrivate.ts [commit...], HEAD by default. It
// reads every version of every file in the commits' history, their messages and their authors,
// because a public branch shows all of them. Deleting a line in a later commit doesn't unpublish it.
// The pre-push hook runs it before anything leaves the machine, and CI runs it again.

import { execFileSync } from 'node:child_process';
import { findPrivate, isNoReply, isUsername, refuseFile } from './privacy.ts';

const git = (...args: string[]) => execFileSync('git', args, { maxBuffer: 1 << 30 });
const commits = process.argv.slice(2);
if (commits.length === 0) commits.push('HEAD');
if (git('rev-parse', '--is-shallow-repository').toString().trim() === 'true') {
  throw new Error('This clone lacks its history. Run: git fetch --unshallow');
}

const problems: string[] = [];

function checkWords(where: string, text: string): void {
  for (const { rule, line } of findPrivate(text)) problems.push(`${where} line ${line}: ${rule}`);
}

function checkPerson(where: string, name: string, email: string): void {
  if (!isNoReply(email)) problems.push(`${where}: the email isn't a no-reply address`);
  if (!isUsername(name)) problems.push(`${where}: the name looks like a full name, not a username`);
}

// A tag publishes its own message and author, and can point at something no commit holds.
for (const given of commits) {
  const type = git('cat-file', '-t', given).toString().trim();
  if (type !== 'tag') {
    if (type !== 'commit') problems.push(`a tag points at a ${type}, not a commit`);
    continue;
  }
  const tag = git('cat-file', 'tag', given).toString();
  const [, name, email] = /^tagger (.*) <(.*)> /m.exec(tag) ?? [];
  checkPerson('tag', name ?? '', email ?? '');
  checkWords('tag message', tag.slice(tag.indexOf('\n\n')));
  if (!/^type commit$/m.test(tag)) problems.push('tag: it points at something other than a commit');
}

for (const record of git('log', '--format=%h%x00%an%x00%ae%x00%cn%x00%ce%x00%B%x01', ...commits).toString().split('\x01')) {
  const [id, author, authorEmail, committer, committerEmail, message] = record.trimStart().split('\0');
  if (!id) continue;
  checkPerson(`${id} author`, author!, authorEmail!);
  checkPerson(`${id} committer`, committer!, committerEmail!);
  checkWords(`${id} message`, message!);
}

// Every file version with every path it had: the same content can be fine at one path and not another.
const versions = new Set<string>();
for (const entry of git('log', '-m', '--root', '--raw', '-z', '--no-abbrev', '--no-renames', '--format=', ...commits)
  .toString().matchAll(/:\d+ \d+ [0-9a-f]+ ([0-9a-f]+) [A-Z]\0([^\0]+)/g)) {
  if (!/^0+$/.test(entry[1]!)) versions.add(`${entry[1]} ${entry[2]}`);
}
for (const version of versions) {
  const id = version.slice(0, version.indexOf(' '));
  const path = version.slice(id.length + 1);
  const bytes = git('cat-file', 'blob', id);
  const named = findPrivate(path);
  // The report is public in CI, so a name that is itself private is left out of it.
  const where = named.length > 0 ? `a file (git log --find-object=${id.slice(0, 12)})` : `${path} (${id.slice(0, 7)})`;
  for (const { rule } of named) problems.push(`${where}: file name: ${rule}`);
  const refused = refuseFile(path, bytes);
  if (refused) problems.push(`${where}: ${refused}`);
  if (!bytes.includes(0)) checkWords(where, bytes.toString()); // a zero byte means it isn't text
}

if (problems.length > 0) {
  console.error('Private data must not be published. Rewrite the commits that hold it, not just the files.\n'
    + `For a false alarm, fix the rule in scripts/privacy.ts; never use --no-verify.\n${problems.join('\n')}`);
  process.exit(1);
}
console.log('No private data found.');
