import type { Viewer } from '#lib/server/community.ts';

declare global {
	namespace App {
		interface Locals {
			/** The signed-in member, with their client at their own PDS. */
			viewer?: Viewer;
		}
	}
}

export {};
