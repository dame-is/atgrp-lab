<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
	const viewer = $derived(data.group.viewer);
	const member = $derived(viewer?.isMember);
	const here = (path: string) => page.url.pathname === path || page.url.pathname.startsWith(`${path}/`);
</script>

<svelte:head>
	<title>{data.community.name}</title>
</svelte:head>

<div class="shell">
	<header>
		<a class="name" href="/">{data.group.about?.displayName ?? data.community.name}</a>
		<div class="who">
			{#if viewer}
				<span class="muted small">@{viewer.handle}</span>
				<form method="POST" action="/auth/logout" class="inline">
					<button class="quiet small">Sign out</button>
				</form>
			{:else}
				<a class="button" href="/auth/login">Sign in</a>
			{/if}
		</div>
	</header>

	{#if member}
		<nav>
			<a href="/" class:on={page.url.pathname === '/'}>Home</a>
			{#if data.spaces.directory}<a href="/people" class:on={here('/people')}>People</a>{/if}
			{#each data.channels as c (c.id)}
				<a href="/chat/{c.id}" class:on={here(`/chat/${c.id}`)}>#{c.name}</a>
			{/each}
			{#if data.spaces.events}<a href="/events" class:on={here('/events')}>Events</a>{/if}
			{#if viewer?.isAdmin}<a href="/setup" class:on={here('/setup')}>Setup</a>{/if}
		</nav>
	{/if}

	<main>
		{@render children()}
	</main>

	<footer class="muted small">
		A community on <a href="https://www.atmospheregroups.org/">Atmosphere Groups</a>. Everything here
		lives in the group's spaces and in members' own accounts, not in this app.
		{#if data.testNetwork}<br />Running on a local test network.{/if}
	</footer>
</div>

<style>
	.shell { max-width: 46rem; margin: 0 auto; padding: 0 16px 2rem; }
	header { display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: 1rem 0; }
	.name { font-family: Georgia, serif; font-size: 1.25rem; font-weight: 600; color: var(--ink); text-decoration: none; }
	.who { display: flex; gap: 0.5rem; align-items: center; }
	nav { display: flex; gap: 0.25rem; flex-wrap: wrap; border-bottom: 1px solid var(--line); padding-bottom: 0.5rem; margin-bottom: 1rem; }
	nav a { padding: 0.3rem 0.65rem; border-radius: 999px; text-decoration: none; color: var(--muted); }
	nav a.on, nav a:hover { background: var(--soft); color: var(--ink); }
	footer { border-top: 1px solid var(--line); margin-top: 3rem; padding-top: 1rem; }
</style>
