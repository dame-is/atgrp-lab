import { readEvents, readMessages } from '#lib/server/community.ts';
import type { LayoutServerLoad } from './$types';

const PIN_FOR = 14 * 24 * 60 * 60 * 1000;

// What sits beside the conversation: the next few events, and the latest
// word from a channel where only admins post, pinned above the others for
// two weeks. It loads once per visit to the chat, not on every poll of the
// conversation, and a failure here leaves the chat itself working.
export const load: LayoutServerLoad = async ({ locals, parent }) => {
	const { group, spaces, channels } = await parent();
	const viewer = locals.viewer;
	if (!viewer || !group.viewer?.isMember) return { upcoming: [], pinned: null };

	const now = new Date();
	const announcements = channels.find((c) => c.writers.length > 0 && !c.writers.includes('member'));

	const upcoming = spaces.events
		? readEvents(viewer, group)
				.then((events) =>
					events
						.filter((e) => e.startsAt && (e.endsAt ?? e.startsAt) >= now.toISOString())
						.slice(0, 3)
						.map((e) => ({ uri: e.uri, name: e.name, startsAt: e.startsAt!, location: e.location, going: e.going.length }))
				)
				.catch((e) => {
					console.error('upcoming events', e);
					return [];
				})
		: Promise.resolve([]);

	const pinned = announcements
		? readMessages(viewer, announcements.id, group)
				.then((messages) => {
					const last = messages.at(-1);
					if (!last || now.getTime() - Date.parse(last.createdAt) > PIN_FOR) return null;
					return { channel: { id: announcements.id, name: announcements.name }, handle: last.handle, text: last.text, createdAt: last.createdAt };
				})
				.catch((e) => {
					console.error('pinned announcement', e);
					return null;
				})
		: Promise.resolve(null);

	return { upcoming: await upcoming, pinned: await pinned };
};
