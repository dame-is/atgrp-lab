<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let busy = $state(false);
	const spaces = $derived(data.spaces);
	const missing = $derived(
		!spaces.directory || !spaces.events || data.planned.some((c) => !spaces.channels.includes(c.id))
	);
</script>

<h1>Setup</h1>

{#if !data.group.viewer?.isAdmin}
	<p>Only admins set up the community.</p>
{:else}
	<p class="muted">
		The community's directory, chat channels and events each live in a space of their own under the
		group. Making them is something the group does, so you sign in as the group first. The group's host
		lets this app do only what your roles allow.
	</p>

	<div class="card">
		<h2>1. Sign in as the group</h2>
		{#if data.mismatch}
			<p class="error small">The host signed in a different account than yours, so that session was given back.</p>
		{/if}
		{#if data.signedInAsGroup}
			<p>Signed in as the group.</p>
			<form method="POST" action="?/signOutGroup" use:enhance>
				<button class="quiet">Sign out of the group</button>
			</form>
		{:else}
			<p class="muted small">You'll go to the group's host, sign in with your own account, and approve this app.</p>
			<form method="POST" action="/auth/group">
				<button>Sign in as the group</button>
			</form>
		{/if}
	</div>

	<div class="card">
		<h2>2. Make the spaces</h2>
		<ul>
			<li>Member directory {spaces.directory ? '✓' : ''}</li>
			<li>Events {spaces.events ? '✓' : ''}</li>
			{#each data.planned as c (c.id)}
				<li>#{c.name}{c.adminsOnly ? ' (admins post, everyone reads)' : ''} {spaces.channels.includes(c.id) ? '✓' : ''}</li>
			{/each}
		</ul>
		<form
			method="POST"
			action="?/setup"
			use:enhance={() => {
				busy = true;
				return async ({ update }) => {
					await update();
					busy = false;
				};
			}}
		>
			<button class:quiet={!missing} disabled={!data.signedInAsGroup || busy}>
				{busy ? 'Working…' : missing ? 'Make the missing spaces' : 'Run setup again'}
			</button>
		</form>
		{#if !missing}<p class="muted small">Everything's set up. Running it again puts each space back under the policy this app gives it, and rewrites the channels' names and descriptions from the config.</p>{/if}
		{#if form?.error}<p class="error small">{form.error}</p>{/if}
		{#if form?.done?.length}<p class="muted small">{form.done.join(', ')}</p>{/if}
	</div>

	<h2>Members</h2>
	<div class="card">
		{#each data.group.roster as m (m.did)}
			<div>
				@{m.handle}
				{#each m.roles as r (r)}<span class="tag">{data.group.roles.find((x) => x.id === r)?.displayName ?? r}</span>{/each}
				{#if !m.confirmed}<span class="muted small">not confirmed</span>{/if}
			</div>
		{/each}
	</div>
{/if}
