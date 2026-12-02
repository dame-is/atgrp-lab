// Roles, as the admin panel shows them: three levels in plain words, over
// the group's role records. Someone's level is the highest role they hold
// of admin, staff and member. Changing their level keeps any other roles
// they have, which another app may have given them.

export type Level = 'member' | 'staff' | 'admin';

export const LEVELS: { id: Level; label: string; blurb: string }[] = [
	{ id: 'member', label: 'Member', blurb: 'Chats, posts events and shows up in the directory.' },
	{ id: 'staff', label: 'Staff', blurb: 'Also lets people in, sends invites, removes or blocks members and posts announcements.' },
	{ id: 'admin', label: 'Admin', blurb: 'Can do everything, including settings and who is staff or admin.' }
];

export const levelOf = (roles: string[]): Level =>
	roles.includes('admin') ? 'admin' : roles.includes('staff') ? 'staff' : 'member';

/** The roles someone holds at `level`, keeping the ones this panel doesn't manage. */
export function rolesAt(level: Level, current: string[]) {
	const others = current.filter((r) => r !== 'admin' && r !== 'staff' && r !== 'member');
	const own = level === 'admin' ? ['admin', 'member'] : level === 'staff' ? ['staff', 'member'] : ['member'];
	return [...own, ...others];
}

/** Whether someone who may assign `assignable` can move a person from `from` to `to`. */
export function mayChange(assignable: string[], from: string[], to: string[]) {
	const changed = [...from.filter((r) => !to.includes(r)), ...to.filter((r) => !from.includes(r))];
	return changed.every((r) => assignable.includes(r));
}

/** "3 days ago", for when someone asked or joined. */
export function ago(iso: string, now = Date.now()) {
	const s = Math.max(0, (now - Date.parse(iso)) / 1000);
	if (s < 90) return 'just now';
	const m = s / 60;
	if (m < 60) return `${Math.round(m)} minutes ago`;
	const h = m / 60;
	if (h < 24) return `${Math.round(h)} hour${Math.round(h) === 1 ? '' : 's'} ago`;
	const d = h / 24;
	if (d < 14) return `${Math.round(d)} day${Math.round(d) === 1 ? '' : 's'} ago`;
	return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}
