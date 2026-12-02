import { error, fail, redirect } from '@sveltejs/kit';
import { explain } from '#lib/server/admin.ts';
import { cancelJoin, confirm, join, readInvites } from '#lib/server/community.ts';
import { store } from '#lib/server/db.ts';
import type { Actions, PageServerLoad } from './$types';

/**
 * When someone asked to join and is waiting. The host keeps join requests
 * privately and only shows them to the group, so the app remembers that it
 * sent one. If staff decline it, this still says it's waiting; the spec has
 * no way for the app to learn of that.
 */
const pending = store<{ at: string }>('join-pending');

// Chat comes first: a member who's joined and confirmed goes straight to
// the first channel. Everyone else gets this page, to join or confirm.
export const load: PageServerLoad = async ({ parent, locals }) => {
	const { group, channels, spaces } = await parent();
	const v = group.viewer;
	if (v?.isMember && v.confirmed) {
		if (channels.length) redirect(303, `/chat/${channels[0].id}`);
		if (v.isAdmin && !spaces.directory && !spaces.events) redirect(303, '/admin/setup');
	}
	if (!locals.viewer || !v || v.isMember) {
		if (locals.viewer) await pending.del(locals.viewer.did);
		return { invites: [], pendingSince: null };
	}
	const invites = await readInvites(locals.viewer).catch((e) => {
		console.error('reading invites', e);
		return [];
	});
	return { invites, pendingSince: (await pending.get(locals.viewer.did))?.at ?? null };
};

export const actions: Actions = {
	join: async ({ locals, request }) => {
		if (!locals.viewer) error(401);
		const f = await request.formData();
		const message = String(f.get('message') ?? '').trim().slice(0, 2000);
		const invite = String(f.get('invite') ?? '') || undefined;
		let status: string;
		try {
			status = await join(locals.viewer, { message: message || undefined, invite });
		} catch (e) {
			if (e instanceof Error && 'error' in e && e.error === 'JoinClosed')
				return fail(400, { error: 'This community is invite-only. Ask someone who runs it to invite you.' });
			if (e instanceof Error && 'error' in e && e.error === 'InvalidInvite')
				return fail(400, { error: 'That invite has expired or was taken back. Ask for a new one.' });
			return fail(400, { error: explain(e) });
		}
		if (status === 'admitted') redirect(303, '/welcome');
		await pending.set(locals.viewer.did, { at: new Date().toISOString() });
		return { joined: status };
	},
	cancel: async ({ locals }) => {
		if (!locals.viewer) error(401);
		try {
			await cancelJoin(locals.viewer);
		} catch (e) {
			return fail(400, { error: explain(e) });
		}
		await pending.del(locals.viewer.did);
		return { cancelled: true };
	},
	confirm: async ({ locals }) => {
		if (!locals.viewer) error(401);
		try {
			await confirm(locals.viewer);
		} catch (e) {
			return fail(400, { error: explain(e) });
		}
		redirect(303, '/welcome');
	}
};
