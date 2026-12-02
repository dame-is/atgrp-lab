<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';
	import { avatar } from '#lib/people.ts';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
	const viewer = $derived(data.group.viewer);
	const member = $derived(viewer?.isMember);
	const name = $derived(data.group.about?.displayName ?? data.community.name);
	const me = $derived(viewer ? avatar(viewer.did, viewer.handle) : undefined);
	const here = (path: string) => page.url.pathname === path || page.url.pathname.startsWith(`${path}/`);
	const current = (path: string) => (here(path) ? 'page' : undefined);
	const inChat = $derived(here('/chat'));
	const firstChannel = $derived(data.channels[0]?.id);
	const runs = $derived(!!viewer && (viewer.isAdmin || viewer.canAdmit));
	const hasTabs = $derived(!!firstChannel || data.spaces.events || data.spaces.directory || runs);

	const ICONS = {
		chat: 'M4 5h16v11H9l-5 4z',
		events: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 3v4M16 3v4',
		people: 'M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.8.7 3 2.6 3.5 5.2',
		setup: 'M4 7h10M18 7h2M4 17h4M12 17h8M14 4v6M8 14v6',
		signOut: 'M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10'
	};
</script>

<svelte:head>
	<title>{name}</title>
</svelte:head>

{#snippet icon(d: string)}
	<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path {d} /></svg>
{/snippet}

{#snippet brand()}
	<a class="brand" href="/">
		<span class="mark" aria-hidden="true">{name.trim().charAt(0)}</span>
		<span class="brand-name">{name}</span>
	</a>
{/snippet}

{#snippet signOut(iconOnly = false)}
	<form method="POST" action="/auth/logout" class="inline">
		{#if iconOnly}
			<button class="quiet out" aria-label="Sign out" title="Sign out">{@render icon(ICONS.signOut)}</button>
		{:else}
			<button class="quiet small">Sign out</button>
		{/if}
	</form>
{/snippet}

{#snippet colophon()}
	A community on <a href="https://www.atmospheregroups.org/">Atmosphere Groups</a>. Everything here
	lives in the group's spaces and in members' own accounts, not in this app.
	{#if data.testNetwork}<br />Running on a local test network.{/if}
{/snippet}

{#if member && viewer && me}
	<!-- Members get the channels layout: channels down the side, the conversation in the middle. -->
	<div class="app">
		<aside class="sidebar">
			{@render brand()}
			<nav aria-label="Community">
				<ul class="links">
					{#if data.spaces.events}<li><a href="/events" aria-current={current('/events')}>{@render icon(ICONS.events)}Events</a></li>{/if}
					{#if data.spaces.directory}<li><a href="/people" aria-current={current('/people')}>{@render icon(ICONS.people)}People</a></li>{/if}
					{#if runs}<li><a href="/admin" aria-current={current('/admin')}>{@render icon(ICONS.setup)}Admin</a></li>{/if}
				</ul>
				{#if data.channels.length}
					<h2 class="label" id="channels-label">Channels</h2>
					<ul class="links" aria-labelledby="channels-label">
						{#each data.channels as c (c.id)}
							<li>
								<a href="/chat/{c.id}" aria-current={current(`/chat/${c.id}`)}><span class="hash" aria-hidden="true">#</span>{c.name}</a>
							</li>
						{/each}
					</ul>
				{/if}
			</nav>
			<div class="me">
				<span class="avatar" style={me.style} aria-hidden="true">{me.letter}</span>
				<span class="me-handle" title="@{viewer.handle}">@{viewer.handle}</span>
				{@render signOut(true)}
			</div>
		</aside>

		<header class="topbar">
			{@render brand()}
			{@render signOut()}
		</header>

		<main class="content">
			{#if inChat}
				{@render children()}
			{:else}
				<div class="page">
					{@render children()}
					<footer class="muted small">{@render colophon()}</footer>
				</div>
			{/if}
		</main>

		{#if hasTabs}
			<nav class="tabs" aria-label="Sections">
				{#if firstChannel}<a href="/chat/{firstChannel}" aria-current={inChat ? 'page' : undefined}>{@render icon(ICONS.chat)}Chat</a>{/if}
				{#if data.spaces.events}<a href="/events" aria-current={current('/events')}>{@render icon(ICONS.events)}Events</a>{/if}
				{#if data.spaces.directory}<a href="/people" aria-current={current('/people')}>{@render icon(ICONS.people)}People</a>{/if}
				{#if runs}<a href="/admin" aria-current={current('/admin')}>{@render icon(ICONS.setup)}Admin</a>{/if}
			</nav>
		{/if}
	</div>
{:else}
	<!-- Signed out, or not a member yet: one plain column. -->
	<div class="plain">
		<header class="plain-head">
			{@render brand()}
			<div class="row">
				{#if viewer}
					<span class="muted small">@{viewer.handle}</span>
					{@render signOut()}
				{:else}
					<a class="button" href="/auth/login">Sign in</a>
				{/if}
			</div>
		</header>
		<main>{@render children()}</main>
		<footer class="muted small">{@render colophon()}</footer>
	</div>
{/if}

<style>
	.brand { display: flex; align-items: center; gap: 0.65rem; min-width: 0; color: var(--ink); text-decoration: none; font-weight: 650; font-size: 1.05rem; }
	.mark { flex: none; width: 2.25rem; height: 2.25rem; border-radius: 10px; display: grid; place-items: center; background: var(--accent); color: var(--accent-ink); font-weight: 700; font-size: 1.1rem; }
	.brand-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	footer { border-top: 1px solid var(--line); margin-top: 3rem; padding-top: 1rem; }

	.plain { max-width: 46rem; margin: 0 auto; padding: 0 16px 2rem; }
	.plain-head { display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: 1rem 0; }

	.app {
		--topbar: 3.5rem;
		--tabs: 3.75rem;
		--chrome: 0px;
		display: grid;
		grid-template-columns: 16.5rem minmax(0, 1fr);
		min-height: 100dvh;
	}
	.sidebar {
		position: sticky;
		top: 0;
		height: 100dvh;
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: 1.25rem;
		padding: 1.25rem 0.875rem;
		background: var(--surface);
		border-right: 1px solid var(--line);
	}
	.sidebar .brand { padding: 0 0.375rem; }
	.links { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; }
	.links a { display: flex; align-items: center; gap: 0.6rem; min-height: 2.75rem; padding: 0 0.625rem; border-radius: 10px; color: var(--ink); text-decoration: none; }
	.links a:hover { background: var(--soft); }
	.links a[aria-current='page'] { background: var(--accent-soft); color: var(--accent); font-weight: 600; }
	.hash { width: 1.25rem; text-align: center; color: var(--muted); }
	.links a[aria-current='page'] .hash { color: inherit; }
	.label { margin: 1.25rem 0.625rem 0.375rem; font-size: 0.75rem; font-weight: 600; letter-spacing: 0.05em; text-transform: uppercase; color: var(--muted); }
	.me { margin-top: auto; display: flex; align-items: center; gap: 0.6rem; padding: 0.6rem; border: 1px solid var(--line); border-radius: var(--radius); }
	.avatar { flex: none; width: 2rem; height: 2rem; border-radius: 50%; display: grid; place-items: center; font-weight: 600; font-size: 0.8rem; }
	.me-handle { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.875rem; font-weight: 600; }
	.out { width: 2.5rem; padding: 0; color: var(--muted); }
	.page { max-width: 48rem; margin: 0 auto; padding: 2rem 2rem 3rem; }
	.topbar, .tabs { display: none; }

	@media (max-width: 860px) {
		.app {
			--chrome: calc(var(--topbar) + var(--tabs) + env(safe-area-inset-bottom));
			display: block;
			padding-bottom: calc(var(--tabs) + env(safe-area-inset-bottom));
		}
		.sidebar { display: none; }
		.topbar {
			position: sticky;
			top: 0;
			z-index: 2;
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: 0.75rem;
			height: var(--topbar);
			padding: 0 1rem;
			background: var(--surface);
			border-bottom: 1px solid var(--line);
		}
		.topbar .mark { width: 2rem; height: 2rem; font-size: 1rem; }
		.tabs {
			position: fixed;
			left: 0;
			right: 0;
			bottom: 0;
			z-index: 2;
			display: grid;
			grid-auto-flow: column;
			grid-auto-columns: minmax(0, 1fr);
			height: calc(var(--tabs) + env(safe-area-inset-bottom));
			padding: 0 0.5rem env(safe-area-inset-bottom);
			background: var(--surface);
			border-top: 1px solid var(--line);
		}
		.tabs a { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; font-size: 0.75rem; color: var(--muted); text-decoration: none; }
		.tabs a[aria-current='page'] { color: var(--accent); font-weight: 600; }
		.page { padding: 1.25rem 1rem 2rem; }
	}
</style>
