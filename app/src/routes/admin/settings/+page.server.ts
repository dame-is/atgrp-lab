import { saveAbout, setJoinPolicy, type JoinPolicy } from '#lib/server/admin.ts';
import { asGroup, failed, field } from '#lib/server/panel.ts';
import { staffOnly } from '#lib/server/panel.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	await staffOnly(locals, 'admin');
};

export const actions: Actions = {
	about: async ({ locals, request }) => {
		const s = await asGroup(locals, 'admin');
		if ('locked' in s) return s.locked;
		const f = await request.formData();
		const displayName = field(f, 'displayName', 64);
		let website = field(f, 'website', 500);
		if (website && !/^https?:\/\//.test(website)) website = `https://${website}`;
		if (!displayName) return failed(new Error('The community needs a name.'));
		try {
			await saveAbout(s.client, s.group, { displayName, description: field(f, 'description'), website });
			return { saved: 'about' };
		} catch (e) {
			return failed(e);
		}
	},
	joinPolicy: async ({ locals, request }) => {
		const s = await asGroup(locals, 'admin');
		if ('locked' in s) return s.locked;
		const policy = field(await request.formData(), 'joinPolicy') as JoinPolicy;
		if (!['open', 'approval', 'invite'].includes(policy)) return failed(new Error('Pick who can join.'));
		try {
			await setJoinPolicy(s.client, policy);
			return { saved: 'joinPolicy' };
		} catch (e) {
			return failed(e);
		}
	}
};
