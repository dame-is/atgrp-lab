<script lang="ts">
	import { enhance } from '$app/forms';
	import { JOIN_POLICIES } from '#lib/joinPolicies.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const about = $derived(data.group.about);
	let busy = $state<string | null>(null);
	const submit = (key: string) => () => {
		busy = key;
		return async ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) => {
			await update({ reset: false });
			busy = null;
		};
	};
</script>

<h2>About the community</h2>
<p class="muted small">What people see before they join, on the home page.</p>
<form method="POST" action="?/about" class="card" use:enhance={submit('about')}>
	<label for="displayName">Name</label>
	<input id="displayName" name="displayName" maxlength="64" required value={about?.displayName ?? data.community.name} disabled={!data.unlocked} />
	<label for="description">Description</label>
	<textarea id="description" name="description" rows="3" maxlength="2000" disabled={!data.unlocked}>{about?.description ?? ''}</textarea>
	<label for="website">Website <span class="muted small">(optional)</span></label>
	<input id="website" name="website" placeholder="https://" value={about?.website ?? ''} disabled={!data.unlocked} />
	{#if form?.saved === 'about'}<p class="small" role="status">Saved.</p>{/if}
	<p><button disabled={!data.unlocked || !!busy}>{busy === 'about' ? 'Saving…' : 'Save'}</button></p>
</form>

<h2>Who can join</h2>
<form method="POST" action="?/joinPolicy" class="card" use:enhance={submit('policy')}>
	<fieldset>
		<legend class="sr-only">Who can join</legend>
		{#each JOIN_POLICIES as p (p.id)}
			<label class="choice">
				<input type="radio" name="joinPolicy" value={p.id} checked={data.group.joinPolicy === p.id} disabled={!data.unlocked} />
				<span><strong>{p.label}</strong><br /><span class="muted small">{p.blurb}</span></span>
			</label>
		{/each}
	</fieldset>
	<p class="muted small">Invites always work, whatever you pick here.</p>
	{#if form?.saved === 'joinPolicy'}<p class="small" role="status">Saved.</p>{/if}
	<p><button disabled={!data.unlocked || !!busy}>{busy === 'policy' ? 'Saving…' : 'Save'}</button></p>
</form>
{#if form?.error}<p class="error small" role="alert">{form.error}</p>{/if}

<style>
	fieldset { border: 0; padding: 0; margin: 0; }
	.choice { display: flex; gap: 0.6rem; align-items: flex-start; font-weight: 400; margin: 0.4rem 0; padding: 0.5rem 0.6rem; border-radius: 10px; cursor: pointer; }
	.choice:hover { background: var(--soft); }
	.choice input { width: auto; margin-top: 0.3rem; }
</style>
