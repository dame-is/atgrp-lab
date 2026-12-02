import { redirect } from '@sveltejs/kit';
import { forgetViewer } from '#lib/server/community.ts';
import { config } from '#lib/server/config.ts';
import { forgetBrowser, groupOAuth, memberOAuth } from '#lib/server/oauth.ts';
import type { RequestHandler } from './$types';

/** Signs out: gives back the member's session, and their group session if they had one. */
export const POST: RequestHandler = async ({ locals, cookies }) => {
	if (locals.viewer) {
		const { did } = locals.viewer;
		forgetViewer(did);
		await groupOAuth(did).revoke(config.groupDid).catch(() => {});
		await memberOAuth.revoke(did).catch(() => {});
	}
	await forgetBrowser(cookies);
	redirect(303, '/');
};
