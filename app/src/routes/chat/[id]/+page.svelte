<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidate } from '$app/navigation';
	import { onMount, tick } from 'svelte';
	import { avatar } from '#lib/people.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let list: HTMLElement | undefined = $state();
	let text = $state('');
	let sending = $state(false);
	const about = $derived(data.group.about);
	const pinned = $derived(data.pinned && data.pinned.channel.id !== data.channel.id ? data.pinned : null);

	// No live updates yet: the page asks again every few seconds. A sync
	// service registered with the host would hear of each message instead.
	onMount(() => {
		const timer = setInterval(() => {
			if (document.visibilityState === 'visible') invalidate('app:chat');
		}, 5000);
		return () => clearInterval(timer);
	});

	let lastCount = 0;
	$effect(() => {
		if (data.messages.length !== lastCount) {
			lastCount = data.messages.length;
			tick().then(() => list?.scrollTo({ top: list.scrollHeight }));
		}
	});

	const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
	const dayOf = (iso: string) => new Date(iso).toDateString();
	const dayLabel = (iso: string) => {
		const d = new Date(iso);
		const today = new Date();
		const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
		if (d.toDateString() === today.toDateString()) return 'Today';
		if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
		return d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
	};
	/** A run of messages from one person, close together, shows their name once. */
	const continues = (i: number) => {
		const [prev, m] = [data.messages[i - 1], data.messages[i]];
		return !!prev && prev.did === m.did && dayOf(prev.createdAt) === dayOf(m.createdAt) && Date.parse(m.createdAt) - Date.parse(prev.createdAt) < 10 * 60 * 1000;
	};
	/** Each role someone holds beyond plain membership, shown by their name. */
	const badges = (did: string) =>
		(data.group.roster.find((m) => m.did === did)?.roles ?? [])
			.filter((r) => r !== 'member')
			.map((r) => data.group.roles.find((x) => x.id === r)?.displayName ?? r);
	const rkeyOf = (uri: string) => uri.split('/').pop()!;
	const dateParts = (iso: string) => {
		const d = new Date(iso);
		return { weekday: d.toLocaleDateString([], { weekday: 'short' }), day: d.getDate() };
	};
	const eventLine = (e: { startsAt: string; location?: string; going: number }) =>
		[
			new Date(e.startsAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
			e.location,
			e.going ? `${e.going} going` : undefined
		]
			.filter(Boolean)
			.join(' · ');
</script>

<svelte:head>
	<title>#{data.channel.name} · {about?.displayName ?? data.community.name}</title>
</svelte:head>

<div class="chat">
	<section class="conversation" aria-labelledby="channel-name">
		{#if data.channels.length > 1}
			<nav class="chips" aria-label="Channels">
				{#each data.channels as c (c.id)}
					<a href="/chat/{c.id}" aria-current={c.id === data.channel.id ? 'page' : undefined}>#{c.name}</a>
				{/each}
			</nav>
		{/if}

		<header class="head" class:with-chips={data.channels.length > 1}>
			<h1 id="channel-name"><span aria-hidden="true">#</span> {data.channel.name}</h1>
			{#if data.channel.description}<p class="muted small">{data.channel.description}</p>{/if}
		</header>

		{#if pinned}
			<a class="pinned" href="/chat/{pinned.channel.id}">
				<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10v4h3l8 5V5L7 10zM18 9a4 4 0 0 1 0 6" /></svg>
				<span class="pinned-text"><strong>#{pinned.channel.name}</strong> · {pinned.text}</span>
			</a>
		{/if}

		<div class="messages" bind:this={list} role="log" aria-label="Messages in #{data.channel.name}">
			{#each data.messages as m, i (m.uri)}
				{@const cont = continues(i)}
				{#if i === 0 || dayOf(data.messages[i - 1].createdAt) !== dayOf(m.createdAt)}
					<div class="day">{dayLabel(m.createdAt)}</div>
				{/if}
				<article class="msg" class:cont>
					{#if cont}
						<span></span>
					{:else}
						{@const pic = avatar(m.did, m.handle)}
						<span class="avatar" style={pic.style} aria-hidden="true">{pic.letter}</span>
					{/if}
					<div class="body">
						{#if !cont}
							<div class="meta">
								<strong>@{m.handle}</strong>
								{#each badges(m.did) as b (b)}<span class="badge">{b}</span>{/each}
								<time datetime={m.createdAt}>{time(m.createdAt)}</time>
							</div>
						{/if}
						<p class="text">{m.text}</p>
					</div>
					{#if m.mine}
						<form method="POST" action="?/delete" use:enhance>
							<input type="hidden" name="rkey" value={rkeyOf(m.uri)} />
							<button class="del quiet" aria-label="Delete this message">
								<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
							</button>
						</form>
					{/if}
				</article>
			{:else}
				<p class="empty muted">No messages yet. Say hello.</p>
			{/each}
		</div>

		{#if data.mayPost}
			<form
				method="POST"
				action="?/post"
				class="composer"
				use:enhance={() => {
					sending = true;
					return async ({ update, result }) => {
						await update({ reset: false });
						if (result.type === 'success') text = '';
						sending = false;
					};
				}}
			>
				<div class="field">
					<label for="message" class="sr-only">Message #{data.channel.name}</label>
					<textarea
						id="message"
						name="text"
						rows="1"
						maxlength="1000"
						placeholder="Message #{data.channel.name}"
						bind:value={text}
						onkeydown={(e) => {
							if (e.key === 'Enter' && !e.shiftKey) {
								e.preventDefault();
								e.currentTarget.form?.requestSubmit();
							}
						}}
					></textarea>
					<button class="send" disabled={sending || !text.trim()} aria-label="Send">
						<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M4 12 20 4l-6 16-3-7z" /></svg>
					</button>
				</div>
				{#if form?.error}<p class="error small">{form.error}</p>{/if}
			</form>
		{:else}
			<p class="readonly muted small">Only some roles post in #{data.channel.name}. Everyone here can read it.</p>
		{/if}
	</section>

	<aside class="rail" aria-label="Around the community">
		{#if data.spaces.events}
			<section>
				<div class="rail-head">
					<h2>Coming up</h2>
					<a href="/events">See all</a>
				</div>
				{#each data.upcoming as e (e.uri)}
					{@const d = dateParts(e.startsAt)}
					<a class="event" href="/events">
						<span class="date" aria-hidden="true"><small>{d.weekday}</small>{d.day}</span>
						<span class="event-text">
							<span class="event-name">{e.name}</span>
							<span class="event-when">
								<span class="sr-only">{new Date(e.startsAt).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })},</span>
								{eventLine(e)}
							</span>
						</span>
					</a>
				{:else}
					<p class="muted small">Nothing planned yet.</p>
				{/each}
				<a class="button quiet add" href="/events?new">Add an event</a>
			</section>
		{/if}

		{#if about?.description || about?.website}
			<section class="card about">
				<h2>About</h2>
				{#if about.description}<p>{about.description}</p>{/if}
				{#if about.website}<p><a href={about.website}>{about.website}</a></p>{/if}
			</section>
		{/if}

		<p class="muted small note">
			<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M7 11h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2zM8 11V8a4 4 0 0 1 8 0v3" /></svg>
			<span>Channels are for members only. Each message lives in its writer's own account.</span>
		</p>
	</aside>
</div>

<style>
	.chat { display: grid; grid-template-columns: minmax(0, 1fr) 19rem; height: calc(100dvh - var(--chrome, 0px)); }
	.conversation { display: flex; flex-direction: column; min-height: 0; background: var(--surface); }

	.chips { display: none; }
	.head { padding: 1rem 1.5rem; border-bottom: 1px solid var(--line); }
	.head h1 { margin: 0; font-size: 1.3rem; }
	.head h1 span { color: var(--muted); }
	.head p { margin: 0.1rem 0 0; }

	.pinned { margin: 1rem 1.5rem 0; display: flex; gap: 0.75rem; align-items: flex-start; padding: 0.75rem 0.9rem; border-radius: var(--radius); background: var(--accent-soft); color: var(--ink); text-decoration: none; font-size: 0.9rem; }
	.pinned svg { flex: none; color: var(--accent); }
	.pinned-text { display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }

	.messages { flex: 1; min-height: 0; overflow-y: auto; padding: 0.5rem 1.5rem 1rem; }
	.day { display: flex; align-items: center; gap: 0.75rem; margin: 1rem 0 0.25rem; font-size: 0.75rem; font-weight: 600; color: var(--muted); }
	.day::before, .day::after { content: ''; flex: 1; height: 1px; background: var(--line); }
	.msg { display: grid; grid-template-columns: 2.375rem minmax(0, 1fr) auto; gap: 0 0.75rem; padding-top: 0.75rem; }
	.msg.cont { padding-top: 0.15rem; }
	.avatar { width: 2.375rem; height: 2.375rem; border-radius: 50%; display: grid; place-items: center; font-weight: 600; font-size: 0.9rem; }
	.meta { display: flex; align-items: baseline; flex-wrap: wrap; gap: 0 0.5rem; }
	.meta strong { font-weight: 600; overflow-wrap: anywhere; }
	.meta time { font-size: 0.75rem; color: var(--muted); }
	.badge { font-size: 0.7rem; font-weight: 600; padding: 0.05rem 0.45rem; border-radius: 999px; background: var(--accent-soft); color: var(--accent); }
	.text { margin: 0.1rem 0 0; white-space: pre-wrap; overflow-wrap: anywhere; }
	.del { opacity: 0; width: 2.25rem; min-height: 2.25rem; padding: 0; border: 0; background: transparent; color: var(--muted); }
	.msg:hover .del, .del:focus-visible { opacity: 1; }
	@media (hover: none) { .del { opacity: 0.7; } }
	.empty { padding: 2rem 0; }

	.composer { padding: 0.75rem 1.5rem 1.25rem; border-top: 1px solid var(--line); }
	.composer .error { margin: 0.4rem 0 0; }
	.field { display: flex; align-items: flex-end; gap: 0.375rem; padding: 0.25rem; border: 1px solid var(--field); border-radius: 14px; background: var(--surface); }
	.field:focus-within { border-color: var(--accent); }
	.field textarea { flex: 1; min-height: 2.75rem; max-height: 10rem; padding: 0.6rem 0.5rem; border: 0; background: transparent; resize: none; field-sizing: content; outline: none; }
	.send { flex: none; width: 2.75rem; min-height: 2.75rem; padding: 0; }
	.readonly { margin: 0; padding: 1rem 1.5rem 1.25rem; border-top: 1px solid var(--line); }

	.rail { display: flex; flex-direction: column; gap: 1.25rem; min-height: 0; overflow-y: auto; padding: 1.25rem; border-left: 1px solid var(--line); }
	.rail h2 { margin: 0; font-size: 1rem; }
	.rail-head { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 0.6rem; }
	.rail-head a { font-size: 0.85rem; font-weight: 600; }
	.event { display: flex; gap: 0.75rem; align-items: center; padding: 0.6rem; margin-bottom: 0.5rem; border: 1px solid var(--line); border-radius: var(--radius); background: var(--surface); color: var(--ink); text-decoration: none; }
	.event:hover { border-color: var(--field); }
	.date { flex: none; width: 2.75rem; padding: 0.3rem 0; border-radius: 10px; background: var(--warm-soft); color: var(--warm); text-align: center; font-size: 1.15rem; font-weight: 700; line-height: 1.1; }
	.date small { display: block; font-size: 0.65rem; text-transform: uppercase; }
	.event-text { display: flex; flex-direction: column; min-width: 0; }
	.event-name { font-weight: 600; font-size: 0.9rem; }
	.event-when { font-size: 0.8rem; color: var(--muted); }
	.add { width: 100%; }
	.about { margin: 0; }
	.about p { margin: 0.4rem 0 0; font-size: 0.9rem; overflow-wrap: anywhere; }
	.note { display: flex; gap: 0.5rem; margin: 0; }
	.note svg { flex: none; margin-top: 2px; }

	@media (max-width: 1100px) {
		.chat { grid-template-columns: minmax(0, 1fr); }
		.rail { display: none; }
	}
	@media (max-width: 860px) {
		.chips { display: flex; gap: 0.5rem; padding: 0.625rem 1rem; overflow-x: auto; border-bottom: 1px solid var(--line); scrollbar-width: none; }
		.chips a { flex: none; display: flex; align-items: center; min-height: 2.5rem; padding: 0 0.9rem; border-radius: 999px; background: var(--soft); color: var(--ink); text-decoration: none; font-size: 0.9rem; font-weight: 600; }
		.chips a[aria-current='page'] { background: var(--accent); color: var(--accent-ink); }
		/* The chips already say which channel this is. */
		.head.with-chips { position: absolute; width: 1px; height: 1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
		.head { padding: 0.625rem 1rem; }
		.pinned { margin: 0.625rem 1rem 0; }
		.messages { padding: 0.25rem 1rem 0.75rem; }
		.composer { padding: 0.5rem 0.75rem; }
		.readonly { padding: 0.75rem 1rem; }
	}
</style>
