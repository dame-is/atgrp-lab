import { fail } from '@sveltejs/kit';
import {
	createChannel,
	createDirectory,
	createEvents,
	ensureStaffRole,
	saveAbout,
	setJoinPolicy,
	type JoinPolicy
} from '#lib/server/admin.ts';
import { appSpaces } from '#lib/server/community.ts';
import { config } from '#lib/server/config.ts';
import { asGroup, failed, field, staffOnly } from '#lib/server/panel.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { group } = await staffOnly(locals, 'admin');
	const spaces = appSpaces(group);
	const planned = config.community.channels;
	return {
		planned,

		complete:
			spaces.directory &&
			spaces.events &&
			planned.every((c) => spaces.channels.includes(c.id)) &&
			group.roles.some((r) => r.id === 'staff' && r.canAdmit && r.canBlock)
	};
};

export const actions: Actions = {
	start: async ({ locals, request }) => {
		const s = await asGroup(locals, 'admin');
		if ('locked' in s) return s.locked;
		const f = await request.formData();
		const displayName = field(f, 'displayName', 64);
		const policy = field(f, 'joinPolicy') as JoinPolicy;
		const done: string[] = [];
		try {
			if (displayName) {
				await saveAbout(s.client, s.group, { displayName, description: field(f, 'description'), website: s.group.about?.website });
				done.push('Saved the name and description');
			}
			if (['open', 'approval', 'invite'].includes(policy) && policy !== s.group.joinPolicy) {
				await setJoinPolicy(s.client, policy);
				done.push('Set who can join');
			}
			// Staff first: the announcements channel's policy names the role.
			const staff = await ensureStaffRole(s.client, s.group);
			if (staff !== 'up to date') done.push(staff === 'created' ? 'Added the Staff role' : 'Updated the Staff role');
			// Each step is safe to repeat: a space that's there is put back
			// under this app's policy, and a channel's record is written
			// again, so a setup that stopped halfway finishes.
			await createDirectory(s.client);
			done.push('Member directory');
			await createEvents(s.client);
			done.push('Events');
			for (const [i, channel] of config.community.channels.entries()) {
				await createChannel(s.client, channel, i);
				done.push(`#${channel.name}`);
			}
		} catch (e) {
			const r = failed(e);
			return fail(400, { ...r.data, done });
		}
		return { done };
	}
};
