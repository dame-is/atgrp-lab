# A local test network

`network.mjs` starts these, all on this machine:

- a reference PDS and PLC directory from atproto's spaces alpha;
- Bluesky's group-host, with its web console;
- three people: `alice.test`, `bob.test` and `carol.test`, each with the password
  `password`;
- one group for the community, started by alice. Its handle is
  `<devHandle>.groups.test`, using `devHandle` from `community.config.ts`.

It uses group-host's own test harness (`harness/world.mjs`), the same one
group-host's end-to-end tests run on. It keeps nothing: stopping it forgets
every account and post, and the app's saved sessions stop working.

I've run this on Linux only.

## What you need

- Node 24. group-host's `.node-version` says 24.22.1, and the app was built on
  that version.
- Rust's stable toolchain, through `rustup`, to build group-host.
- A checkout of group-host. This was tested at commit `7415510`, from
  2 December 2026.

## Setting it up

The following steps put things in `~/src` and `/opt/devenv`. Any other place
works too.

1. Clone group-host and build the host:

   ```bash
   git clone https://github.com/bluesky-social/group-host ~/src/group-host
   ```

   ```bash
   cd ~/src/group-host && cargo build -p group-host -p atgrp
   ```

2. Build its console, and install the harness's dependencies:

   ```bash
   cd ~/src/group-host/web && npm ci && npm run build
   ```

   ```bash
   cd ~/src/group-host/harness && npm ci --omit=dev
   ```

3. Install the spaces alpha's dev-env, which supplies the PDS. Its install
   skips two native modules, so rebuild them:

   ```bash
   mkdir -p /opt/devenv && cd /opt/devenv && npm init -y && npm install @atproto/dev-env@0.0.0-spaces-alpha-20261124235736
   ```

   ```bash
   cd /opt/devenv && npm rebuild better-sqlite3 sharp
   ```

   group-host's `harness/alpha.sh` instead builds the dev-env from atproto's
   source, at the commit the alpha was published from. That works too.

4. The console runs at `https://console.group-host.internal:<port>`, behind a
   self-signed certificate. The PDS reaches OAuth clients only over https at a
   hostname, which is why the name is used. Your browser needs to find that name,
   so add it to `/etc/hosts`:

   ```
   127.0.0.1 console.group-host.internal
   ```

   The first time you sign in as the group, your browser will warn about the
   certificate. Accept it to go on.

## Running it

From this experiment's folder, `experiments/commons`:

```bash
GROUP_HOST_DIR=~/src/group-host GROUP_HOST_DEV_ENV=/opt/devenv/node_modules/@atproto/dev-env node dev/network.mjs
```

When the network is ready, it prints its addresses and writes `dev/network.json`,
which the app reads. Then, in another terminal:

```bash
cd app && npm install && npm run dev
```

The app is at http://127.0.0.1:5173. Use that address rather than `localhost`,
because the loopback OAuth client is registered at 127.0.0.1.

After a restart of the network, also restart the app and sign in again. The
network's ports and DIDs change each time.

## A first run

1. Sign in as `alice.test`. She started the group, so she's an admin. Press "Get
   started" on the home page, and she lands in the guided setup.
2. Unlock the admin tools. The console asks alice to sign in at her PDS and
   approve the app. Then answer the setup questions and press "Set it all up".
   Choose "Anyone can ask" to try approvals.
3. In a private window, sign in as `bob.test` and ask to join. Back as alice, let
   him in from Requests, then make him Staff from People.
4. Sign in as `carol.test` once, and invite her from alice's Invite tab. She'll
   see the invite on the home page.

## Publishing lexicons

A PDS grants an app a `space:` scope only for a space type whose schema it can
resolve. On this network the PDS resolves every schema from the
`lexicons.test` account, and `network.mjs` publishes the files in `lexicons/` there
at startup. That covers everything except `com.atproto.*` and `org.atgrp.*`.
After changing a schema, restart the network.
