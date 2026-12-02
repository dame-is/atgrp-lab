// The admin panel's checks. Who sees which page is decided here, from the
// viewer's roles; what actually happens is decided by the group's host,
// which checks every write against the same roles.

import { error, fail } from '@sveltejs/kit';
import { explain } from './admin.ts';
import { readGroup } from './community.ts';
import { groupClient } from './oauth.ts';

/** The panel is for staff and admins. */
export async function staffOnly(locals: App.Locals, need: 'staff' | 'admin' = 'staff') {
	if (!locals.viewer) error(401, 'Sign in first.');
	const group = await readGroup(locals.viewer);
	const v = group.viewer;
	if (!v?.isMember || !(v.isAdmin || v.canAdmit)) error(403, 'This part is for the people who run the community.');
	if (need === 'admin' && !v.isAdmin) error(403, 'Only admins can change this.');
	return { viewer: locals.viewer, group };
}

/**
 * For an action: the viewer's group session, or a failure saying the
 * admin tools need unlocking first.
 */
export async function asGroup(locals: App.Locals, need: 'staff' | 'admin' = 'staff') {
	const { viewer, group } = await staffOnly(locals, need);
	const client = await groupClient(viewer.did);
	if (!client) return { locked: fail(401, { error: 'Unlock the admin tools first.', locked: true }) } as const;
	return { client, group, viewer } as const;
}

/** A failed action, with words for the person who tried it. */
export const failed = (e: unknown) => {
	console.error('admin action', e);
	return fail(400, { error: explain(e) });
};

export const field = (f: FormData, name: string, max = 2000) => String(f.get(name) ?? '').trim().slice(0, max);
