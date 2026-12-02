# Commons

A small online space for a group of people who already meet in person, built on
[Atmosphere Groups](https://www.atmospheregroups.org) and atproto's permissioned
spaces. The first copy is for a neighbourhood coffee shop, "The Corner Café", a
placeholder name. It's meant to be forked by other cafés, clubs and groups.

People sign in with their own Atmosphere account (a Bluesky account works). Inside, they can:

- write a profile for the member directory: name, pronouns, a short bio,
  interests and links;
- talk in chat channels (#general, #introductions, and #announcements, where only
  admins post). A new post in #announcements stays pinned above the other
  channels for two weeks;
- post events and say whether they're going.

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
- **As the group, at the group's host.** An admin signs in here to make the
  spaces and name the channels. The host checks the admin's roles and gives the
  app no more than they allow (spec section 6). Each admin gets a session of
  their own.

| What | Space type | Key | Who writes |
| --- | --- | --- | --- |
| Group info, join policy | `org.atgrp.meta` | `self` | the group |
| Roles, roster, confirmations | `org.atgrp.members` | `self` | the group; each member writes their own confirmation |
| Member directory | `com.example.commons.directory` | `self` | each member, one `profile` each |
| A chat channel | `com.example.commons.chat` | the channel's id | members (or only admins) write `message`s; the group writes the `channel` record |
| Events | `com.example.commons.events` | `self` | members write `community.lexicon.calendar.event` and `.rsvp` |

Each app space sits under an `org.atgrp.policy` that grants the spec's `member`
and `admin` roles. The policies are in `app/src/lib/server/admin.ts`. Events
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
  - `src/lib/server/spaces.ts`: the space types.
  - `src/routes/+layout.svelte`: the layout. Members get the channel list down
    the side on wide screens and tabs along the bottom on phones, and land in
    the first channel when they open the app.
  - `src/routes/chat/`: a channel, with the next few events and the community's
    description in a column beside it on wide screens.
- `dev/network.mjs`: a local test network (see `dev/README.md`).
- `dev/rename-namespace.mjs`: moves the app's lexicons to your own namespace.

## Running it

To run it locally, follow [dev/README.md](dev/README.md). In short: start the test network,
then `cd app && npm install && npm run dev`, and open http://127.0.0.1:5173.

On a fresh network, sign in as `alice.test` (the group's founder, so an admin), go
to **Setup**, sign in as the group, and make the spaces. Then sign in as
`bob.test` in another browser and join.

## Forking it

1. Edit `community.config.ts`: name, description, country (events need one) and
   channels.
2. Pick a namespace under a domain you control, reversed, and move the app's
   lexicons there:

   ```bash
   node dev/rename-namespace.mjs org.yourdomain.community
   ```

   Then run `npm run lex` in `app/`. A lexicon's NSID says who publishes it, and
   a PDS finds its schema through a `_lexicon` DNS record on that domain. A PDS
   won't grant a `space:` scope for a space type whose schema it can't find, so
   for a real deployment you'll need to publish the schemas there. (The test
   network gets around this by reading every schema from one account.)
3. Change the look in `app/src/app.css`.

Renaming after people have started writing leaves their records under the old
namespace. The script doesn't move data.

## Deploying

This hasn't been tried outside the test network yet. The app reads its settings
from the environment (`app/src/lib/server/config.ts`):

- `GROUP_DID`: the community's group.
- `PUBLIC_URL`: where it's served, over https. The app then publishes its
  OAuth client metadata at `/oauth/member-client-metadata.json` and
  `/oauth/group-client-metadata.json`.
- `PLC_URL`, `HANDLE_RESOLVER`: these default to `https://plc.directory` and
  `https://public.api.bsky.app`.
- `DATA_DIR`: where it keeps its SQLite file of OAuth sessions.

Build it with `npm run build` and run it with `node build`.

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
- **Approving join requests.** The test group is open. For an approval-only
  group, the app sends the request, and an admin approves it in the group
  host's console. The app has no approval screen of its own.
- **No live updates.** Chat polls every 5 seconds. Atmosphere Groups describes
  sync notifications, but this app doesn't use them yet.
- **Freshness.** A space's record listing comes from the host's list of writers,
  which updates a moment after a member's PDS takes a write. The app also reads
  the signed-in member's own repo directly, so they see their own posts at once.
  Other people may see a new member's first post a few seconds late.
- **Privacy.** Space data is private to members by policy, not encrypted. The
  group's host and each member's PDS can read it.
- **Moderation** comes from the members space: a `!takedown` label hides a member's
  records here. Everything else (roles, bans, labels) happens in the host's
  console.
- **Test seeding.** `dev/network.mjs` makes the group with group-host's own
  `org.atgrp.internal.createGroup`. A real group would be created through the
  host's console or the spec's OAuth `prompt=create` flow.
- **Vendored schemas.** I used the spec site's `org.atgrp` schemas, not
  group-host's copies. Eighteen of group-host's copies have extra fields
  (error descriptions, a `bot` flag, internal refs).
