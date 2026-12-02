<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	// /events?new opens the form, for the "Add an event" link beside the chat.
	let showForm = $state(page.url.searchParams.has('new'));
	let startsLocal = $state('');
	let endsLocal = $state('');
	// datetime-local has no time zone; the browser knows the person's.
	const toIso = (local: string) => (local ? new Date(local).toISOString() : '');

	const now = new Date().toISOString();
	const upcoming = $derived(data.events.filter((e) => !e.startsAt || (e.endsAt ?? e.startsAt) >= now));
	const past = $derived(data.events.filter((e) => e.startsAt && (e.endsAt ?? e.startsAt) < now).reverse());

	const when = (e: { startsAt?: string; endsAt?: string }) => {
		if (!e.startsAt) return 'Date to be decided';
		const opts: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' };
		const start = new Date(e.startsAt).toLocaleString([], opts);
		if (!e.endsAt) return start;
		const end = new Date(e.endsAt);
		const sameDay = new Date(e.startsAt).toDateString() === end.toDateString();
		return `${start} – ${sameDay ? end.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : end.toLocaleString([], opts)}`;
	};
	const rkeyOf = (uri: string) => uri.split('/').pop()!;
	const dateParts = (iso?: string) => {
		if (!iso) return { weekday: 'Date', day: 'TBD' };
		const d = new Date(iso);
		return { weekday: d.toLocaleDateString([], { weekday: 'short' }), day: String(d.getDate()) };
	};
	const done = () => async ({ update, result }: { update: () => Promise<void>; result: { type: string } }) => {
		await update();
		if (result.type === 'success') {
			showForm = false;
			startsLocal = endsLocal = '';
		}
	};
</script>

<div class="row" style="justify-content: space-between">
	<h1>Events</h1>
	<button class="quiet" onclick={() => (showForm = !showForm)}>{showForm ? 'Close' : 'Add an event'}</button>
</div>

{#if showForm}
	<form method="POST" action="?/create" class="card" use:enhance={done}>
		<label for="name">What</label>
		<input id="name" name="name" required maxlength="200" placeholder="Saturday board games" />
		<div class="row" style="flex-wrap: nowrap">
			<div style="flex: 1">
				<label for="starts">Starts</label>
				<input id="starts" type="datetime-local" bind:value={startsLocal} />
				<input type="hidden" name="startsAt" value={toIso(startsLocal)} />
			</div>
			<div style="flex: 1">
				<label for="ends">Ends</label>
				<input id="ends" type="datetime-local" bind:value={endsLocal} />
				<input type="hidden" name="endsAt" value={toIso(endsLocal)} />
			</div>
		</div>
		<label for="location">Where</label>
		<input id="location" name="location" maxlength="200" placeholder="The big table by the window" />
		<label for="description">Details</label>
		<textarea id="description" name="description" rows="3" maxlength="3000"></textarea>
		<p><button>Add it</button></p>
	</form>
{/if}
{#if form?.error}<p class="error small">{form.error}</p>{/if}

{#snippet event(e: (typeof data.events)[number])}
	{@const d = dateParts(e.startsAt)}
	<article class="card event">
		<span class="date" aria-hidden="true"><small>{d.weekday}</small>{d.day}</span>
		<div class="event-body">
			<h3 style="margin: 0">{e.name}</h3>
			<div class="small">{when(e)}{#if e.location}{` · ${e.location}`}{/if}</div>
			<div class="muted small">Added by @{e.handle}</div>
			{#if e.description}<p style="white-space: pre-line">{e.description}</p>{/if}
			{#if e.going.length || e.interested.length}
				<p class="small">
					{#if e.going.length}<strong>Going:</strong> {e.going.map((h) => '@' + h).join(', ')}{/if}
					{#if e.interested.length}<br /><strong>Interested:</strong> {e.interested.map((h) => '@' + h).join(', ')}{/if}
				</p>
			{/if}
			<div class="row">
				{#each [['going', 'Going'], ['interested', 'Interested'], ['notgoing', "Can't make it"]] as [status, label] (status)}
					<form method="POST" action="?/rsvp" class="inline" use:enhance>
						<input type="hidden" name="uri" value={e.uri} />
						<input type="hidden" name="cid" value={e.cid} />
						<input type="hidden" name="status" value={status} />
						{#if e.myRsvp}<input type="hidden" name="previous" value={e.myRsvp.rkey} />{/if}
						<button class:quiet={e.myRsvp?.status !== status} class="small">{label}</button>
					</form>
				{/each}
				{#if e.mine}
					<form method="POST" action="?/delete" class="inline" use:enhance>
						<input type="hidden" name="rkey" value={rkeyOf(e.uri)} />
						<button class="quiet small">Delete</button>
					</form>
				{/if}
			</div>
		</div>
	</article>
{/snippet}

{#each upcoming as e (e.uri)}{@render event(e)}{:else}<p class="muted">Nothing coming up yet.</p>{/each}

{#if past.length}
	<h2>Past</h2>
	{#each past.slice(0, 10) as e (e.uri)}{@render event(e)}{/each}
{/if}

<style>
	.event { display: flex; gap: 1rem; align-items: flex-start; }
	.event-body { flex: 1; min-width: 0; }
	.date { flex: none; width: 3.25rem; padding: 0.4rem 0; border-radius: 10px; background: var(--warm-soft); color: var(--warm); text-align: center; font-size: 1.35rem; font-weight: 700; line-height: 1.1; }
	.date small { display: block; font-size: 0.7rem; text-transform: uppercase; }
</style>
