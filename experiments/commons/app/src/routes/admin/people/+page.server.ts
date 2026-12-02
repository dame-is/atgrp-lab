import { AdminError, block, remove, setRoles, unblock } from '#lib/server/admin.ts';
import { asGroup, failed, field } from '#lib/server/panel.ts';
import { levelOf, mayChange, rolesAt, type Level } from '#lib/roles.ts';
import type { Actions } from './$types';

/** The person an action is about, and checks that the viewer may change them. */
function target(s: { group: import('#lib/server/community.ts').Group }, did: string) {
	const person = s.group.roster.find((m) => m.did === did);
	if (!person) throw new AdminError("That person isn't a member any more.");
	return person;
}
const admins = (s: { group: import('#lib/server/community.ts').Group }) =>
	s.group.roster.filter((m) => levelOf(m.roles) === 'admin');

export const actions: Actions = {
	level: async ({ locals, request }) => {
		const s = await asGroup(locals);
		if ('locked' in s) return s.locked;
		const f = await request.formData();
		const did = field(f, 'did');
		const level = field(f, 'level') as Level;
		try {
			const person = target(s, did);
			if (!['member', 'staff', 'admin'].includes(level)) throw new AdminError('Pick a role.');
			const roles = rolesAt(level, person.roles);
			if (!mayChange(s.group.viewer!.assignable, person.roles, roles))
				throw new AdminError("Your role can't make that change.");
			if (levelOf(person.roles) === 'admin' && level !== 'admin' && admins(s).length === 1)
				throw new AdminError('The community needs at least one admin. Make someone else an admin first.');
			await setRoles(s.client, s.group, did, roles);
			return { changed: person.handle, level };
		} catch (e) {
			return failed(e);
		}
	},
	remove: async ({ locals, request }) => {
		const s = await asGroup(locals);
		if ('locked' in s) return s.locked;
		const f = await request.formData();
		const did = field(f, 'did');
		const andBlock = f.has('block');
		try {
			const person = target(s, did);
			if (did === s.viewer.did) throw new AdminError("You can't remove yourself here.");
			if (!mayChange(s.group.viewer!.assignable, person.roles, []))
				throw new AdminError(`Only admins can remove ${levelOf(person.roles)} members.`);
			if (andBlock && !s.group.viewer!.canBlock) throw new AdminError("Your role can't block people.");
			if (andBlock) await block(s.client, s.group, did);
			else await remove(s.client, did);
			return { removed: person.handle, blocked: andBlock };
		} catch (e) {
			return failed(e);
		}
	},
	unblock: async ({ locals, request }) => {
		const s = await asGroup(locals);
		if ('locked' in s) return s.locked;
		const f = await request.formData();
		try {
			await unblock(s.client, field(f, 'rkey'));
			return { unblocked: field(f, 'handle') };
		} catch (e) {
			return failed(e);
		}
	}
};
