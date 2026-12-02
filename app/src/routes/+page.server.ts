import { error, fail } from '@sveltejs/kit';
import { confirm, join } from '#lib/server/community.ts';
import { explain } from '#lib/server/admin.ts';
import type { Actions } from './$types';

export const actions: Actions = {
	join: async ({ locals, request }) => {
		if (!locals.viewer) error(401);
		const message = String((await request.formData()).get('message') ?? '').trim();
		try {
			const status = await join(locals.viewer, message || undefined);
			return { joined: status };
		} catch (e) {
			return fail(400, { error: explain(e) });
		}
	},
	confirm: async ({ locals }) => {
		if (!locals.viewer) error(401);
		try {
			await confirm(locals.viewer);
		} catch (e) {
			return fail(400, { error: explain(e) });
		}
	}
};
