/** Who can join, in plain words, for the settings and setup pages. */
export const JOIN_POLICIES = [
	{ id: 'open', label: 'Anyone', blurb: 'Anyone who signs in can join straight away.' },
	{ id: 'approval', label: 'Anyone can ask', blurb: 'People ask to join, and staff let them in. Good for most cafés.' },
	{ id: 'invite', label: 'Invite only', blurb: 'Only people staff invite by their handle can join.' }
] as const;
