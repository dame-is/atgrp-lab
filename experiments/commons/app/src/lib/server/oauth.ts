// Signing in. Two kinds of OAuth session, both from atproto's OAuth client:
//
// - A member session, at the person's own PDS. Everything a person does as
//   themselves goes through it: joining, their profile, chat messages,
//   events and RSVPs, all written to their own repo in the group's spaces.
//
// - A group session, at the group's host, which is the group account's
//   OAuth server. A member signs in there as the group, and the host gives
//   the app no more than that member's roles allow. The app uses it only for
//   what the group itself writes: making spaces and naming channels. Each
//   member who signs in as the group gets a session of their own, so the
//   host can check each one against their own roles (the spec's per-user
//   sessions, section 6).

import { AsyncLocalStorage } from 'node:async_hooks';
import { randomBytes } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import { Client, type DidString } from '@atproto/lex';
import {
	NodeOAuthClient,
	buildAtprotoLoopbackClientMetadata,
	createDidResolver,
	requestLocalLock,
	type NodeSavedSession,
	type NodeSavedState,
	type OAuthClientMetadataInput
} from '@atproto/oauth-client-node';
import { config } from './config.ts';
import { db, store } from './db.ts';
import { NS } from './spaces.ts';

const G = config.groupDid;
const allowHttp = config.testNetwork;
export const didResolver = createDidResolver({
	plcDirectoryUrl: config.plcDirectoryUrl,
	allowHttp
});

/**
 * What a person grants the app at their own PDS: to read the group's info
 * and roster, confirm their membership, keep an inbox for invites, write
 * their profile, messages, events and RSVPs in the group's spaces, and ask
 * the group's host to let them in or out.
 */
export const memberScope = [
	'atproto',
	`space:org.atgrp.meta?authority=${G}&action=read`,
	`space:org.atgrp.members?authority=${G}&collection=org.atgrp.confirmation`,
	'space:org.atgrp.inbox?action=read&manage=create',
	`space:${NS}.directory?authority=${G}`,
	`space:${NS}.chat?authority=${G}&collection=${NS}.message`,
	`space:${NS}.events?authority=${G}`,
	'rpc:org.atgrp.requestJoin?aud=*',
	'rpc:org.atgrp.cancelJoinRequest?aud=*',
	'rpc:org.atgrp.leaveGroup?aud=*'
].join(' ');

/**
 * What the app asks of the group, at its host, for an admin: to run the
 * group as the host's own admin permission set describes it (its info and
 * join policy, roles, memberships, join requests, invites and labels),
 * make the community's spaces and change their policies, and name its
 * chat channels. The host keeps only what the approving member's roles
 * hold (section 6).
 */
const READ_GROUP = ['atproto', 'space:org.atgrp.meta?action=read', 'space:org.atgrp.members?action=read'];
const ADMIN_SETS = ['include:org.atgrp.authManageAdmin'];
const APP_SPACES = [
	`space:${NS}.directory?action=read&manage=create&manage=update`,
	`space:${NS}.events?action=read&manage=create&manage=update`,
	`space:${NS}.chat?action=read&action=create&action=update&manage=create&manage=update&collection=${NS}.channel`
];
/**
 * For staff: the two smaller sets their role holds, by name. Asking for
 * the admin set and letting the host narrow it would give the same, but
 * group-host's console (as of December 2026) fails to draw that narrowed
 * grant when it holds both sets, so the app asks for exactly what staff
 * get.
 */
const STAFF_SETS = ['include:org.atgrp.authManageMembers', 'include:org.atgrp.authModerate'];

export const groupScope = [...READ_GROUP, ...ADMIN_SETS, ...APP_SPACES].join(' ');
export const staffScope = [...READ_GROUP, ...STAFF_SETS].join(' ');
/** Every scope either may ask for, for the client's metadata. */
const anyGroupScope = [...READ_GROUP, ...ADMIN_SETS, ...STAFF_SETS, ...APP_SPACES].join(' ');

/** The app's own address, for OAuth's redirects. */
const origin = config.publicUrl ?? 'http://127.0.0.1:5173';

function clientMetadata(kind: 'member' | 'group', scope: string): OAuthClientMetadataInput {
	const redirect = `${origin}/auth/${kind}/callback` as const;
	// Until it's deployed at https, the app is a loopback client: an app on
	// this machine, with no metadata document of its own to publish.
	if (!config.publicUrl) return buildAtprotoLoopbackClientMetadata({ scope, redirect_uris: [redirect] });
	return {
		client_id: `${origin}/oauth/${kind}-client-metadata.json`,
		client_name: config.community.name,
		client_uri: origin,
		redirect_uris: [redirect],
		scope,
		grant_types: ['authorization_code', 'refresh_token'],
		response_types: ['code'],
		application_type: 'web',
		token_endpoint_auth_method: 'none',
		dpop_bound_access_tokens: true
	};
}

/**
 * The member who approved a group session. The host names them beside the
 * tokens it answers with (`member`, a field of its own, which the OAuth
 * client doesn't keep), so the group client's requests go through this,
 * which notes it for the callback running at the time.
 */
const approving = new AsyncLocalStorage<{ member?: string }>();
const noteApprover: typeof fetch = async (input, init) => {
	const res = await fetch(input, init);
	const url = new URL(input instanceof Request ? input.url : input);
	const note = approving.getStore();
	if (note && url.pathname === '/oauth/token' && res.ok) note.member = (await res.clone().json()).member;
	return res;
};

const common = {
	stateStore: store<NodeSavedState>('oauth-state'),
	requestLock: requestLocalLock,
	plcDirectoryUrl: config.plcDirectoryUrl,
	handleResolver: config.handleResolver,
	allowHttp
};

export const memberOAuth = new NodeOAuthClient({
	...common,
	clientMetadata: clientMetadata('member', memberScope),
	sessionStore: store<NodeSavedSession>('member-session')
});

const groupClients = new Map<string, NodeOAuthClient>();
/** The group OAuth client for one member, keeping their group session apart from others'. */
export function groupOAuth(member: DidString) {
	let client = groupClients.get(member);
	if (!client) {
		client = new NodeOAuthClient({
			...common,
			fetch: noteApprover,
			clientMetadata: clientMetadata('group', anyGroupScope),
			sessionStore: store<NodeSavedSession>(`group-session:${member}`)
		});
		groupClients.set(member, client);
	}
	return client;
}

export const clientMetadataFor = (kind: 'member' | 'group') =>
	kind === 'member' ? memberOAuth.clientMetadata : groupOAuth('did:web:metadata').clientMetadata;

/** Finishes a group sign-in, and says which member approved it at the host. */
export async function finishGroupSignIn(member: DidString, params: URLSearchParams) {
	const note: { member?: string } = {};
	const { session, state } = await approving.run(note, () => groupOAuth(member).callback(params));
	return { session, approvedBy: note.member, state };
}

// Which browser is signed in as whom: a random cookie, kept server side.

const COOKIE = 'sid';
const cookieOptions = { path: '/', httpOnly: true, sameSite: 'lax', secure: !!config.publicUrl } as const;

export function signedIn(cookies: Cookies): DidString | undefined {
	const id = cookies.get(COOKIE);
	if (!id) return undefined;
	const row = db.prepare('SELECT did FROM browser WHERE id = ?').get(id) as { did: string } | undefined;
	return row?.did as DidString | undefined;
}

export function rememberBrowser(cookies: Cookies, did: DidString) {
	const id = randomBytes(24).toString('base64url');
	db.prepare('INSERT INTO browser (id, did, created_at) VALUES (?, ?, ?)').run(id, did, new Date().toISOString());
	cookies.set(COOKIE, id, { ...cookieOptions, maxAge: 60 * 60 * 24 * 30 });
}

export function forgetBrowser(cookies: Cookies) {
	const id = cookies.get(COOKIE);
	if (id) db.prepare('DELETE FROM browser WHERE id = ?').run(id);
	cookies.delete(COOKIE, cookieOptions);
}

/** The signed-in member's client at their own PDS, or nothing if their session is gone. */
export async function memberClient(did: DidString) {
	try {
		return new Client(await memberOAuth.restore(did));
	} catch {
		return undefined;
	}
}

/** The member's group session, if they've signed in as the group and it's still good. */
export async function groupClient(member: DidString) {
	try {
		return new Client(await groupOAuth(member).restore(G));
	} catch {
		return undefined;
	}
}
