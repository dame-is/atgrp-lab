import { approve, decline } from '#lib/server/admin.ts';
import { asGroup, failed, field } from '#lib/server/panel.ts';
import type { Actions } from './$types';

export const actions: Actions = {
	approve: async ({ locals, request }) => {
		const s = await asGroup(locals);
		if ('locked' in s) return s.locked;
		const f = await request.formData();
		const blocked = new Set(s.group.blocked.map((b) => b.did));
		const dids = f.getAll('did').map(String).filter((d) => !blocked.has(d));
		try {
			for (const did of dids) await approve(s.client, s.group, did);
		} catch (e) {
			return failed(e);
		}
		return { approved: dids.length, handle: field(f, 'handle') };
	},
	decline: async ({ locals, request }) => {
		const s = await asGroup(locals);
		if ('locked' in s) return s.locked;
		const f = await request.formData();
		try {
			await decline(s.client, field(f, 'did'));
		} catch (e) {
			return failed(e);
		}
		return { declined: field(f, 'handle') };
	}
};
