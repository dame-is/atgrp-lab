// Reading and writing the community: the group's info and roster, and this
// app's three kinds of space. Every read here is made as the signed-in
// member, with a credential the group's host gives them for each space
// their roles let them read. The app keeps no copy of any of it.

import { Client, XrpcResponseError, l, type DidString } from '@atproto/lex';
import { SpaceClient, SpaceReader, memberspace } from '@atproto/lex-space';
import { com, community, org } from '#lib/lexicons/index.ts';
import { config } from './config.ts';
import { didResolver } from './oauth.ts';
import { NS, SPACE_TYPES, app, chat, directory, events, inbox, members, meta, spaceRecordUri } from './spaces.ts';

const G = config.groupDid;

const isError = (e: unknown, ...names: string[]) =>
	e instanceof XrpcResponseError && names.includes(e.error);

// ---------------------------------------------------------------- caches

/** One SpaceClient per member per space, so each keeps its credential between requests. */
const spaceClients = new Map<string, SpaceClient>();
function open<S extends l.Space>(viewer: Viewer, schema: S, skey?: string): SpaceClient<S> {
	const key = `${viewer.did} ${schema.spaceType} ${skey ?? ''}`;
	let space = spaceClients.get(key);
	if (!space) {
		const ref = { authority: G, ...(skey ? { skey } : {}) } as SpaceReader.AuthorityRef<S>;
		space = SpaceClient.openSpace(schema, ref, { agent: viewer.client.agent, didResolver }) as SpaceClient;
		spaceClients.set(key, space);
	}
	return space as SpaceClient<S>;
}

type Listed = { repo: string; rkey: string; cid: { toString(): string }; collection: string; record: unknown; valid: boolean };

/**
 * Every record in a space, as the viewer may read them. allRecords() walks
 * the space's writers as the host knows them, and the host learns of a new
 * writer a moment after their PDS takes the write. So the viewer's own repo
 * is read straight from their PDS too, and what they just wrote shows up
 * for them at once.
 */
async function* everyRecord(viewer: Viewer, space: SpaceClient<l.Space>): AsyncGenerator<Listed> {
	const seen = new Set<string>();
	for await (const r of space.allRecords()) {
		seen.add(r.repo);
		yield r as unknown as Listed;
	}
	if (seen.has(viewer.did)) return;
	try {
		for await (const r of space.records({ repo: viewer.did })) {
			const item = r as unknown as { rkey: string; cid: Listed['cid']; collection: string; value: unknown; valid: boolean };
			yield { repo: viewer.did, rkey: item.rkey, cid: item.cid, collection: item.collection, record: item.value, valid: item.valid };
		}
	} catch (e) {
		if (!isError(e, 'RepoNotFound', 'RecordNotFound', 'SpaceNotFound')) throw e;
	}
}

export function forgetViewer(did: DidString) {
	for (const key of spaceClients.keys()) if (key.startsWith(`${did} `)) spaceClients.delete(key);
}

const handles = new Map<string, string>();
/** A DID's handle, from its DID document, or the DID itself. */
export async function handleOf(did: string): Promise<string> {
	if (handles.has(did)) return handles.get(did)!;
	let handle = did;
	try {
		const doc = await didResolver.resolve(did as DidString);
		const aka = doc.alsoKnownAs?.find((a) => a.startsWith('at://'));
		if (aka) handle = aka.slice('at://'.length);
	} catch {}
	handles.set(did, handle);
	return handle;
}

let host: { url: string; did: string } | undefined;
/** The group's host: the PDS its DID document names, and the DID it gives for itself. */
async function groupHost() {
	if (host) return host;
	const doc = await didResolver.resolve(G);
	const pds = doc.service?.find((s) => s.id === '#atproto_pds' || s.id === `${G}#atproto_pds`);
	const url = String(pds?.serviceEndpoint);
	const described = await new Client(url).call(com.atproto.server.describeServer);
	host = { url, did: described.did };
	return host;
}

// ---------------------------------------------------------------- the group

export type Role = {
	id: string;
	displayName: string;
	description?: string;
	/** Runs the group: settings, roles and spaces. */
	isAdmin: boolean;
	/** May let people in, decline requests and send invites. */
	canAdmit: boolean;
	/** May block people, with a takedown label. */
	canBlock: boolean;
	/** Given to everyone let in through a join request. */
	isDefault: boolean;
	canAssign: string[];
};
export type Member = { did: string; handle: string; roles: string[]; confirmed: boolean; since?: string };
export type Viewer = { did: DidString; client: Client };
export type Group = {
	about?: org.atgrp.about.Main;
	joinPolicy?: string;
	/** Null when no one's signed in. */
	viewer: null | {
		did: string;
		handle: string;
		isMember: boolean;
		confirmed: boolean;
		isAdmin: boolean;
		/** Whether they may let people in and invite them (admins and staff). */
		canAdmit: boolean;
		/** Whether they may block and unblock people. */
		canBlock: boolean;
		/** The roles they may give or take away. */
		assignable: string[];
	};
	roles: Role[];
	roster: Member[];
	/** People kept out by a takedown label in the members space. */
	blocked: { did: string; handle: string; rkey: string }[];
	/** The spaces in the group's index, as space refs. */
	spaces: string[];
};

// The host's permission sets for group sessions (Atmosphere Groups,
// section 6). A role holding one may do that much as the group.
const SETS = {
	admin: 'include:org.atgrp.authManageAdmin',
	members: 'include:org.atgrp.authManageMembers',
	moderate: 'include:org.atgrp.authModerate'
};
const holds = (permissions: string[] | undefined, set: string) =>
	permissions?.some((p) => p === set || p.startsWith(`${set}?`)) ?? false;
export const EVERY_ROLE = '*';

/**
 * The group as the viewer sees it. Anyone sees its meta space while it's
 * public. Only members can read the members space; the host answers anyone
 * else `SpaceNotFound`, which is how the app learns the viewer isn't one.
 */
export async function readGroup(viewer?: Viewer): Promise<Group> {
	const group: Group = { viewer: null, roles: [], roster: [], blocked: [], spaces: [] };

	const metaReader = viewer
		? open(viewer, meta)
		: SpaceReader.openSpace(meta, { authority: G }, { didResolver });
	try {
		for await (const r of metaReader.allRecords()) {
			if (!r.valid || r.repo !== G) continue;
			if (r.collection === org.atgrp.about.$type) group.about = r.record as org.atgrp.about.Main;
			if (r.collection === org.atgrp.config.$type) group.joinPolicy = (r.record as org.atgrp.config.Main).joinPolicy;
		}
	} catch (e) {
		if (!isError(e, 'SpaceNotFound')) throw e;
	}
	if (!viewer) return group;

	group.viewer = {
		did: viewer.did,
		handle: await handleOf(viewer.did),
		isMember: false,
		confirmed: false,
		isAdmin: false,
		canAdmit: false,
		canBlock: false,
		assignable: []
	};
	const roles = new Map<string, org.atgrp.role.Main>();
	const memberships = new Map<string, org.atgrp.membership.Main>();
	const confirmed = new Set<string>();
	const takenDown = new Map<string, string>();
	const now = new Date().toISOString();
	try {
		for await (const r of everyRecord(viewer, open(viewer, members) as never)) {
			if (!r.valid) continue;
			// Only the group's own records count, except each member's confirmation.
			if (r.collection === org.atgrp.confirmation.$type) {
				confirmed.add(r.repo);
				continue;
			}
			if (r.repo !== G) continue;
			if (r.collection === org.atgrp.role.$type) roles.set(r.rkey, r.record as org.atgrp.role.Main);
			if (r.collection === org.atgrp.membership.$type)
				memberships.set(r.rkey, r.record as org.atgrp.membership.Main);
			if (r.collection === org.atgrp.space.$type) group.spaces.push((r.record as org.atgrp.space.Main).space);
			if (r.collection === com.atproto.label.record.$type) {
				const { uri, val, exp } = r.record as com.atproto.label.record.Main;
				if (val === '!takedown' && (!exp || exp > now)) takenDown.set(uri, r.rkey);
			}
		}
	} catch (e) {
		if (isError(e, 'SpaceNotFound')) return group; // not a member
		throw e;
	}

	group.roles = [...roles].map(([id, r]) => ({
		id,
		displayName: r.displayName ?? id,
		description: r.description,
		isAdmin: holds(r.permissions, SETS.admin),
		canAdmit: holds(r.permissions, SETS.admin) || holds(r.permissions, SETS.members),
		canBlock: holds(r.permissions, SETS.admin) || holds(r.permissions, SETS.moderate),
		isDefault: r.default ?? false,
		canAssign: r.canAssign ?? []
	}));
	for (const [did, m] of memberships) {
		if (takenDown.has(did)) continue;
		group.roster.push({ did, handle: await handleOf(did), roles: m.roles, confirmed: confirmed.has(did), since: m.createdAt });
	}
	group.roster.sort((a, b) => a.handle.localeCompare(b.handle));
	for (const [did, rkey] of takenDown)
		if (did.startsWith('did:')) group.blocked.push({ did, handle: await handleOf(did), rkey });

	const mine = takenDown.has(viewer.did) ? [] : (memberships.get(viewer.did)?.roles ?? []);
	const held = group.roles.filter((r) => mine.includes(r.id));
	group.viewer.isMember = memberships.has(viewer.did) && !takenDown.has(viewer.did);
	group.viewer.confirmed = confirmed.has(viewer.did);
	group.viewer.isAdmin = held.some((r) => r.isAdmin);
	group.viewer.canAdmit = held.some((r) => r.canAdmit);
	group.viewer.canBlock = held.some((r) => r.canBlock);
	const assignable = new Set(held.flatMap((r) => r.canAssign));
	group.viewer.assignable = assignable.has(EVERY_ROLE) ? group.roles.map((r) => r.id) : [...assignable];
	return group;
}

/** Which of the app's spaces the group has made, by their place in its index. */
export function appSpaces(group: Group) {
	const of = (type: string) =>
		group.spaces.filter((s) => s.startsWith(`at:space/${G}/${type}/`)).map((s) => s.split('/').pop()!);
	return {
		directory: of(SPACE_TYPES.directory).includes('self'),
		events: of(SPACE_TYPES.events).includes('self'),
		channels: of(SPACE_TYPES.chat)
	};
}

// ---------------------------------------------------------------- joining

/**
 * Makes the person's inbox if they have none, so groups can invite them
 * (section 10). Anyone may write to it; the person decides what to accept.
 */
export async function ensureInbox(viewer: Viewer) {
	try {
		await SpaceClient.createSpace(viewer.client.agent, inbox, { policy: memberspace.policy.$build({ publicWrite: true }) }, { didResolver });
	} catch (e) {
		if (!isError(e, 'SpaceAlreadyExists')) throw e;
	}
}

export type Invite = { uri: string; message?: string; createdAt: string; expiresAt?: string };

/** This group's invites in the viewer's inbox: records the group wrote there. */
export async function readInvites(viewer: Viewer): Promise<Invite[]> {
	const space = SpaceClient.openSpace(inbox, { authority: viewer.did } as never, { agent: viewer.client.agent, didResolver });
	const found: Invite[] = [];
	const now = new Date().toISOString();
	try {
		for await (const r of space.records({ repo: G })) {
			if (!r.valid || r.collection !== org.atgrp.invite.$type) continue;
			const v = (r as unknown as { value: org.atgrp.invite.Main }).value;
			if (v.expiresAt && v.expiresAt < now) continue;
			found.push({ uri: spaceRecordUri(space.uri, G, r.collection, r.rkey), message: v.message, createdAt: v.createdAt, expiresAt: v.expiresAt });
		}
	} catch (e) {
		if (isError(e, 'SpaceNotFound', 'RepoNotFound', 'RecordNotFound')) return [];
		throw e;
	}
	return found;
}

/**
 * Joins the group, as the spec's join flow goes (section 5 and section 10):
 * make the person's inbox if they have none, so invites can reach them;
 * ask the group's host to let them in, through their own PDS, which signs
 * the call as them, redeeming an invite if they have one; once admitted,
 * write their confirmation in the members space.
 */
export async function join(viewer: Viewer, options: { message?: string; invite?: string } = {}) {
	await ensureInbox(viewer);
	const { did: hostDid } = await groupHost();
	const asked = await viewer.client.call(
		org.atgrp.requestJoin,
		{
			group: G,
			...(options.message ? { message: options.message } : {}),
			...(options.invite ? { invite: options.invite as l.AtUriString } : {})
		},
		{ service: `${hostDid}#atgrp` as `did:${string}:${string}#atproto_labeler` }
	);
	if (asked.status === 'admitted') await confirm(viewer);
	return asked.status;
}

/** Withdraws the viewer's pending join request. */
export async function cancelJoin(viewer: Viewer) {
	const { did: hostDid } = await groupHost();
	try {
		await viewer.client.call(org.atgrp.cancelJoinRequest, { group: G }, {
			service: `${hostDid}#atgrp` as `did:${string}:${string}#atproto_labeler`
		});
	} catch (e) {
		if (!isError(e, 'JoinRequestNotFound')) throw e;
	}
}

/** The member's side of their membership, in their own repo in the members space. */
export async function confirm(viewer: Viewer) {
	await open(viewer, members).put(org.atgrp.confirmation.$build({ createdAt: l.currentDatetimeString() }));
}

// ---------------------------------------------------------------- directory

export type Profile = app.profile.Main & { did: string; handle: string };

export async function readDirectory(viewer: Viewer, group: Group): Promise<Profile[]> {
	const inRoster = new Set(group.roster.map((m) => m.did));
	const profiles: Profile[] = [];
	for await (const r of everyRecord(viewer, open(viewer, directory) as never)) {
		if (!r.valid || r.collection !== app.profile.$type || r.rkey !== 'self') continue;
		if (!inRoster.has(r.repo)) continue; // a former member's profile, still in their repo
		profiles.push({ ...(r.record as app.profile.Main), did: r.repo, handle: await handleOf(r.repo) });
	}
	return profiles.sort((a, b) => (a.displayName ?? a.handle).localeCompare(b.displayName ?? b.handle));
}

export async function readOwnProfile(viewer: Viewer) {
	try {
		const got = await open(viewer, directory).get(app.profile.$type, {} as never);
		return got.value as app.profile.Main;
	} catch (e) {
		if (isError(e, 'RecordNotFound')) return undefined;
		throw e;
	}
}

export async function saveProfile(viewer: Viewer, profile: Omit<app.profile.Main, '$type' | 'createdAt' | 'updatedAt'>) {
	const before = await readOwnProfile(viewer);
	const now = l.currentDatetimeString();
	await open(viewer, directory).put(
		app.profile.$build({ ...profile, createdAt: before?.createdAt ?? now, updatedAt: now })
	);
}

// ---------------------------------------------------------------- chat

export type Channel = {
	id: string;
	name: string;
	description?: string;
	order?: number;
	/** The roles whose holders may post, from the policy the host publishes in the space. */
	writers: string[];
};
export type Message = { uri: string; did: string; handle: string; text: string; createdAt: string; mine: boolean };

/**
 * A channel's details, as the group wrote them in the channel's space, and
 * who may post there, from the space's policy. The host publishes each
 * space's policy in it as the group's com.atproto.space.policy record, so
 * members can read the rules (section 5).
 */
export async function readChannelInfo(viewer: Viewer, id: string): Promise<Channel> {
	const space = open(viewer, chat, id);
	const [info, policy] = await Promise.all([
		space.getRecord(app.channel.$type, 'self', { repo: G }).catch(() => undefined),
		space.getRecord('com.atproto.space.policy', 'self', { repo: G }).catch(() => undefined)
	]);
	const value = info?.body.value as unknown as app.channel.Main | undefined;
	// The published record holds the space's policy: here, an org.atgrp.policy.
	type Published = { policy?: { $type?: string; grants?: { role: string; write?: boolean }[] } };
	const published = (policy?.body.value as Published | undefined)?.policy;
	const grants = published?.$type === 'org.atgrp.policy' ? (published.grants ?? []) : [];
	return {
		id,
		name: value?.name ?? id,
		description: value?.description,
		order: value?.order,
		writers: grants.filter((g) => g.write).map((g) => g.role)
	};
}

/** Whether the viewer's roles let them post in a channel. */
export const mayPost = (group: Group, channel: Channel) => {
	const mine = group.roster.find((m) => m.did === group.viewer?.did)?.roles ?? [];
	return mine.some((r) => channel.writers.includes(r));
};

export async function readChannels(viewer: Viewer, group: Group): Promise<Channel[]> {
	const channels = await Promise.all(appSpaces(group).channels.map((id) => readChannelInfo(viewer, id)));
	return channels.sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || a.name.localeCompare(b.name));
}

export async function readMessages(viewer: Viewer, id: string, group: Group): Promise<Message[]> {
	const inRoster = new Set(group.roster.map((m) => m.did));
	const messages: Message[] = [];
	const space = open(viewer, chat, id);
	for await (const r of everyRecord(viewer, space as never)) {
		if (!r.valid || r.collection !== app.message.$type || !inRoster.has(r.repo)) continue;
		const m = r.record as app.message.Main;
		messages.push({
			uri: spaceRecordUri(space.uri, r.repo, r.collection, r.rkey),
			did: r.repo,
			handle: await handleOf(r.repo),
			text: m.text,
			createdAt: m.createdAt,
			mine: r.repo === viewer.did
		});
	}
	return messages.sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(-200);
}

export async function postMessage(viewer: Viewer, id: string, text: string) {
	await open(viewer, chat, id).create(app.message.$build({ text, createdAt: l.currentDatetimeString() }));
}

export async function deleteMessage(viewer: Viewer, id: string, rkey: string) {
	await open(viewer, chat, id).deleteRecord(app.message.$type, rkey);
}

// ---------------------------------------------------------------- events

type CalEvent = community.lexicon.calendar.event.Main;
type Rsvp = community.lexicon.calendar.rsvp.Main;
export type EventView = {
	uri: string;
	cid: string;
	did: string;
	handle: string;
	name: string;
	description?: string;
	startsAt?: string;
	endsAt?: string;
	location?: string;
	going: string[];
	interested: string[];
	mine: boolean;
	myRsvp?: { rkey: string; status: string };
};

const short = (status: string) => status.split('#').pop()!;

export async function readEvents(viewer: Viewer, group: Group): Promise<EventView[]> {
	const inRoster = new Set(group.roster.map((m) => m.did));
	const space = open(viewer, events);
	const found = new Map<string, EventView>();
	const rsvps: { repo: string; rkey: string; value: Rsvp }[] = [];
	for await (const r of everyRecord(viewer, space as never)) {
		if (!r.valid || !inRoster.has(r.repo)) continue;
		if (r.collection === community.lexicon.calendar.event.$type) {
			const e = r.record as CalEvent;
			const uri = spaceRecordUri(space.uri, r.repo, r.collection, r.rkey);
			const place = e.locations?.find((x) => '$type' in x && x.$type === 'community.lexicon.location.address') as
				| { name?: string; street?: string; locality?: string }
				| undefined;
			found.set(uri, {
				uri,
				cid: r.cid.toString(),
				did: r.repo,
				handle: await handleOf(r.repo),
				name: e.name,
				description: e.description,
				startsAt: e.startsAt,
				endsAt: e.endsAt,
				location: place?.name ?? place?.street,
				going: [],
				interested: [],
				mine: r.repo === viewer.did
			});
		}
		if (r.collection === community.lexicon.calendar.rsvp.$type)
			rsvps.push({ repo: r.repo, rkey: r.rkey, value: r.record as Rsvp });
	}
	// Each person's latest RSVP to an event is the one that counts.
	rsvps.sort((a, b) => a.rkey.localeCompare(b.rkey));
	const latest = new Map<string, (typeof rsvps)[number]>();
	for (const r of rsvps) latest.set(`${r.repo} ${r.value.subject.uri}`, r);
	for (const r of latest.values()) {
		const event = found.get(r.value.subject.uri);
		if (!event) continue;
		const status = short(r.value.status);
		const handle = await handleOf(r.repo);
		if (status === 'going') event.going.push(handle);
		if (status === 'interested') event.interested.push(handle);
		if (r.repo === viewer.did) event.myRsvp = { rkey: r.rkey, status };
	}
	const upcoming = (e: EventView) => e.startsAt ?? '9999';
	return [...found.values()].sort((a, b) => upcoming(a).localeCompare(upcoming(b)));
}

export async function createEvent(
	viewer: Viewer,
	input: { name: string; description?: string; startsAt?: string; endsAt?: string; location?: string }
) {
	await open(viewer, events).create(
		community.lexicon.calendar.event.$build({
			name: input.name,
			createdAt: l.currentDatetimeString(),
			mode: 'community.lexicon.calendar.event#inperson',
			status: 'community.lexicon.calendar.event#scheduled',
			...(input.description ? { description: input.description } : {}),
			...(input.startsAt ? { startsAt: input.startsAt as l.DatetimeString } : {}),
			...(input.endsAt ? { endsAt: input.endsAt as l.DatetimeString } : {}),
			...(input.location
				? { locations: [{ $type: 'community.lexicon.location.address' as const, country: config.community.country, name: input.location }] }
				: {})
		} as CalEvent)
	);
}

/** Replaces the viewer's RSVP to an event. An RSVP points at the event by URI and CID. */
export async function rsvp(viewer: Viewer, event: { uri: string; cid: string }, status: 'going' | 'interested' | 'notgoing', previous?: string) {
	const space = open(viewer, events);
	if (previous) await space.deleteRecord(community.lexicon.calendar.rsvp.$type, previous);
	await space.create(
		community.lexicon.calendar.rsvp.$build({
			subject: { uri: event.uri, cid: event.cid } as Rsvp['subject'],
			status: `community.lexicon.calendar.rsvp#${status}`
		})
	);
}

export async function deleteEvent(viewer: Viewer, rkey: string) {
	await open(viewer, events).deleteRecord(community.lexicon.calendar.event.$type, rkey);
}

export { NS };
