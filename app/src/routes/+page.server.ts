import { error, fail, redirect } from '@sveltejs/kit';
import { confirm, join } from '#lib/server/community.ts';
import { explain } from '#lib/server/admin.ts';
import type { Actions, PageServerLoad } from './$types';

// Chat comes first: a member who's joined and confirmed goes straight to
// the first channel. Everyone else gets this page, to join or confirm.
export const load: PageServerLoad = async ({ parent }) => {
	const { group, channels } = await parent();
	if (group.viewer?.isMember && group.viewer.confirmed && channels.length) redirect(303, `/chat/${channels[0].id}`);
};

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
