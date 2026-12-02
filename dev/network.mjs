// A local test network for the app: a spaces-capable reference PDS and PLC
// directory, group-host and its console, test accounts, and one group to
// play the community. It stays up until ctrl-c and forgets everything when
// it stops.
//
//   GROUP_HOST_DIR=<group-host checkout> GROUP_HOST_DEV_ENV=<dev-env> node dev/network.mjs
//
// It reuses group-host's own harness (harness/world.mjs), the one its
// end-to-end tests run on. See dev/README.md for setting it up.
//
// When it's ready it writes dev/network.json, which the app reads in dev.

import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { community } from '../community.config.ts';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '..');

const groupHost = process.env.GROUP_HOST_DIR;
const devEnv = process.env.GROUP_HOST_DEV_ENV;
if (!groupHost || !devEnv) {
  console.error('Set GROUP_HOST_DIR and GROUP_HOST_DEV_ENV. dev/README.md says how.');
  process.exit(1);
}
const harness = (file) => pathToFileURL(join(resolve(groupHost), 'harness', file)).href;
const { start, tlsFront, serviceAuth } = await import(harness('world.mjs'));

const PEOPLE = ['alice', 'bob', 'carol'];

const w = await start({
  accounts: PEOPLE,
  front: tlsFront,
  pdsEnv: { GROUP_HOST_DEV_ENV: resolve(devEnv) },
  handleDomain: '.groups.test'
});

const stop = () => {
  w.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

try {
  // The PDS grants an app a `space:` scope only for a space type whose
  // schema it can read. In production a schema is found through its
  // domain's `_lexicon` DNS record. Here the harness's PDS reads every
  // schema from one account, lexicons.test, so this app's are published
  // there, along with the calendar and location schemas events use.
  const pds = w.net.pds;
  const session = await post(pds, 'com.atproto.server.createSession', {
    identifier: 'lexicons.test',
    password: 'password'
  });
  const docs = jsonFiles(join(repo, 'lexicons'))
    .map((f) => JSON.parse(readFileSync(f, 'utf8')))
    .filter((d) => !d.id.startsWith('com.atproto.') && !d.id.startsWith('org.atgrp.'));
  for (const doc of docs)
    await post(
      pds,
      'com.atproto.repo.putRecord',
      {
        repo: session.did,
        collection: 'com.atproto.lexicon.schema',
        rkey: doc.id,
        validate: false,
        record: { $type: 'com.atproto.lexicon.schema', ...doc }
      },
      session.accessJwt
    );

  // The community's group, started by alice, as the shop's owner would.
  // org.atgrp.internal.createGroup is group-host's own method, used here
  // only to seed a test network. The spec's way is the OAuth flow with
  // prompt=create.
  const alice = w.net.accounts.find((a) => a.handle === 'alice.test');
  const lxm = 'org.atgrp.internal.createGroup';
  const made = await fetch(`${w.host}/xrpc/${lxm}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${await serviceAuth(pds, alice, w.did, lxm)}`
    },
    body: JSON.stringify({
      handle: `${community.devHandle}.groups.test`,
      displayName: community.name,
      description: community.description,
      joinPolicy: 'open'
    })
  });
  if (!made.ok) throw new Error(`createGroup: ${await made.text()}`);
  const group = await made.json();

  const network = {
    pds,
    plc: w.net.plc,
    host: w.host,
    console: w.base,
    group: group.did,
    accounts: w.net.accounts.filter((a) => PEOPLE.some((p) => a.handle === `${p}.test`))
  };
  writeFileSync(join(here, 'network.json'), JSON.stringify(network, null, 2) + '\n');

  console.log(`
Test network up.

  PDS       ${network.pds}
  PLC       ${network.plc}
  Host      ${network.host}
  Console   ${network.console}  (self-signed; see dev/README.md)
  Group     ${community.name}, ${network.group}, started by alice.test

Sign in as ${PEOPLE.map((p) => `${p}.test`).join(', ')}, each with the password "password".
Wrote dev/network.json. Start the app with: cd app && npm run dev
Ctrl-C to stop. Everything is forgotten when it stops.
`);
} catch (e) {
  console.error(e);
  w.stop();
  process.exit(1);
}

async function post(base, nsid, body, token) {
  const res = await fetch(`${base}/xrpc/${nsid}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify(body)
  });
  if (!res.ok) throw new Error(`${nsid}: ${res.status} ${await res.text()}`);
  return res.json();
}

function jsonFiles(dir) {
  return readdirSync(dir).flatMap((f) => {
    const path = join(dir, f);
    return statSync(path).isDirectory() ? jsonFiles(path) : f.endsWith('.json') ? [path] : [];
  });
}
