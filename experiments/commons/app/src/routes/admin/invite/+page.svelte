<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let busy = $state(false);
	let copied = $state(false);
	const policy = $derived(data.group.joinPolicy);
	const copy = async () => {
		try {
			await navigator.clipboard.writeText(data.link);
			copied = true;
			setTimeout(() => (copied = false), 2000);
		} catch {}
	};
</script>

<h2>Invite someone</h2>
<p class="muted">
	Type the handle they sign in with, like <em>sam.bsky.social</em>. They'll see the invite here the next time they
	open the app, and it lets them in even if the community is invite-only.
</p>

{#if form?.invited}
	<p class="notice small" role="status">
		{form.already ? `@${form.invited} is already a member, but the invite was sent anyway.` : `Invite sent to @${form.invited}.`}
		Let them know to open {data.link}.
	</p>
{/if}

<form
	method="POST"
	class="card"
	use:enhance={() => {
		busy = true;
		return async ({ update }) => {
			await update({ reset: !!form?.invited });
			busy = false;
		};
	}}
>
	<label for="handle">Their handle</label>
	<input id="handle" name="handle" placeholder="name.bsky.social" autocapitalize="off" autocomplete="off" spellcheck="false" required disabled={!data.unlocked} />
	<label for="message">A note <span class="muted small">(optional)</span></label>
	<textarea id="message" name="message" rows="3" maxlength="2000" placeholder="Hi! We'd love to have you in the café's online space." disabled={!data.unlocked}></textarea>
	{#if form?.error}<p class="error small" role="alert">{form.error}</p>{/if}
	<p><button disabled={busy || !data.unlocked}>{busy ? 'Sending…' : 'Send invite'}</button></p>
</form>

<h2>Or share the link</h2>
<p class="muted small">
	{#if policy === 'open'}
		Anyone with the link can join right away.
	{:else if policy === 'approval'}
		Anyone with the link can ask to join, and staff let them in from Requests.
	{:else}
		The community is invite-only, so the link alone won't let people in. Send them an invite as well.
	{/if}
	A printed QR code by the till works too.
</p>
<div class="row">
	<code class="link">{data.link}</code>
	<button class="quiet small" onclick={copy}>{copied ? 'Copied' : 'Copy link'}</button>
</div>

<style>
	.link { background: var(--soft); padding: 0.5rem 0.75rem; border-radius: 10px; overflow-wrap: anywhere; }
</style>
