<script lang="ts">
	import { enhance } from '$app/forms';
	import { JOIN_POLICIES } from '#lib/joinPolicies.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const about = $derived(data.group.about);
	const spaces = $derived(data.spaces);
	let busy = $state(false);
	let again = $state(false);
</script>

{#if data.complete && !again}
	<h2>Everything's set up</h2>
	{#if form?.done?.length}<p class="notice small" role="status">Done: {form.done.join(', ')}.</p>{/if}
	<div class="card">
		<ul class="checks">
			<li>Member directory</li>
			<li>Events</li>
			{#each data.planned as c (c.id)}
				<li>#{c.name}{c.adminsOnly ? ' (staff and admins post)' : ''}</li>
			{/each}
			<li>Staff role</li>
		</ul>
		<p class="muted small">
			Next: <a href="/admin/invite">invite your staff</a>, then make them Staff from <a href="/admin/people">People</a>.
		</p>
		<button class="quiet small" onclick={() => (again = true)}>Run setup again</button>
	</div>
{:else}
	<h2>{data.complete ? 'Run setup again' : 'Set up your community'}</h2>
	<p class="muted">
		{data.complete
			? 'This puts each space back the way this app sets it up, and rewrites the channel names from the config. Nothing anyone has posted is touched.'
			: "A few questions, then one button. You can change all of it later."}
	</p>

	<form
		method="POST"
		action="?/start"
		use:enhance={() => {
			busy = true;
			return async ({ update }) => {
				await update({ reset: false });
				busy = false;
				again = false;
			};
		}}
	>
		<ol class="steps">
			<li class:done={data.unlocked}>
				<h3>Unlock the admin tools</h3>
				{#if data.unlocked}<p class="muted small">Done.</p>{:else}<p class="muted small">Use the Unlock button above.</p>{/if}
			</li>
			<li>
				<h3>Tell people about the place</h3>
				<label for="displayName">Name</label>
				<input id="displayName" name="displayName" maxlength="64" value={about?.displayName ?? data.community.name} disabled={!data.unlocked} />
				<label for="description">One or two sentences</label>
				<textarea id="description" name="description" rows="2" maxlength="2000" placeholder="The regulars of the corner café, online between cups." disabled={!data.unlocked}>{about?.description ?? ''}</textarea>
			</li>
			<li>
				<h3>Who can join?</h3>
				{#each JOIN_POLICIES as p (p.id)}
					<label class="choice">
						<input type="radio" name="joinPolicy" value={p.id} checked={(data.group.joinPolicy ?? 'approval') === p.id} disabled={!data.unlocked} />
						<span><strong>{p.label}</strong><br /><span class="muted small">{p.blurb}</span></span>
					</label>
				{/each}
			</li>
			<li class:done={data.complete}>
				<h3>Make the community's spaces</h3>
				<p class="muted small">
					A member directory, events, and the channels
					{data.planned.map((c) => `#${c.name}`).join(', ')}, plus a Staff role for the people who help run things.
				</p>
				<button disabled={!data.unlocked || busy}>{busy ? 'Setting up…' : data.complete ? 'Run setup again' : 'Set it all up'}</button>
				{#if form?.error}<p class="error small" role="alert">{form.error}</p>{/if}
				{#if form?.done?.length}<p class="muted small" role="status">Done: {form.done.join(', ')}.</p>{/if}
			</li>
		</ol>
	</form>
{/if}

<style>
	.steps { list-style: none; counter-reset: step; padding: 0; margin: 1rem 0; }
	.steps li {
		counter-increment: step;
		position: relative;
		background: var(--surface);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		padding: 1rem 1.25rem 1rem 3.5rem;
		margin: 0.75rem 0;
	}
	.steps li::before {
		content: counter(step);
		position: absolute;
		left: 1rem;
		top: 1rem;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: var(--soft);
		font-weight: 700;
		font-size: 0.9rem;
	}
	.steps li.done::before { content: '✓'; background: var(--accent); color: var(--accent-ink); }
	.steps h3 { margin: 0.2rem 0 0.5rem; font-size: 1.05rem; }
	.choice { display: flex; gap: 0.6rem; align-items: flex-start; font-weight: 400; margin: 0.3rem 0; padding: 0.45rem 0.6rem; border-radius: 10px; cursor: pointer; }
	.choice:hover { background: var(--soft); }
	.choice input { width: auto; margin-top: 0.3rem; }
	.checks { padding-left: 1.2rem; }
	.checks li::marker { content: '✓  '; color: var(--accent); }
</style>
