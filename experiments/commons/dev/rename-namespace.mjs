// Moves the app's own lexicons from one namespace to another, for a fork.
//
//   node dev/rename-namespace.mjs org.mycafe.community
//
// The new namespace should be under a domain you control, reversed, since
// a lexicon's NSID says who publishes it and where its schema is found
// (through a _lexicon DNS record). com.example.commons is a placeholder.
//
// It changes the lexicon files' place and ids, the references between
// them, and the two places the app names the namespace (spaces.ts and the
// `lex` script in package.json). Then run `npm run lex` in app/.
//
// Records already written under the old namespace stay where they are. A
// community that's already in use would need its data moved, which this
// doesn't do.

import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const app = join(repo, 'app');

const to = process.argv[2];
const nsid = /^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*){2,}$/;
if (!to || !nsid.test(to)) {
  console.error('Give the new namespace, like org.mycafe.community (lowercase, at least three parts).');
  process.exit(1);
}

const spaces = join(app, 'src/lib/server/spaces.ts');
const from = /export const NS = '([^']+)'/.exec(readFileSync(spaces, 'utf8'))?.[1];
if (!from) throw new Error(`Couldn't find NS in ${spaces}`);
if (from === to) {
  console.log(`Already ${to}.`);
  process.exit(0);
}

const fromDir = join(repo, 'lexicons', ...from.split('.'));
const toDir = join(repo, 'lexicons', ...to.split('.'));
if (!existsSync(fromDir)) throw new Error(`No lexicons at ${fromDir}`);
if (existsSync(toDir)) throw new Error(`${toDir} is already there`);

const swap = (text) =>
  text.replaceAll(`${from}.`, `${to}.`).replaceAll(`'${from}'`, `'${to}'`).replaceAll(from.replaceAll('.', '/'), to.replaceAll('.', '/'));

// Every lexicon file may refer to the app's (the app's own do, to each other).
for (const file of jsonFiles(join(repo, 'lexicons'))) {
  const text = readFileSync(file, 'utf8');
  if (text.includes(from)) writeFileSync(file, swap(text));
}
mkdirSync(dirname(toDir), { recursive: true });
renameSync(fromDir, toDir);
// Leave no empty folders where the old namespace was.
for (let dir = dirname(fromDir); dir !== join(repo, 'lexicons') && readdirSync(dir).length === 0; dir = dirname(dir))
  rmdirSync(dir);

for (const file of [spaces, join(app, 'package.json')]) writeFileSync(file, swap(readFileSync(file, 'utf8')));

console.log(`Moved ${from} to ${to}. Now: cd app && npm run lex`);

function jsonFiles(dir) {
  return readdirSync(dir).flatMap((f) => {
    const path = join(dir, f);
    return statSync(path).isDirectory() ? jsonFiles(path) : f.endsWith('.json') ? [path] : [];
  });
}
