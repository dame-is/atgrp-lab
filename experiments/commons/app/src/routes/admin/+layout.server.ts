import { listJoinRequests, type JoinRequest } from '#lib/server/admin.ts';
import { groupClient } from '#lib/server/oauth.ts';
import { staffOnly } from '#lib/server/panel.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, url, depends }) => {
	depends('app:admin');
	const { viewer } = await staffOnly(locals);
	const client = await groupClient(viewer.did);
	// The waiting list, for its count on the tab and the requests page.
	let requests: JoinRequest[] = [];
	let requestsError: string | null = null;
	if (client)
		try {
			requests = await listJoinRequests(client);
		} catch (e) {
			requestsError = e instanceof Error ? e.message : String(e);
		}
	return {
		unlocked: !!client,
		justUnlocked: url.searchParams.has('unlocked'),
		mismatch: url.searchParams.has('mismatch'),
		requests,
		requestsError
	};
};
