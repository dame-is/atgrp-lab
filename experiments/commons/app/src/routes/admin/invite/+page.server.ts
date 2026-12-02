import { config } from '#lib/server/config.ts';
import { invite } from '#lib/server/admin.ts';
import { asGroup, failed, field } from '#lib/server/panel.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => ({ link: config.publicUrl ?? url.origin });

export const actions: Actions = {
	default: async ({ locals, request }) => {
		const s = await asGroup(locals);
		if ('locked' in s) return s.locked;
		const f = await request.formData();
		const handle = field(f, 'handle', 253);
		if (!handle) return failed(new Error('Type the handle of the person to invite.'));
		try {
			const sent = await invite(s.client, handle, field(f, 'message'));
			if (s.group.roster.some((m) => m.did === sent.did)) return { invited: sent.handle, already: true };
			return { invited: sent.handle };
		} catch (e) {
			return failed(e);
		}
	}
};
