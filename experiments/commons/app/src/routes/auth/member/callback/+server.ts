import { redirect } from '@sveltejs/kit';
import { Client } from '@atproto/lex';
import { ensureInbox, forgetViewer } from '#lib/server/community.ts';
import { memberOAuth, rememberBrowser } from '#lib/server/oauth.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, cookies }) => {
	const { session } = await memberOAuth.callback(url.searchParams);
	// A new session replaces the member's last one, so space clients made
	// with the old one are dropped rather than writing with its tokens.
	forgetViewer(session.did);
	await rememberBrowser(cookies, session.did);
	// An inbox, so the community can invite them even before they join.
	await ensureInbox({ did: session.did, client: new Client(session) }).catch((e) =>
		console.error('making an inbox', e)
	);
	redirect(303, '/');
};
