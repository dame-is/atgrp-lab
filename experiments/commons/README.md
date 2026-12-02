# Commons

A small online space for a group of people who already meet in person, built on
[Atmosphere Groups](https://www.atmospheregroups.org) and atproto's permissioned
spaces. The first copy is for a neighbourhood coffee shop, "The Corner Café", a
placeholder name. It's meant to be forked by other cafés, clubs and groups.

People sign in with their own Atmosphere account (a Bluesky account works). Inside, they can:

- write a profile for the member directory: name, pronouns, a short bio,
  interests and links;
- talk in chat channels (#general, #introductions, and #announcements, where only
  staff and admins post). A new post in #announcements stays pinned above the other
  channels for two weeks;
- post events and say whether they're going.

The people who run the place get an admin panel at `/admin`, written for café
staff rather than developers:

- **Requests:** who has asked to join, with their note. Let them in or decline,
  one at a time or all at once.
- **People:** make someone a Member, Staff or Admin, remove them, or remove and
  block them. Removing asks for confirmation first, and the last admin can't step down.
- **Invite:** invite someone by their handle, or share the link.
- **Settings:** the community's name, description, website, and who can join
  (anyone, anyone who asks and is let in, or by invite only).
- **Setup:** a guided first run for the owner.

Staff can let people in, invite them, remove or block members, and post
announcements. Admins can also change settings and roles.

New people get a short onboarding. The home page shows an invite to accept, a
request they're waiting on (which they can withdraw), or a welcome once they're
let in. Then `/welcome` walks them through a profile and a hello in
#introductions.

This is a prototype. It runs on a local test network, and the spec it's built on
is in beta. The "Known gaps" section below lists what isn't settled.

## How it works

The community is one group account, a DID kept by a group host. The prototype
uses Bluesky's [group-host](https://github.com/bluesky-social/group-host). The
group holds the spaces, and each person's posts and profile live in their own
repo, inside those spaces. The app keeps no copy of anyone's data. It reads
everything as the signed-in member, on each request.

There are two kinds of sign-in, both atproto OAuth:

- **As yourself, at your own PDS.** Everything a member writes goes through this
  session: their confirmation of membership, profile, messages, events and RSVPs.
- **As the group, at the group's host.** Staff and admins sign in here
  ("Unlock" in the admin panel) to change anything the group owns: memberships,
  invites, settings, roles, spaces. The host checks the person's roles and gives
  the app no more than they allow (spec section 6). Each person gets a session
  of their own, and "Lock" gives it back.

| What | Space type | Key | Who writes |
| --- | --- | --- | --- |
| Group info, join policy | `org.atgrp.meta` | `self` | the group |
| Roles, roster, confirmations, blocks | `org.atgrp.members` | `self` | the group; each member writes their own confirmation |
| Invites | `org.atgrp.inbox` | `self`, under each person's own DID | the group writes an `invite` into the person's inbox |
| Member directory | `com.example.commons.directory` | `self` | each member, one `profile` each |
| A chat channel | `com.example.commons.chat` | the channel's id | members (or only staff and admins) write `message`s; the group writes the `channel` record |
| Events | `com.example.commons.events` | `self` | members write `community.lexicon.calendar.event` and `.rsvp` |

Each app space sits under an `org.atgrp.policy` that grants the spec's `member`
and `admin` roles, and the `staff` role this app adds. The policies are in
`app/src/lib/server/admin.ts`.

How the admin panel maps to the spec:

- Letting someone in writes their `org.atgrp.membership` as the group (spec
  section 5). Declining calls `org.atgrp.denyJoinRequest`. The list comes from
  `org.atgrp.listJoinRequests`.
- Changing a role rewrites the membership's `roles`. Removing deletes it.
  Blocking also writes a `!takedown` label on the person's DID in the members
  space. This app hides blocked people and their posts.
- The Staff role holds the host's `authManageMembers` and `authModerate`
  permission sets, and `canAssign: ["member"]`.
- Changing the name and join policy writes `org.atgrp.about` and
  `org.atgrp.config` in the meta space.
- Everyone gets an `org.atgrp.inbox` space when they first sign in, so they
  can be invited before they join. Events
reuse the community lexicons for calendar events and RSVPs, so other calendar
apps can read the same record shape.

`com.example.commons` is a placeholder namespace. See "Forking it".

### Where things are

- `community.config.ts`: the community's name, description, country and channels.
- `lexicons/`: the app's own schemas (`com/example/commons/`), with copies of the
  `org.atgrp`, `com.atproto` and `community.lexicon` schemas it builds against.
- `app/`: the SvelteKit app, with a Node server (adapter-node).
  - `src/lib/server/oauth.ts`: both sign-ins and the scopes each asks for.
  - `src/lib/server/community.ts`: every read and write of the community's data.
  - `src/lib/server/admin.ts`: what the app does as the group.
  - `src/lib/server/panel.ts`: who may see which part of the admin panel.
  - `src/lib/roles.ts`: Member, Staff and Admin, as the panel shows them.
  - `src/routes/admin/`: the admin panel. `src/routes/welcome/`: onboarding.
  - `src/lib/server/spaces.ts`: the space types.
  - `src/routes/+layout.svelte`: the layout. Members get the channel list down
    the side on wide screens and tabs along the bottom on phones, and land in
    the first channel when they open the app.
  - `src/routes/chat/`: a channel, with the next few events and the community's
    description in a column beside it on wide screens.
- `dev/network.mjs`: a local test network (see `dev/README.md`).
- `dev/rename-namespace.mjs`: moves the app's lexicons to your own namespace.
- `Dockerfile`: builds and runs the app from this folder.

## Running it

To run it locally, follow [dev/README.md](dev/README.md). In short: start the test network,
then `cd app && npm install && npm run dev`, and open http://127.0.0.1:5173.

On a fresh network, sign in as `alice.test`. She's the group's founder, so she's an admin, and she
lands in the guided setup. Unlock the admin tools, answer the questions, and
press "Set it all up". Then sign in as `bob.test` in another browser and ask to
join, and let him in from alice's Requests tab.

## Forking it

1. Edit `community.config.ts`: name, description, country (events need one) and
   channels.
2. Pick a namespace under a domain you control, reversed, and move the app's
   lexicons there:

   ```bash
   node dev/rename-namespace.mjs org.yourdomain.community
   ```

   Run it from this folder (`experiments/commons`). Then run `npm run lex` in `app/`. A lexicon's NSID says who publishes it, and
   a PDS finds its schema through a `_lexicon` DNS record on that domain. A PDS
   won't grant a `space:` scope for a space type whose schema it can't find, so
   for a real deployment you'll need to publish the schemas there. (The test
   network gets around this by reading every schema from one account.)
3. Change the look in `app/src/app.css`.

Renaming after people have started writing leaves their records under the old
namespace. The script doesn't move data.

## Deploying

This hasn't been tried outside the test network yet. Everything it needs is in
this folder, so you can deploy it from here. To build and run it with Docker:

```bash
docker build -t commons experiments/commons
```

```bash
docker run -p 3000:3000 -v commons-data:/data -e GROUP_DID=did:plc:... -e PUBLIC_URL=https://cafe.example -e ORIGIN=https://cafe.example commons
```

I couldn't build the image here, because this environment has no Docker daemon. I did run the
Dockerfile's steps by hand in a clean folder: install, build without a group,
prune, then start the server and check its OAuth metadata.

The app reads its settings from the environment (`app/src/lib/server/config.ts`):

- `GROUP_DID`: the community's group.
- `PUBLIC_URL`: where it's served, over https. The app then publishes its
  OAuth client metadata at `/oauth/member-client-metadata.json` and
  `/oauth/group-client-metadata.json`.
- `PLC_URL`, `HANDLE_RESOLVER`: these default to `https://plc.directory` and
  `https://public.api.bsky.app`.
- `DATA_DIR`: where it keeps its SQLite file of OAuth sessions and pending
  join requests. Keep it on a volume.
- `REDIS_URL`: keep that state in Redis instead, for hosts with no lasting
  disk. `REDIS_PREFIX` (default `commons:`) starts every key.
- `ORIGIN`: adapter-node needs the public origin (the same as `PUBLIC_URL`) to
  accept form posts behind a proxy. `PORT` defaults to 3000.

Without Docker: `npm ci && npm run build` in `app/`, then `node build`. On a host
like Fly.io, Railway or Render, use this folder as the service's root and the
Dockerfile as its build.

### On Vercel

The app builds with `@sveltejs/adapter-vercel` when Vercel builds it (Vercel
sets `VERCEL=1`), and with adapter-node everywhere else. I've built it in
Vercel's mode here and tested the Redis storage against a local Redis, but I
haven't deployed it to Vercel itself.

1. Import the repo as a new project and set its **Root Directory** to
   `experiments/commons/app`. The build also reads `../lexicons` and
   `../community.config.ts`, so in the project's Build and Deployment
   settings, check that "Include files outside the root directory in the Build
   Step" is on.
2. Add a Redis database from the Marketplace (Upstash) and connect it to the
   project, so it gets `REDIS_URL`. Vercel's functions share no disk, so the
   app keeps sign-ins in Redis there instead of SQLite. Its keys start with
   `commons:` (change it with `REDIS_PREFIX`).
3. Set `GROUP_DID`. Leave `PUBLIC_URL` unset to use the project's production
   domain, `*.vercel.app` or a custom one, or set it yourself. `ORIGIN` isn't
   needed on Vercel.
4. Deploy, and sign in on the production address. Preview deployments sit
   behind Vercel's login by default, and people's PDSes can't get past it to
   read the app's OAuth metadata, so sign-in won't work on previews unless you
   turn that protection off.

If `PUBLIC_URL` changes (say you add a custom domain later), the app's OAuth
client ID changes with it, and everyone signs in again.

Vercel can't host the group host itself, which is a long-running server with a
database. That has to live somewhere else (see below).

You'll need a group to point it at. Bluesky's group-host can be self-hosted.
Hosted group hosts exist, or are coming: Open Social runs one at opensocial.fyi
under its own `fyi.opensocial.*` methods. I haven't checked whether it speaks
the `org.atgrp.*` methods this app uses. Joining in particular calls
`org.atgrp.requestJoin` at the host.

## Known gaps and open questions

- **The spec is in beta, and the packages are alpha builds.** The app pins
  `0.0.0-spaces-alpha-20261124235736` of `@atproto/lex`, `@atproto/lex-space` and
  `@atproto/oauth-client-node`. Two places work around gaps in them:
  - `lex build` can't type a space type with more than one collection, so
    `chat` and `events` are declared by hand in `spaces.ts`.
  - The typed `createSpace` only takes the three baseline policies, so
    `admin.ts` sends `org.atgrp.policy` as raw JSON.
- **Writing as the group.** group-host lets an admin write as the group in an
  app's space only when that space's policy grant lists the permission in
  `permissions`. A role's own `space:*` permission isn't enough. My reading of spec
  section 5 is that role permissions should carry across spaces, so this may be
  a host gap rather than the intended rule. The app sets the per-space grant
  either way.
- **A console bug, worked around.** If staff asked for the admin permission
  set and let the host narrow it, group-host's console (December 2026) failed
  to show the narrowed grant. The page gave a Svelte `each_key_duplicate` error
  when the role held both `authManageMembers` and `authModerate`. Staff now
  ask for exactly those two sets instead. This is worth reporting upstream.
- **Blocked people can still ask to join.** group-host accepts a join request
  from someone with a takedown label. The panel marks them and won't let them in
  until they're unblocked.
- **"Waiting" after a decline.** The host keeps join requests private to the
  group, so the app remembers on its own that someone asked. If staff decline,
  the person still sees "Your request is in" until they withdraw it. The spec
  has no way for them to learn of a decline.
- **Invites need an inbox.** Someone can only be invited after they've signed in
  to this app once (or to any app that made their inbox). The Invite page says
  so when that's the problem.
- **Staff sessions don't follow role changes.** A session at the host holds what
  the person's roles allowed when they unlocked. After a role change, they need
  to lock and unlock again.
- **No live updates.** Chat polls every 5 seconds. Atmosphere Groups describes
  sync notifications, but this app doesn't use them yet.
- **Freshness.** A space's record listing comes from the host's list of writers,
  which updates a moment after a member's PDS takes a write. The app also reads
  the signed-in member's own repo directly, so they see their own posts at once.
  Other people may see a new member's first post a few seconds late.
- **Privacy.** Space data is private to members by policy, not encrypted. The
  group's host and each member's PDS can read it.
- **Moderation** is blocking and removing people. Hiding a single post, reports,
  and the host's moderation queue still happen in the host's console.
- **Test seeding.** `dev/network.mjs` makes the group with group-host's own
  `org.atgrp.internal.createGroup`. A real group would be created through the
  host's console or the spec's OAuth `prompt=create` flow.
- **Vendored schemas.** I used the spec site's `org.atgrp` schemas, not
  group-host's copies. Eighteen of group-host's copies have extra fields
  (error descriptions, a `bot` flag, internal refs).
