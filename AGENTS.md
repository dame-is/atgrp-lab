# AGENTS.md

Guidance for AI coding agents (and people) working in this repository.

## What this repo is

`atgrp-lab` is a public workshop for experiments, tools, demos and prototypes built on [Atmosphere Groups](https://www.atmospheregroups.org/), an open spec for groups on atproto. Most of what lands here is a prototype. Some of it will be thrown away, and that's expected.

Ideas live in [`ideas/`](ideas/). Code, once there is some, goes in `experiments/<name>/`.

## The spec in brief

These notes come from spec commit `0885261` (27 November 2026). The spec is in beta, and so are the atproto spaces it builds on. Check the source before relying on any detail here.

- A group is an atproto account: a DID with permissioned spaces under it. One group, one DID.
- A **group host** does for group accounts what a PDS does for people. It hosts and signs the group's repos, acts as the authority for the group's spaces, and is the OAuth server for the group account. Members keep their own accounts and repos on their own PDSes.
- Every group has two spaces that can't be deleted:
  - `org.atgrp.meta/self` holds the `about` record (`displayName`, `description`, `avatar`, `website`) and the `config` record (`joinPolicy`: `open`, `approval` or `invite`). Groups often make this space publicly readable.
  - `org.atgrp.members/self` holds `role`, `membership`, `confirmation`, `rule` and `labeler` records, plus the host-maintained `space` index. Usually readable only by members.
- App data goes in a space of its own per modality (the spec's example is a `community.lexicon.calendar.events` space), not in `meta` or `members`.
- Membership takes two records. The group writes `membership` (which carries the roles) and the member writes `confirmation`. Apps ignore a confirmation with no matching membership.
- Roles are flat. A member can do whatever the union of their roles allows. There are no deny rules.
- An app acts as the group through an OAuth session on the group account. The host caps that session at what the signed-in person's roles allow and re-checks on every write. Personal actions (joining, leaving, reporting) use the person's own service auth instead.
- Permission sets for group sessions: `authManageBasic` (writes `about` and `rule`), `authManageMembers`, `authModerate`, and `authManageAdmin` (all of the above plus `config`, `role`, `labeler` and space policies). `authParticipate` is for personal sessions.
- Group governance (voting, holding periods) and app semantics are deliberately left out of the spec.

## Read before writing code

1. [llms-full.txt](https://www.atmospheregroups.org/llms-full.txt): the spec and every lexicon schema in one file (about 250 KB).
2. [Start building](https://www.atmospheregroups.org/build/): includes a short brief addressed to AI agents. Follow it.
3. [group-host](https://github.com/bluesky-social/group-host): the open source group host (Rust over SQLite). `just dev` runs a local host with its own PDS, PLC directory and test accounts. Its [API reference](https://github.com/bluesky-social/group-host/blob/main/docs/reference/api.md) lists every route and error, and `examples/` has two small TypeScript apps.
4. atproto's guides to [OAuth](https://atproto.com/guides/about-oauth) and [permission requests](https://atproto.com/guides/permission-requests), and the [permissioned data proposal](https://github.com/bluesky-social/proposals/tree/main/0016-permissioned-data) that spaces come from.

Every page on atmospheregroups.org has a Markdown copy at its address followed by `index.md`.

## Things that are easy to get wrong

- **There are two lexicon namespaces.** The standard is `org.atgrp.*`. The reference host at opensocial.fyi publishes its own `fyi.opensocial.*` lexicons, which differ in places. For example, its `profile` record has `banner`, `location`, `topics` and `links`, which `org.atgrp.about` doesn't. group-host also serves non-standard `org.atgrp.internal.*` methods. Before calling a host, check which method NSIDs, space types, record `$type`s and OAuth scopes it actually serves.
- **A public `meta` space is still a space.** Only the empty `declaration` record lives in the group's public repo. Reading `about` or `config` goes through the space API (a credential from `com.atproto.space.authorizeSpaceSync`, then `com.atproto.space.getRecord` and friends), not `com.atproto.repo.getRecord`. This comes from reading group-host's docs, not from a working client, so confirm it against a running host.
- **Spaces need alpha packages.** Use the spaces alpha builds of the atproto npm packages (the `alpha` dist-tag), OAuth clients included.
- **The spec is in beta.** When a feature depends on a part of the spec that isn't settled, say so in the experiment's README and in your reply to the user.

## Rules for agents

- Never ask for a password or an app password. Use OAuth. Keep keys and tokens out of chat, commits and logs.
- This repo is public. Don't commit secrets, `.env` files or OAuth client secrets. Don't commit personal data about real people (names, handles, DIDs, photos of customers or staff) without their consent. Fixtures use made-up data.
- Don't publish anything that presents itself as a real business or group (its name, logo, a public group under its handle) until that business or group has agreed.
- Use a local group-host (`just dev`) for anything that writes. Don't create real groups, send real invites or write to real accounts unless the user asks for that specific action.
- Before writing much code, ask what the person is making and what a group should be able to do in it. The spec site's agent brief says the same.
- Keep experiments independent. One experiment shouldn't import from another. Copy small helpers instead, and propose a shared package if the same helper gets copied a third time.
- If an experiment needs lexicons of its own, stop and ask. The NSID needs a domain the user controls, and it's hard to rename once records exist on the network.
- There's no shared stack yet. Pick one per experiment and note it in the experiment's README. The group-host examples are TypeScript, which makes it the easiest starting point.

## Layout

```
AGENTS.md       this file
CLAUDE.md       points Claude Code at this file
ideas/          one Markdown file per idea, plus an index
experiments/    one folder per prototype (create it when the first one starts)
```

Each experiment folder gets a README that covers:

- what it is and which idea file it came from
- status: `sketch`, `working` or `abandoned`
- how to run it
- the spec commit and host (and host version) it was tested against
- known gaps

When an idea turns into code, link the idea file and the experiment folder to each other and update the table in [`ideas/README.md`](ideas/README.md).

## Writing style

Everything here is public, so write plainly.

- No em dashes. Use a period, comma, semicolon or parentheses.
- Skip filler and hype words ("seamless", "robust", "leverage", "In today's world"). Say the specific thing.
- Be honest about uncertainty. "Untested", "not sure yet" and "needs research" are all fine to write.
- Headings say what's in the section.
