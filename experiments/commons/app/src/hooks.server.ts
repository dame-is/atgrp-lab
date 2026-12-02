import type { Handle } from '@sveltejs/kit/hooks';
import { forgetBrowser, memberClient, signedIn } from '#lib/server/oauth.ts';

export const handle: Handle = async ({ event, resolve }) => {
	const did = await signedIn(event.cookies);
	if (did) {
		const client = await memberClient(did);
		// A session the PDS no longer honours signs the browser out.
		if (client) event.locals.viewer = { did, client };
		else await forgetBrowser(event.cookies);
	}
	return resolve(event);
};
