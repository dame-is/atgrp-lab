<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const name = $derived(data.group.about?.displayName ?? data.community.name);
	const p = $derived(data.profile);
	const index = $derived(data.steps.indexOf(data.step));
	const skip = $derived(`/welcome?step=${data.steps[index + 1] ?? 'done'}`);
	let busy = $state(false);
	let displayName = $state('');
	$effect.pre(() => {
		displayName = p?.displayName ?? '';
	});
	const submit = () => {
		busy = true;
		return async ({ update }: { update: () => Promise<void> }) => {
			await update();
			busy = false;
		};
	};
	const greeting = $derived(
		`Hi everyone! I'm ${displayName || `@${data.group.viewer?.handle}`}. ` +
			(p?.interests?.length ? `I'm into ${p.interests.slice(0, 3).join(', ')}. ` : '') +
			'Say hi if you see me at the counter!'
	);
</script>

<div class="welcome">
	<ol class="progress" aria-label="Getting started">
		{#each data.steps as s, i (s)}
			<li class:done={i < index} aria-current={s === data.step ? 'step' : undefined}>
				{s === 'profile' ? 'About you' : s === 'hello' ? 'Say hello' : 'Find your way'}
			</li>
		{/each}
	</ol>

	{#if data.step === 'profile'}
		<h1>Welcome to {name}</h1>
		<p class="muted">
			Tell the other regulars a little about yourself. Only members see this, and you can change it any time
			from People.
		</p>
		<form method="POST" action="?/profile" class="card" use:enhance={submit}>
			<input type="hidden" name="steps" value={data.steps.join(',')} />
			<label for="displayName">What should people call you?</label>
			<input id="displayName" name="displayName" maxlength="64" bind:value={displayName} autocomplete="name" />
			<label for="pronouns">Pronouns <span class="muted small">(optional)</span></label>
			<input id="pronouns" name="pronouns" maxlength="20" value={p?.pronouns ?? ''} placeholder="she/her, they/them…" />
			<label for="bio">A line or two about you <span class="muted small">(optional)</span></label>
			<textarea id="bio" name="bio" rows="3" maxlength="1000" placeholder="Regular since the old espresso machine. Always up for a chat about books.">{p?.bio ?? ''}</textarea>
			<label for="interests">Things you're into <span class="muted small">(separate with commas)</span></label>
			<input id="interests" name="interests" value={p?.interests?.join(', ') ?? ''} placeholder="board games, running, jazz" />
			{#if form?.error}<p class="error small" role="alert">{form.error}</p>{/if}
			<div class="row actions">
				<button disabled={busy}>{busy ? 'Saving…' : 'Next'}</button>
				<a href={skip}>Skip for now</a>
			</div>
		</form>
	{:else if data.step === 'hello' && data.hello}
		<h1>Say hello</h1>
		<p class="muted">A short hello in #{data.hello.name} helps people put a name to a face. Edit it however you like.</p>
		<form method="POST" action="?/hello" class="card" use:enhance={submit}>
			<input type="hidden" name="steps" value={data.steps.join(',')} />
			<input type="hidden" name="channel" value={data.hello.id} />
			<label for="text">Your message</label>
			<textarea id="text" name="text" rows="4" maxlength="3000">{greeting}</textarea>
			{#if form?.error}<p class="error small" role="alert">{form.error}</p>{/if}
			<div class="row actions">
				<button disabled={busy}>{busy ? 'Posting…' : `Post in #${data.hello.name}`}</button>
				<a href={skip}>Skip</a>
			</div>
		</form>
	{:else}
		<h1>You're all set</h1>
		<p class="muted">Here's where things are.</p>
		<div class="tour">
			{#if data.first}
				<a class="card" href="/chat/{data.first.id}">
					<strong>Chat</strong>
					<span class="muted small">Channels for talking with everyone, and news from the people who run the place.</span>
				</a>
			{/if}
			{#if data.spaces.events}
				<a class="card" href="/events">
					<strong>Events</strong>
					<span class="muted small">Open mics, tastings, meetups. Say you're going, or post your own.</span>
				</a>
			{/if}
			{#if data.spaces.directory}
				<a class="card" href="/people">
					<strong>People</strong>
					<span class="muted small">Who's who. Find people who like what you like.</span>
				</a>
			{/if}
		</div>
		{#if data.first}<p><a class="button" href="/chat/{data.first.id}">Go to #{data.first.name}</a></p>{/if}
	{/if}
</div>

<style>
	.welcome { max-width: 36rem; }
	.progress { display: flex; gap: 0.5rem; list-style: none; padding: 0; margin: 0 0 1.5rem; font-size: 0.8rem; color: var(--muted); }
	.progress li { flex: 1; border-top: 4px solid var(--line); padding-top: 0.4rem; }
	.progress li.done { border-color: var(--accent); }
	.progress li[aria-current='step'] { border-color: var(--accent); color: var(--ink); font-weight: 600; }
	.actions { margin-top: 1rem; gap: 1rem; }
	.tour { display: grid; gap: 0.75rem; grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr)); margin-bottom: 1rem; }
	.tour .card { display: flex; flex-direction: column; gap: 0.3rem; margin: 0; color: var(--ink); text-decoration: none; }
	.tour .card:hover { border-color: var(--accent); }
</style>
