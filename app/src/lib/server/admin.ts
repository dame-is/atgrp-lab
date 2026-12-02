// What the app does as the group, through a member's group session:
// letting people in and inviting them, giving roles, removing and
// blocking, changing the group's info and join policy, making the
// community's spaces (each under an org.atgrp.policy, Atmosphere Groups
// section 5) and naming the chat channels.
//
// Every write here is checked by the group's host against the roles of
// the member who signed the session in, so a staff member's session can
// only do what staff may. The app's own checks only decide what to show.
//
// The spec's convention is that every group has an `admin` and a `member`
// role, which group hosts make when a group starts. This app adds a
// `staff` role. The policies here grant to those three.

import { Client, XrpcResponseError, l, type DidString } from '@atproto/lex';
import { SpaceClient } from '@atproto/lex-space';
import { com, org } from '#lib/lexicons/index.ts';
import type { Group } from './community.ts';
import { handleOf } from './community.ts';
import { config } from './config.ts';
import { didResolver } from './oauth.ts';
import { NS, SPACE_TYPES, app, chat, inbox, members, meta } from './spaces.ts';

const G = config.groupDid;

/** The role this app adds for the people who run the place day to day. */
export const STAFF = 'staff';

type Grant = { role: string; read?: boolean; write?: boolean; permissions?: string[] };

/** Members read and write; so do admins. */
const everyone: Grant[] = [
	{ role: 'member', read: true, write: true },
	{ role: 'admin', read: true, write: true }
];
/** Members read; staff and admins write. */
const staffWrite: Grant[] = [
	{ role: 'member', read: true },
	{ role: STAFF, read: true, write: true },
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

async function xrpc(group: Client, nsid: string, body?: unknown, params?: Record<string, string>) {
	const query = params ? `?${new URLSearchParams(params)}` : '';
	const res = await group.agent.fetchHandler(
		`/xrpc/${nsid}${query}`,
		body === undefined
			? { method: 'GET' }
			: { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
	);
	const json = await res.json().catch(() => ({}));
	if (res.ok) return { ok: true as const, json };
	return { ok: false as const, json, error: String(json.error ?? res.status), message: String(json.message ?? '') };
}

/** An error a person can act on, from a failed request to the group's host. */
export class AdminError extends Error {}
const fail = (what: string, r: { error: string; message: string }) => {
	throw new AdminError(`${what}: ${r.error}${r.message ? ` (${r.message})` : ''}`);
};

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
	const made = await ensureSpace(group, SPACE_TYPES.chat, channel.id, channelGrants(channel.adminsOnly ? staffWrite : everyone));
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

// ---------------------------------------------------------------- people

const space = <S extends l.Space>(group: Client, schema: S, authority: string = G) =>
	SpaceClient.openSpace(schema, { authority } as never, { agent: group.agent, didResolver }) as SpaceClient<S>;

export type JoinRequest = { did: string; handle: string; message?: string; createdAt: string };

/** The people waiting to be let in. The host keeps these privately (section 5). */
export async function listJoinRequests(group: Client): Promise<JoinRequest[]> {
	const out: JoinRequest[] = [];
	let cursor: string | undefined;
	do {
		const r = await xrpc(group, 'org.atgrp.listJoinRequests', undefined, { limit: '100', ...(cursor ? { cursor } : {}) });
		if (!r.ok) fail('Couldn\'t load join requests', r);
		for (const q of r.json.requests as org.atgrp.defs.JoinRequest[])
			out.push({ did: q.member, handle: await handleOf(q.member), message: q.message, createdAt: q.createdAt });
		cursor = r.json.cursor;
	} while (cursor);
	return out.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** The roles someone let in gets: member, and any role marked as given to everyone. */
export const defaultRoles = (info: Group) => [...new Set(['member', ...info.roles.filter((r) => r.isDefault).map((r) => r.id)])];

/**
 * Lets someone in, by writing their membership as the group, which is how
 * the spec approves a join request. They confirm it from their side the
 * next time they visit.
 */
export async function approve(group: Client, info: Group, did: string) {
	const membership = org.atgrp.membership.$build({ roles: defaultRoles(info), createdAt: l.currentDatetimeString() });
	await space(group, members).createRecord(membership, did);
}

export async function decline(group: Client, did: string) {
	const r = await xrpc(group, 'org.atgrp.denyJoinRequest', { member: did });
	if (!r.ok && r.error !== 'JoinRequestNotFound') fail('Couldn\'t decline the request', r);
}

/** Gives someone these roles, keeping when they joined. */
export async function setRoles(group: Client, info: Group, did: string, roles: string[]) {
	if (roles.length === 0) throw new AdminError('Everyone in the community needs at least one role.');
	const since = info.roster.find((m) => m.did === did)?.since;
	const membership = org.atgrp.membership.$build({
		roles,
		createdAt: (since ?? l.currentDatetimeString()) as l.DatetimeString
	});
	await space(group, members).putRecord(membership, did);
}

/** Takes someone out of the community. If anyone can join, they can come back. */
export async function remove(group: Client, did: string) {
	await space(group, members).deleteRecord(org.atgrp.membership.$type, did);
}

/**
 * Removes someone and keeps them out, with a takedown label on their
 * account in the members space: the group's own record of who's blocked.
 * This app hides a blocked person's posts and won't count them as a
 * member. Whether a host also refuses their join requests is up to the
 * host; group-host's label handling is described in its docs.
 */
export async function block(group: Client, info: Group, did: string) {
	// The label first: if the host refuses it, nothing else has changed.
	const label = com.atproto.label.record.$build({ uri: did as `${string}:${string}`, val: '!takedown', cts: l.currentDatetimeString() });
	await space(group, members).createRecord(label);
	if (info.roster.some((m) => m.did === did)) await remove(group, did);
	await decline(group, did);
}

export async function unblock(group: Client, rkey: string) {
	await space(group, members).deleteRecord(com.atproto.label.record.$type, rkey);
}

/**
 * Invites someone by handle: an org.atgrp.invite, written as the group
 * into their inbox space. They need an inbox, which this app makes for
 * everyone who signs in to it.
 */
export async function invite(group: Client, handle: string, message?: string) {
	const clean = handle.trim().replace(/^@/, '').toLowerCase();
	let did: DidString;
	try {
		const res = await new Client(config.handleResolver).call(com.atproto.identity.resolveHandle, { handle: clean as l.HandleString });
		did = res.did;
	} catch {
		throw new AdminError(`Couldn't find @${clean}. Check the spelling of their handle.`);
	}
	const record = org.atgrp.invite.$build({
		createdAt: l.currentDatetimeString(),
		...(message?.trim() ? { message: message.trim() } : {})
	});
	try {
		await space(group, inbox, did).createRecord(record);
	} catch (e) {
		if (e instanceof XrpcResponseError && e.error === 'SpaceNotFound')
			throw new AdminError(
				`@${clean} can't get invites yet. Ask them to sign in here once (they don't need to join), then invite them again.`
			);
		throw e;
	}
	return { did, handle: clean };
}

// ---------------------------------------------------------------- the group's info

/** The group's name, description and website, keeping its picture. */
export async function saveAbout(group: Client, info: Group, about: { displayName: string; description?: string; website?: string }) {
	const record = org.atgrp.about.$build({
		...(info.about?.avatar ? { avatar: info.about.avatar } : {}),
		displayName: about.displayName,
		...(about.description ? { description: about.description } : {}),
		...(about.website ? { website: about.website as l.UriString } : {})
	});
	await space(group, meta).putRecord(record, 'self');
}

export type JoinPolicy = 'open' | 'approval' | 'invite';
export async function setJoinPolicy(group: Client, joinPolicy: JoinPolicy) {
	await space(group, meta).putRecord(org.atgrp.config.$build({ joinPolicy }), 'self');
}

/**
 * The staff role, if the group hasn't got one: people who let others in,
 * send invites, remove or block members and post announcements, without
 * changing settings or roles. Its permission sets (the host's
 * authManageMembers and authModerate) are what a staff member's group
 * session may hold; `canAssign` lets them give only the member role.
 */
const STAFF_PERMISSIONS = ['include:org.atgrp.authManageMembers', 'include:org.atgrp.authModerate'];
export async function ensureStaffRole(group: Client, info: Group) {
	const existing = info.roles.find((r) => r.id === STAFF);
	if (existing?.canAdmit && existing.canBlock) return 'up to date';
	// A staff role made by an earlier version of this app, without blocking,
	// gets it; one the group made itself keeps its own name and description.
	const role = org.atgrp.role.$build({
		displayName: existing?.displayName ?? 'Staff',
		description: existing?.description ?? 'Lets people in, sends invites, removes or blocks members, and posts announcements.',
		permissions: STAFF_PERMISSIONS,
		canAssign: existing?.canAssign.length ? existing.canAssign : ['member']
	});
	await space(group, members).putRecord(role, STAFF);
	return existing ? 'updated' : 'created';
}

export const explain = (e: unknown) => {
	if (e instanceof AdminError) return e.message;
	if (e instanceof XrpcResponseError) {
		if (e.error === 'ScopeMissing' || e.error === 'Forbidden' || e.error === 'InsufficientScope')
			return `The group's host didn't allow that (${e.error}: ${e.message}). Your role may not include it, or your admin sign-in is from before this app asked for it: unlock admin tools again.`;
		return `${e.error}: ${e.message}`;
	}
	return e instanceof Error ? e.message : String(e);
};
