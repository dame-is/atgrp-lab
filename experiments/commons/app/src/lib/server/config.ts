// Where the app finds its group and the network around it.
//
// On a local test network (dev/network.mjs) it reads dev/network.json.
// Anywhere else it reads the environment:
//
//   GROUP_DID         the community's group account
//   PLC_URL           the PLC directory (default https://plc.directory)
//   HANDLE_RESOLVER   a service that resolves handles (default the
//                     Bluesky AppView's, https://public.api.bsky.app)
//   PUBLIC_URL        where the app is served, https, once it's deployed;
//                     unset, it signs people in as a loopback client
//   DATA_DIR          where it keeps its SQLite file (default ./data)

import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { env } from 'node:process';
import { building } from '$app/env';
import type { DidString } from '@atproto/lex';
import { community } from '../../../../community.config.ts';

type Network = { pds: string; plc: string; host: string; console: string; group: DidString };

// The app runs from app/, so the test network's file is one folder up.
const networkFile = resolve(env.NETWORK_FILE ?? '../dev/network.json');
const network: Network | undefined =
	!env.GROUP_DID && existsSync(networkFile)
		? JSON.parse(readFileSync(networkFile, 'utf8'))
		: undefined;

// While SvelteKit builds the app, it loads the server's modules without
// running them, and a build doesn't need to know the group.
const groupDid = (env.GROUP_DID ?? network?.group ?? (building ? 'did:web:building.invalid' : undefined)) as
	| DidString
	| undefined;
if (!groupDid) throw new Error('No group. Start dev/network.mjs, or set GROUP_DID (see the README).');

export const config = {
	community,
	groupDid,
	plcDirectoryUrl: env.PLC_URL ?? network?.plc ?? 'https://plc.directory',
	handleResolver: env.HANDLE_RESOLVER ?? network?.pds ?? 'https://public.api.bsky.app',
	publicUrl: env.PUBLIC_URL,
	dataDir: resolve(env.DATA_DIR ?? 'data'),
	/** On a test network, whose servers are on http. */
	testNetwork: Boolean(network) || (env.PLC_URL ?? '').startsWith('http:')
};
