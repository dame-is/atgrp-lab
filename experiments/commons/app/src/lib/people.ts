// A stand-in picture for someone: the first letter of their handle on a
// colour picked from their DID, so the same person gets the same colour
// everywhere in the app. Each pair keeps its letter readable (over 4.5:1).
const PAIRS = [
	['#e4ddf3', '#43306f'],
	['#fbe3d6', '#7a2e0c'],
	['#ddefe3', '#1f5a37'],
	['#dce8f5', '#1f4470'],
	['#fff3d1', '#6e5310'],
	['#f6dde6', '#7a2546']
] as const;

export function avatar(did: string, handle: string) {
	let hash = 0;
	for (const c of did) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
	const [bg, fg] = PAIRS[hash % PAIRS.length];
	const letter = handle.startsWith('did:') ? '?' : (handle.match(/[a-z0-9]/i)?.[0] ?? '?').toUpperCase();
	return { letter, style: `background: ${bg}; color: ${fg}` };
}
