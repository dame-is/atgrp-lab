import { error, fail } from '@sveltejs/kit';
import { explain } from '#lib/server/admin.ts';
import { createEvent, deleteEvent, readEvents, rsvp } from '#lib/server/community.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, parent }) => {
	if (!locals.viewer) error(401, 'Sign in first.');
	const { group } = await parent();
	if (!group.viewer?.isMember) error(403, 'Only members see events.');
	return { events: await readEvents(locals.viewer, group) };
};

const field = (f: FormData, k: string, n: number) => String(f.get(k) ?? '').trim().slice(0, n);
const iso = (s: string) => (s && !Number.isNaN(Date.parse(s)) ? new Date(s).toISOString() : undefined);

export const actions: Actions = {
	create: async ({ locals, request }) => {
		if (!locals.viewer) error(401);
		const f = await request.formData();
		const name = field(f, 'name', 200);
		if (!name) return fail(400, { error: 'Give the event a name.' });
		try {
			await createEvent(locals.viewer, {
				name,
				description: field(f, 'description', 3000) || undefined,
				startsAt: iso(field(f, 'startsAt', 64)),
				endsAt: iso(field(f, 'endsAt', 64)),
				location: field(f, 'location', 200) || undefined
			});
		} catch (e) {
			return fail(400, { error: explain(e) });
		}
		return { created: true };
	},
	rsvp: async ({ locals, request }) => {
		if (!locals.viewer) error(401);
		const f = await request.formData();
		const status = field(f, 'status', 20);
		if (!['going', 'interested', 'notgoing'].includes(status)) return fail(400, { error: 'Bad RSVP.' });
		try {
			await rsvp(
				locals.viewer,
				{ uri: field(f, 'uri', 1000), cid: field(f, 'cid', 200) },
				status as 'going' | 'interested' | 'notgoing',
				field(f, 'previous', 64) || undefined
			);
		} catch (e) {
			return fail(400, { error: explain(e) });
		}
	},
	delete: async ({ locals, request }) => {
		if (!locals.viewer) error(401);
		try {
			await deleteEvent(locals.viewer, field(await request.formData(), 'rkey', 64));
		} catch (e) {
			return fail(400, { error: explain(e) });
		}
	}
};
