// The group's spaces, as this app reads and writes them.
//
// Two come with every group (Atmosphere Groups, section 4): meta, its
// public face, and members, its roster and roles. The other three are this
// app's, each a space of its own under the group, with its own policy:
//
//   <NS>.directory/self        each member's profile, in their own repo
//   <NS>.chat/<channel id>     one per channel: the group's channel record,
//                              and members' messages in their own repos
//   <NS>.events/self           community.lexicon.calendar events and RSVPs
//
// Space types of more than one collection are declared here with
// l.space(): the alpha's `lex build` makes types for them that TypeScript
// can't use (fixed upstream in bluesky-social/atproto#6085).

import { l } from '@atproto/lex';
import { com, community, org } from '#lib/lexicons/index.ts';
// The app's own lexicons. A fork renames this namespace (README, "Forking it").
import * as app from '#lib/lexicons/com/example/commons.ts';

export { app };
export const NS = 'com.example.commons';

export const meta = l.space('literal:self', 'org.atgrp.meta', [org.atgrp.about.main, org.atgrp.config.main]);

export const members = l.space('literal:self', 'org.atgrp.members', [
	org.atgrp.space.main,
	org.atgrp.role.main,
	org.atgrp.membership.main,
	org.atgrp.confirmation.main,
	org.atgrp.rule.main,
	com.atproto.label.record.main
]);

export const inbox = org.atgrp.inbox.main;

export const directory = app.directory.main;

export const chat = l.space('any', `${NS}.chat`, [app.channel.main, app.message.main]);

export const events = l.space('literal:self', `${NS}.events`, [
	community.lexicon.calendar.event.main,
	community.lexicon.calendar.rsvp.main
]);

export const SPACE_TYPES = {
	directory: `${NS}.directory`,
	chat: `${NS}.chat`,
	events: `${NS}.events`
} as const;

/** A record's address in a space: at:space/<authority>/<type>/<skey>/<repo>/<collection>/<rkey>. */
export const spaceRecordUri = (space: string, repo: string, collection: string, rkey: string) =>
	`${space}/${repo}/${collection}/${rkey}` as const;
