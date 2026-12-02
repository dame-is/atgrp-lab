import { error, redirect } from '@sveltejs/kit';
import { finishGroupSignIn } from '#lib/server/oauth.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, locals }) => {
	if (!locals.viewer) error(401, 'Sign in first.');
	const { session, approvedBy, state } = await finishGroupSignIn(locals.viewer.did, url.searchParams);
	const back = state && /^\/admin(\/[a-z-]*)?$/.test(state) ? state : '/admin';
	// The host signs a member in itself. If someone else approved it at the
	// host (another account in the same browser), the session isn't this
	// member's to use, so it's given back.
	if (approvedBy && approvedBy !== locals.viewer.did) {
		await session.signOut();
		redirect(303, `${back}?mismatch=1`);
	}
	redirect(303, `${back}?unlocked=1`);
};
