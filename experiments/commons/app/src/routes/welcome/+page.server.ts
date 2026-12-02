import { error, fail, redirect } from '@sveltejs/kit';
import { explain } from '#lib/server/admin.ts';
import { mayPost, postMessage, readOwnProfile, saveProfile } from '#lib/server/community.ts';
import type { Actions, PageServerLoad } from './$types';

// A new member's first few minutes: who they are, a hello, and where
// things are. Each step can be skipped.

export const load: PageServerLoad = async ({ locals, parent, url }) => {
	if (!locals.viewer) redirect(303, '/');
	const { group, channels, spaces } = await parent();
	if (!group.viewer?.isMember) redirect(303, '/');
	if (group.viewer.isAdmin && !spaces.directory && !spaces.events && channels.length === 0) redirect(303, '/admin/setup');
	// The channel for saying hello: one called intros or introductions, or
	// else the first one they may post in.
	const postable = channels.filter((c) => mayPost(group, c));
	const hello = postable.find((c) => /intro/i.test(c.id) || /intro/i.test(c.name)) ?? postable[0] ?? null;
	const steps = [spaces.directory && 'profile', hello && 'hello', 'done'].filter(Boolean) as string[];
	const step = steps.includes(url.searchParams.get('step') ?? '') ? url.searchParams.get('step')! : steps[0];
	return {
		steps,
		step,
		hello: hello && { id: hello.id, name: hello.name },
		first: channels[0] ? { id: channels[0].id, name: channels[0].name } : null,
		profile: spaces.directory ? ((await readOwnProfile(locals.viewer)) ?? null) : null
	};
};

const clip = (s: FormDataEntryValue | null, n: number) => String(s ?? '').trim().slice(0, n);
const next = (steps: string[], step: string) => `/welcome?step=${steps[steps.indexOf(step) + 1] ?? 'done'}`;

export const actions: Actions = {
	profile: async ({ locals, request }) => {
		if (!locals.viewer) error(401);
		const f = await request.formData();
		const interests = clip(f.get('interests'), 400).split(',').map((s) => s.trim()).filter(Boolean).slice(0, 10);
		const before = await readOwnProfile(locals.viewer).catch(() => undefined);
		try {
			await saveProfile(locals.viewer, {
				links: before?.links,
				displayName: clip(f.get('displayName'), 64) || undefined,
				pronouns: clip(f.get('pronouns'), 20) || undefined,
				bio: clip(f.get('bio'), 1000) || undefined,
				interests: interests.length ? interests : undefined
			});
		} catch (e) {
			return fail(400, { error: explain(e) });
		}
		redirect(303, next(String(f.get('steps')).split(','), 'profile'));
	},
	hello: async ({ locals, request }) => {
		if (!locals.viewer) error(401);
		const f = await request.formData();
		const text = clip(f.get('text'), 3000);
		if (text)
			try {
				await postMessage(locals.viewer, clip(f.get('channel'), 64), text);
			} catch (e) {
				return fail(400, { error: explain(e) });
			}
		redirect(303, next(String(f.get('steps')).split(','), 'hello'));
	}
};
