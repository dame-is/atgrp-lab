import { fail, redirect } from '@sveltejs/kit';
import { memberOAuth, memberScope } from '#lib/server/oauth.ts';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ request }) => {
		const handle = String((await request.formData()).get('handle') ?? '')
			.trim()
			.replace(/^@/, '');
		if (!handle) return fail(400, { handle, error: 'Enter your handle.' });
		let url: URL;
		try {
			url = await memberOAuth.authorize(handle, { scope: memberScope });
		} catch (e) {
			return fail(400, { handle, error: `Couldn't find an account for ${handle}. ${(e as Error).message}` });
		}
		redirect(303, url, { external: true });
	}
};
