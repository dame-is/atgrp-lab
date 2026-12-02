import { error, fail } from '@sveltejs/kit';
import { createChannel, createDirectory, createEvents, explain } from '#lib/server/admin.ts';
import { readGroup } from '#lib/server/community.ts';
import { config } from '#lib/server/config.ts';
import { groupClient, groupOAuth } from '#lib/server/oauth.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	if (!locals.viewer) error(401, 'Sign in first.');
	return {
		signedInAsGroup: !!(await groupClient(locals.viewer.did)),
		mismatch: url.searchParams.has('mismatch'),
		planned: config.community.channels
	};
};

/** Every action needs a member who is an admin, holding a group session. */
async function asAdmin(locals: App.Locals) {
	if (!locals.viewer) error(401);
	const group = await readGroup(locals.viewer);
	if (!group.viewer?.isAdmin) error(403, 'Only admins set up the community.');
	const client = await groupClient(locals.viewer.did);
	if (!client) error(400, 'Sign in as the group first.');
	return { client, group };
}

export const actions: Actions = {
	setup: async ({ locals }) => {
		const { client } = await asAdmin(locals);
		// Each step is safe to repeat: a space that exists is left as it is,
		// and a channel's record is written again, so a setup that stopped
		// halfway finishes.
		const done: string[] = [];
		try {
			done.push(`directory ${await createDirectory(client)}`);
			done.push(`events ${await createEvents(client)}`);
			for (const [i, channel] of config.community.channels.entries())
				done.push(`#${channel.name} ${await createChannel(client, channel, i)}`);
		} catch (e) {
			const error = explain(e);
			const hint = error.startsWith('ScopeMissing')
				? ' This app may have asked for more since you signed in as the group: sign out of the group and in again.'
				: '';
			return fail(400, { error: error + hint, done });
		}
		return { done };
	},
	signOutGroup: async ({ locals }) => {
		if (!locals.viewer) error(401);
		await groupOAuth(locals.viewer.did).revoke(config.groupDid).catch(() => {});
	}
};
