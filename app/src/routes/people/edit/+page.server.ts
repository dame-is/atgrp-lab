import { error, fail, redirect } from '@sveltejs/kit';
import { explain } from '#lib/server/admin.ts';
import { readOwnProfile, saveProfile } from '#lib/server/community.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, parent }) => {
	if (!locals.viewer) error(401, 'Sign in first.');
	const { group } = await parent();
	if (!group.viewer?.isMember) error(403, 'Join first.');
	return { profile: (await readOwnProfile(locals.viewer)) ?? null };
};

const clip = (s: FormDataEntryValue | null, n: number) => String(s ?? '').trim().slice(0, n);

export const actions: Actions = {
	default: async ({ locals, request }) => {
		if (!locals.viewer) error(401);
		const f = await request.formData();
		const interests = clip(f.get('interests'), 400)
			.split(',')
			.map((s) => s.trim())
			.filter(Boolean)
			.slice(0, 10);
		const links = [0, 1, 2]
			.map((i) => ({ uri: clip(f.get(`link${i}`), 500), label: clip(f.get(`label${i}`), 32) }))
			.filter((l) => l.uri)
			.map((l) => ({ uri: /^https?:\/\//.test(l.uri) ? l.uri : `https://${l.uri}`, ...(l.label ? { label: l.label } : {}) }));
		const profile = {
			displayName: clip(f.get('displayName'), 64) || undefined,
			pronouns: clip(f.get('pronouns'), 20) || undefined,
			bio: clip(f.get('bio'), 1000) || undefined,
			interests: interests.length ? interests : undefined,
			links: links.length ? (links as { uri: `${string}:${string}`; label?: string }[]) : undefined
		};
		try {
			await saveProfile(locals.viewer, profile);
		} catch (e) {
			return fail(400, { error: explain(e) });
		}
		redirect(303, '/people');
	}
};
