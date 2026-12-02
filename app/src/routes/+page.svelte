<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const about = $derived(data.group.about);
	const viewer = $derived(data.group.viewer);
	let busy = $state(false);
	const submit = () => {
		busy = true;
		return async ({ update }: { update: () => Promise<void> }) => {
			await update();
			busy = false;
		};
	};
</script>

<h1>{about?.displayName ?? data.community.name}</h1>
{#if about?.description}<p>{about.description}</p>{/if}
{#if about?.website}<p><a href={about.website}>{about.website}</a></p>{/if}

{#if !viewer}
	<div class="card">
		<p>Sign in with your Atmosphere account to join.</p>
		<a class="button" href="/auth/login">Sign in</a>
	</div>
{:else if !viewer.isMember}
	<div class="card">
		{#if form?.joined === 'pending'}
			<p>Your request is in. An admin will let you in soon.</p>
		{:else}
			<h2>Join</h2>
			<p class="muted">
				{#if data.group.joinPolicy === 'open'}
					Anyone can join.
				{:else if data.group.joinPolicy === 'approval'}
					An admin approves each request.
				{:else if data.group.joinPolicy === 'invite'}
					This community is invite-only. If you were invited, joining lets you in.
				{/if}
			</p>
			<form method="POST" action="?/join" use:enhance={submit}>
				{#if data.group.joinPolicy !== 'open'}
					<label for="message">A note for the admins (optional)</label>
					<textarea id="message" name="message" rows="2" maxlength="2000"></textarea>
				{/if}
				<p><button disabled={busy}>{busy ? 'Joining…' : 'Join'}</button></p>
			</form>
		{/if}
		{#if form?.error}<p class="error small">{form.error}</p>{/if}
	</div>
{:else}
	{#if !viewer.confirmed}
		<div class="notice">
			You've been let in. Confirm your membership so you show up to other members.
			<form method="POST" action="?/confirm" class="inline" use:enhance={submit}>
				<button disabled={busy}>Confirm</button>
			</form>
			{#if form?.error}<p class="error small">{form.error}</p>{/if}
		</div>
	{/if}
	<div class="card">
		<p>Welcome back, @{viewer.handle}.</p>
		<ul>
			{#if data.spaces.directory}<li><a href="/people">See who's here</a>, and <a href="/people/edit">tell people about yourself</a></li>{/if}
			{#each data.channels as c (c.id)}
				<li><a href="/chat/{c.id}">#{c.name}</a>{#if c.description}<span class="muted"> · {c.description}</span>{/if}</li>
			{/each}
			{#if data.spaces.events}<li><a href="/events">What's coming up</a></li>{/if}
		</ul>
		{#if !data.spaces.directory && !data.spaces.events && data.channels.length === 0}
			<p class="muted">
				Nothing's set up yet.
				{#if viewer.isAdmin}<a href="/setup">Set up the community</a>.{:else}An admin needs to set things up.{/if}
			</p>
		{/if}
	</div>
	<p class="muted small">{data.group.roster.length} member{data.group.roster.length === 1 ? '' : 's'}</p>
{/if}
