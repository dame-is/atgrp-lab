import { error, json } from '@sveltejs/kit';
import { config } from '#lib/server/config.ts';
import { clientMetadataFor } from '#lib/server/oauth.ts';
import type { RequestHandler } from './$types';

/** The client metadata documents, once the app is deployed at https (PUBLIC_URL). */
export const GET: RequestHandler = ({ params }) => {
	if (!config.publicUrl) error(404);
	if (params.kind === 'member-client-metadata.json') return json(clientMetadataFor('member'));
	if (params.kind === 'group-client-metadata.json') return json(clientMetadataFor('group'));
	error(404);
};
