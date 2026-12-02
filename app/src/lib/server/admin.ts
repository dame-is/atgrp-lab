// What the app does as the group, through an admin's group session: make
// the community's spaces, each under an org.atgrp.policy (Atmosphere
// Groups, section 5), and name the chat channels.
//
// The spec's convention is that every group has an `admin` and a `member`
// role, which group hosts make when a group starts, so the policies here
// grant to those two. A group that renamed them would need these changed.

import { Client, XrpcResponseError, l } from '@atproto/lex';
import { SpaceClient } from '@atproto/lex-space';
import { config } from './config.ts';
import { didResolver } from './oauth.ts';
import { NS, SPACE_TYPES, app, chat } from './spaces.ts';

type Grant = { role: string; read?: boolean; write?: boolean; permissions?: string[] };

/** Members read and write; so do admins. */
const everyone: Grant[] = [
	{ role: 'member', read: true, write: true },
	{ role: 'admin', read: true, write: true }
];
/** Members read; only admins write. */
const adminsWrite: Grant[] = [
	{ role: 'member', read: true },
	{ role: 'admin', read: true, write: true }
];
/**
 * In a chat space, admins may also write the channel's record as the
 * group. A host decides what someone may write as the group in a space by
 * that space's policy (section 5: a grant's `permissions` are for acting
 * as the group in that space).
 */
const channelGrants = (base: Grant[]): Grant[] =>
	base.map((g) =>
		g.role === 'admin' ? { ...g, permissions: [`space:${SPACE_TYPES.chat}?collection=${NS}.channel`] } : g
	);

async function xrpc(group: Client, nsid: string, body: unknown) {
	const res = await group.agent.fetchHandler(`/xrpc/${nsid}`, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(body)
	});
	if (res.ok) return { ok: true as const };
	const err = await res.json().catch(() => ({}));
	return { ok: false as const, error: String(err.error ?? res.status), message: String(err.message ?? '') };
}

/**
 * Makes a space under the group with the policy given, or, if it's there,
 * puts it under that policy, so running setup again brings an older space
 * up to date. The alpha's typed createSpace takes only the three baseline
 * policies, so these requests are sent as they are: a group host takes an
 * org.atgrp.policy, and refuses the baseline ones.
 */
async function ensureSpace(group: Client, spaceType: string, skey: string, grants: Grant[]) {
	const policy = { $type: 'org.atgrp.policy', publicRead: false, grants };
	const made = await xrpc(group, 'com.atproto.space.createSpace', { spaceType, skey, policy });
	if (made.ok) return 'created';
	if (made.error !== 'SpaceAlreadyExists')
		throw new Error(`createSpace ${spaceType}/${skey}: ${made.error} ${made.message}`);
	const space = `at:space/${config.groupDid}/${spaceType}/${skey}`;
	const updated = await xrpc(group, 'com.atproto.space.updateSpace', { space, policy });
	if (!updated.ok) throw new Error(`updateSpace ${spaceType}/${skey}: ${updated.error} ${updated.message}`);
	return 'up to date';
}

export async function createDirectory(group: Client) {
	return ensureSpace(group, SPACE_TYPES.directory, 'self', everyone);
}

export async function createEvents(group: Client) {
	return ensureSpace(group, SPACE_TYPES.events, 'self', everyone);
}

export async function createChannel(
	group: Client,
	channel: { id: string; name: string; description?: string; adminsOnly?: boolean },
	order: number
) {
	const made = await ensureSpace(group, SPACE_TYPES.chat, channel.id, channelGrants(channel.adminsOnly ? adminsWrite : everyone));
	// The channel's name and purpose, in the group's own repo in its space.
	const space = SpaceClient.openSpace(
		chat,
		{ authority: config.groupDid, skey: channel.id },
		{ agent: group.agent, didResolver }
	);
	await space.put(
		app.channel.$build({
			name: channel.name,
			...(channel.description ? { description: channel.description } : {}),
			order,
			createdAt: l.currentDatetimeString()
		})
	);
	return made;
}

export const explain = (e: unknown) =>
	e instanceof XrpcResponseError ? `${e.error}: ${e.message}` : e instanceof Error ? e.message : String(e);
