import { error } from '@sveltejs/kit';
import { readDirectory, readGroup } from '#lib/server/community.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, parent }) => {
	if (!locals.viewer) error(401, 'Sign in first.');
	const { group } = await parent();
	if (!group.viewer?.isMember) error(403, 'Only members see who else is here.');
	const profiles = await readDirectory(locals.viewer, group);
	const withProfile = new Set(profiles.map((p) => p.did));
	return {
		profiles,
		// Members who haven't written a profile yet, so nobody's missing.
		others: group.roster.filter((m) => !withProfile.has(m.did))
	};
};
