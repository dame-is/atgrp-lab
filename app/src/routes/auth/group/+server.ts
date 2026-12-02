import { error, redirect } from '@sveltejs/kit';
import { config } from '#lib/server/config.ts';
import { readGroup } from '#lib/server/community.ts';
import { groupOAuth, groupScope, staffScope } from '#lib/server/oauth.ts';
import type { RequestHandler } from './$types';

/** Starts signing in as the group, at its host, where the member approves the app. */
export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.viewer) error(401, 'Sign in first.');
	// Where to come back to: a path in the admin panel, nowhere else.
	const asked = String((await request.formData()).get('returnTo') ?? '');
	const returnTo = /^\/admin(\/[a-z-]*)?$/.test(asked) ? asked : '/admin';
	const group = await readGroup(locals.viewer);
	const scope = group.viewer?.isAdmin ? groupScope : staffScope;
	const url = await groupOAuth(locals.viewer.did).authorize(config.groupDid, { scope, state: returnTo });
	redirect(303, url, { external: true });
};
