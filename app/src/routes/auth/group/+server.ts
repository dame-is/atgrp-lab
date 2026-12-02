import { error, redirect } from '@sveltejs/kit';
import { config } from '#lib/server/config.ts';
import { groupOAuth, groupScope } from '#lib/server/oauth.ts';
import type { RequestHandler } from './$types';

/** Starts signing in as the group, at its host, where the member approves the app. */
export const POST: RequestHandler = async ({ locals }) => {
	if (!locals.viewer) error(401, 'Sign in first.');
	const url = await groupOAuth(locals.viewer.did).authorize(config.groupDid, { scope: groupScope });
	redirect(303, url, { external: true });
};
