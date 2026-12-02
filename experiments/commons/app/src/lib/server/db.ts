// The app's own state: OAuth state and sessions, which browser is signed in
// as whom, and who's waiting on a join request. Nothing about the
// community lives here; that's all in the group's spaces.
//
// Two places it can keep them:
//
//   - a SQLite file in DATA_DIR, the default: for running on one machine,
//     locally, in Docker, or on a host with a disk;
//   - Redis, when REDIS_URL is set: for serverless hosts like Vercel,
//     whose functions share no disk. Keys start with REDIS_PREFIX
//     (default "commons:"), so experiments can share one database.

import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { env } from 'node:process';
import { requestLocalLock } from '@atproto/oauth-client-node';
import { config } from './config.ts';

export type Store<T> = {
	get(key: string): Promise<T | undefined>;
	set(key: string, value: T): Promise<void>;
	del(key: string): Promise<void>;
};

const REDIS_URL = env.REDIS_URL;
const PREFIX = env.REDIS_PREFIX ?? 'commons:';

// ---------------------------------------------------------------- Redis

type Redis = import('redis').RedisClientType;
let redis: Promise<Redis> | undefined;
function client(): Promise<Redis> {
	redis ??= import('redis').then(async ({ createClient }) => {
		const c = createClient({ url: REDIS_URL }) as Redis;
		c.on('error', (e) => console.error('redis', e));
		await c.connect();
		return c;
	});
	return redis;
}

function redisStore<T>(bucket: string, ttlSeconds?: number): Store<T> {
	const k = (key: string) => `${PREFIX}${bucket}:${key}`;
	return {
		async get(key) {
			const v = await (await client()).get(k(key));
			return v == null ? undefined : (JSON.parse(v) as T);
		},
		async set(key, value) {
			const options = ttlSeconds ? { expiration: { type: 'EX' as const, value: ttlSeconds } } : undefined;
			await (await client()).set(k(key), JSON.stringify(value), options);
		},
		async del(key) {
			await (await client()).del(k(key));
		}
	};
}

/**
 * A lock across every running copy of the app, so two requests don't
 * refresh one OAuth session at once (each refresh token works once).
 */
async function redisLock<T>(name: string, fn: () => T | PromiseLike<T>): Promise<T> {
	const c = await client();
	const key = `${PREFIX}lock:${name}`;
	const token = randomUUID();
	const deadline = Date.now() + 30_000;
	while (!(await c.set(key, token, { condition: 'NX', expiration: { type: 'PX', value: 30_000 } }))) {
		if (Date.now() > deadline) throw new Error(`Timed out waiting for lock ${name}`);
		await new Promise((r) => setTimeout(r, 100));
	}
	try {
		return await fn();
	} finally {
		if ((await c.get(key)) === token) await c.del(key);
	}
}

// ---------------------------------------------------------------- SQLite

type Sqlite = import('node:sqlite').DatabaseSync;
let sqlite: Promise<Sqlite> | undefined;
function database(): Promise<Sqlite> {
	sqlite ??= import('node:sqlite').then(({ DatabaseSync }) => {
		if (env.VERCEL)
			throw new Error(
				'On Vercel the app needs Redis to keep sign-ins: add one from the Marketplace (Upstash) so the project gets REDIS_URL, then redeploy.'
			);
		mkdirSync(config.dataDir, { recursive: true });
		const db = new DatabaseSync(join(config.dataDir, 'app.sqlite'));
		db.exec(`
			CREATE TABLE IF NOT EXISTS kv (
				bucket TEXT NOT NULL,
				key TEXT NOT NULL,
				value TEXT NOT NULL,
				PRIMARY KEY (bucket, key)
			);
		`);
		return db;
	});
	return sqlite;
}

function sqliteStore<T>(bucket: string): Store<T> {
	return {
		async get(key) {
			const db = await database();
			const row = db.prepare('SELECT value FROM kv WHERE bucket = ? AND key = ?').get(bucket, key) as
				| { value: string }
				| undefined;
			return row ? (JSON.parse(row.value) as T) : undefined;
		},
		async set(key, value) {
			const db = await database();
			db.prepare(
				'INSERT INTO kv (bucket, key, value) VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET value = excluded.value'
			).run(bucket, key, JSON.stringify(value));
		},
		async del(key) {
			(await database()).prepare('DELETE FROM kv WHERE bucket = ? AND key = ?').run(bucket, key);
		}
	};
}

// ---------------------------------------------------------------- either

/**
 * A key-value store in one bucket, in the shape OAuth's stores take. With
 * Redis, entries expire after `ttlSeconds` if it's given; SQLite keeps
 * them until they're deleted.
 */
export function store<T>(bucket: string, ttlSeconds?: number): Store<T> {
	return REDIS_URL ? redisStore<T>(bucket, ttlSeconds) : sqliteStore<T>(bucket);
}

/** For the OAuth client: a lock across instances with Redis, in this process otherwise. */
export const requestLock = REDIS_URL ? redisLock : requestLocalLock;

export const storage = REDIS_URL ? 'redis' : 'sqlite';
