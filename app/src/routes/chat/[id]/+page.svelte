<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidate } from '$app/navigation';
	import { onMount, tick } from 'svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let list: HTMLElement | undefined = $state();
	let text = $state('');
	let sending = $state(false);

	// No live updates yet: the page asks again every few seconds. A sync
	// service registered with the host would hear of each message instead.
	onMount(() => {
		const timer = setInterval(() => {
			if (document.visibilityState === 'visible') invalidate('app:chat');
		}, 5000);
		return () => clearInterval(timer);
	});

	let lastCount = 0;
	$effect(() => {
		if (data.messages.length !== lastCount) {
			lastCount = data.messages.length;
			tick().then(() => list?.scrollTo({ top: list.scrollHeight }));
		}
	});

	const time = (iso: string) => {
		const d = new Date(iso);
		const today = new Date().toDateString() === d.toDateString();
		return today
			? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
			: d.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
	};
	const rkeyOf = (uri: string) => uri.split('/').pop()!;
</script>

<h1>#{data.channel.name}</h1>
{#if data.channel.description}<p class="muted">{data.channel.description}</p>{/if}

<div class="messages card" bind:this={list}>
	{#each data.messages as m, i (m.uri)}
		{@const sameAuthor = i > 0 && data.messages[i - 1].did === m.did}
		<div class="msg" class:cont={sameAuthor}>
			{#if !sameAuthor}
				<div class="small"><strong>@{m.handle}</strong> <span class="muted">{time(m.createdAt)}</span></div>
			{/if}
			<div class="text">
				{m.text}
				{#if m.mine}
					<form method="POST" action="?/delete" class="inline" use:enhance>
						<input type="hidden" name="rkey" value={rkeyOf(m.uri)} />
						<button class="del quiet small" title="Delete">×</button>
					</form>
				{/if}
			</div>
		</div>
	{:else}
		<p class="muted">No messages yet.</p>
	{/each}
</div>

{#if data.mayPost}
	<form
		method="POST"
		action="?/post"
		class="composer"
		use:enhance={() => {
			sending = true;
			return async ({ update, result }) => {
				await update({ reset: false });
				if (result.type === 'success') text = '';
				sending = false;
			};
		}}
	>
		<textarea
			name="text"
			rows="2"
			maxlength="1000"
			placeholder="Message #{data.channel.name}"
			bind:value={text}
			onkeydown={(e) => {
				if (e.key === 'Enter' && !e.shiftKey) {
					e.preventDefault();
					e.currentTarget.form?.requestSubmit();
				}
			}}
		></textarea>
		<button disabled={sending || !text.trim()}>Send</button>
	</form>
	{#if form?.error}<p class="error small">{form.error}</p>{/if}
{:else}
	<p class="muted small">Only some roles post here. Everyone can read it.</p>
{/if}

<style>
	.messages { max-height: 60vh; overflow-y: auto; }
	.msg { margin-top: 0.75rem; }
	.msg.cont { margin-top: 0.15rem; }
	.text { white-space: pre-wrap; overflow-wrap: anywhere; }
	.del { padding: 0 0.4rem; border: 0; opacity: 0.4; }
	.msg:hover .del { opacity: 1; }
	.composer { display: flex; gap: 0.5rem; align-items: flex-end; }
	.composer textarea { flex: 1; resize: vertical; }
</style>
