<script lang="ts">
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const p = $derived(data.profile);
</script>

<h1>Your profile here</h1>
<p class="muted">
	Only members of this community see it. It's saved to your own account, in this community's directory,
	so you can show a different side of yourself in each group you're part of.
</p>
<form method="POST" class="card">
	<label for="displayName">Name</label>
	<input id="displayName" name="displayName" maxlength="64" value={p?.displayName ?? ''} />
	<label for="pronouns">Pronouns</label>
	<input id="pronouns" name="pronouns" maxlength="20" value={p?.pronouns ?? ''} />
	<label for="bio">About you</label>
	<textarea id="bio" name="bio" rows="4" maxlength="1000">{p?.bio ?? ''}</textarea>
	<label for="interests">Interests <span class="muted small">(comma-separated, up to 10)</span></label>
	<input id="interests" name="interests" value={p?.interests?.join(', ') ?? ''} />
	<label for="link0">Links</label>
	{#each [0, 1, 2] as i (i)}
		<div class="row" style="flex-wrap: nowrap; margin-bottom: 0.4rem">
			<input name="label{i}" placeholder="Label" maxlength="32" style="flex: 1" value={p?.links?.[i]?.label ?? ''} />
			<input id="link{i}" name="link{i}" placeholder="https://" style="flex: 2" value={p?.links?.[i]?.uri ?? ''} />
		</div>
	{/each}
	{#if form?.error}<p class="error small">{form.error}</p>{/if}
	<p class="row"><button>Save</button> <a href="/people">Cancel</a></p>
</form>
