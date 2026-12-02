import { error, redirect } from '@sveltejs/kit';
import { config } from '#lib/server/config.ts';
import { groupOAuth } from '#lib/server/oauth.ts';
import type { RequestHandler } from './$types';

/** Locks the admin tools on this device: gives back the member's group session. */
export const POST: RequestHandler = async ({ locals }) => {
	if (!locals.viewer) error(401, 'Sign in first.');
	await groupOAuth(locals.viewer.did)
		.revoke(config.groupDid)
		.catch((e) => console.error('lock', e));
	redirect(303, '/admin');
};
