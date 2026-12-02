// The app's own state, in one SQLite file: OAuth state and sessions, and
// which browser is signed in as whom. Nothing about the community lives
// here; that's all in the group's spaces.

import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config.ts';

mkdirSync(config.dataDir, { recursive: true });
export const db = new DatabaseSync(join(config.dataDir, 'app.sqlite'));
db.exec(`
	CREATE TABLE IF NOT EXISTS kv (
		bucket TEXT NOT NULL,
		key TEXT NOT NULL,
		value TEXT NOT NULL,
		PRIMARY KEY (bucket, key)
	);
	CREATE TABLE IF NOT EXISTS browser (
		id TEXT PRIMARY KEY,
		did TEXT NOT NULL,
		created_at TEXT NOT NULL
	);
`);

/** A key-value store in one bucket, in the shape OAuth's stores take. */
export function store<T>(bucket: string) {
	const get = db.prepare('SELECT value FROM kv WHERE bucket = ? AND key = ?');
	const set = db.prepare(
		'INSERT INTO kv (bucket, key, value) VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET value = excluded.value'
	);
	const del = db.prepare('DELETE FROM kv WHERE bucket = ? AND key = ?');
	return {
		async get(key: string): Promise<T | undefined> {
			const row = get.get(bucket, key) as { value: string } | undefined;
			return row ? JSON.parse(row.value) : undefined;
		},
		async set(key: string, value: T) {
			set.run(bucket, key, JSON.stringify(value));
		},
		async del(key: string) {
			del.run(bucket, key);
		}
	};
}
