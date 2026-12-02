<script lang="ts">
	import { page } from '$app/state';
	import Unlock from '#lib/components/Unlock.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
	const viewer = $derived(data.group.viewer!);
	const tabs = $derived([
		{ href: '/admin', label: 'Requests', count: data.requests.length },
		{ href: '/admin/people', label: 'People' },
		{ href: '/admin/invite', label: 'Invite' },
		...(viewer.isAdmin
			? [
					{ href: '/admin/settings', label: 'Settings' },
					{ href: '/admin/setup', label: 'Setup' }
				]
			: [])
	]);
	const current = (href: string) => (page.url.pathname === href ? 'page' : undefined);
</script>

<div class="head">
	<h1>Running the community</h1>
	{#if data.unlocked}
		<form method="POST" action="/auth/group/lock" class="inline">
			<button class="quiet small" title="Sign this device out of the admin tools">Lock</button>
		</form>
	{/if}
</div>
<p class="muted">
	You're {viewer.isAdmin ? 'an admin' : 'on the staff'} here.
	{viewer.isAdmin ? 'You can change anything.' : 'You can let people in, invite them, and remove or block members.'}
</p>

<nav class="admin-tabs" aria-label="Admin">
	{#each tabs as t (t.href)}
		<a href={t.href} aria-current={current(t.href)}>
			{t.label}{#if t.count}<span class="count" aria-label="{t.count} waiting">{t.count}</span>{/if}
		</a>
	{/each}
</nav>

{#if data.mismatch}
	<p class="notice error small">
		The host signed in a different account than yours, so that was undone. Make sure you're signed in to the
		host as @{viewer.handle} and try again.
	</p>
{/if}
{#if data.justUnlocked && data.unlocked}
	<p class="notice small">Unlocked. You can make changes now.</p>
{/if}
{#if !data.unlocked}<Unlock />{/if}

{@render children()}

<style>
	.head { display: flex; justify-content: space-between; align-items: center; gap: 1rem; }
	.head h1 { margin: 0; }
	.admin-tabs {
		display: flex;
		gap: 0.25rem;
		overflow-x: auto;
		border-bottom: 1px solid var(--line);
		margin: 1rem 0 0.5rem;
		scrollbar-width: none;
	}
	.admin-tabs a {
		flex: none;
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		min-height: 2.75rem;
		padding: 0 0.85rem;
		color: var(--muted);
		text-decoration: none;
		border-bottom: 2px solid transparent;
		margin-bottom: -1px;
	}
	.admin-tabs a[aria-current='page'] { color: var(--accent); border-color: var(--accent); font-weight: 600; }
	.count {
		min-width: 1.4rem;
		height: 1.4rem;
		padding: 0 0.35rem;
		border-radius: 999px;
		background: var(--warm);
		color: var(--surface);
		font-size: 0.75rem;
		font-weight: 700;
		display: inline-grid;
		place-items: center;
	}
</style>
