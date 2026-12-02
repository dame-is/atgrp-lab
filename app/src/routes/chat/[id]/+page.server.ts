import { error, fail } from '@sveltejs/kit';
import { explain } from '#lib/server/admin.ts';
import { deleteMessage, mayPost, postMessage, readChannelInfo, readMessages } from '#lib/server/community.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params, parent, depends }) => {
	depends('app:chat');
	if (!locals.viewer) error(401, 'Sign in first.');
	const { group, spaces } = await parent();
	if (!group.viewer?.isMember) error(403, 'Only members read the chat.');
	if (!spaces.channels.includes(params.id)) error(404, 'No such channel.');
	const [channel, messages] = await Promise.all([
		readChannelInfo(locals.viewer, params.id),
		readMessages(locals.viewer, params.id, group)
	]);
	return { channel, messages, mayPost: mayPost(group, channel) };
};

export const actions: Actions = {
	post: async ({ locals, params, request }) => {
		if (!locals.viewer) error(401);
		const text = String((await request.formData()).get('text') ?? '').trim();
		if (!text) return fail(400, { error: 'Write something first.' });
		try {
			await postMessage(locals.viewer, params.id, text.slice(0, 1000));
		} catch (e) {
			return fail(400, { error: explain(e), text });
		}
	},
	delete: async ({ locals, params, request }) => {
		if (!locals.viewer) error(401);
		const rkey = String((await request.formData()).get('rkey') ?? '');
		try {
			await deleteMessage(locals.viewer, params.id, rkey);
		} catch (e) {
			return fail(400, { error: explain(e) });
		}
	}
};
