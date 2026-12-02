import { appSpaces, readChannels, readGroup } from '#lib/server/community.ts';
import { config } from '#lib/server/config.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, depends }) => {
	depends('app:group');
	const group = await readGroup(locals.viewer);
	const spaces = appSpaces(group);
	const channels =
		locals.viewer && group.viewer?.isMember ? await readChannels(locals.viewer, group) : [];
	return {
		community: { name: config.community.name },
		testNetwork: config.testNetwork,
		group,
		spaces,
		channels
	};
};
