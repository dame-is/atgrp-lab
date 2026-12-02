<script lang="ts">
	import { enhance } from '$app/forms';
	import { avatar } from '#lib/people.ts';
	import { ago } from '#lib/roles.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let busy = $state<string | null>(null);
	const policy = $derived(data.group.joinPolicy);
	// The host takes requests from blocked people too; they're marked here.
	const blocked = $derived(new Set(data.group.blocked.map((b) => b.did)));
	const open = $derived(data.requests.filter((r) => !blocked.has(r.did)));
	const submit = (key: string) => () => {
		busy = key;
		return async ({ update }: { update: () => Promise<void> }) => {
			await update();
			busy = null;
		};
	};
</script>

<h2>Waiting to join</h2>

{#if form?.approved}
	<p class="notice small" role="status">
		{form.approved === 1 ? `Let @${form.handle} in.` : `Let ${form.approved} people in.`} They'll be welcomed the
		next time they open the app.
	</p>
{:else if form?.declined}
	<p class="notice small" role="status">Declined @{form.declined}'s request.</p>
{/if}
{#if form?.error}<p class="error small" role="alert">{form.error}</p>{/if}

{#if !data.unlocked}
	<p class="muted">Unlock the admin tools to see who's asked to join.</p>
{:else if data.requestsError}
	<p class="error small">{data.requestsError}</p>
{:else if data.requests.length === 0}
	<div class="card empty">
		<p><strong>No one's waiting.</strong></p>
		<p class="muted small">
			{#if policy === 'open'}
				Right now anyone can join without asking, so requests don't come here.
				{#if data.group.viewer?.isAdmin}<a href="/admin/settings">Change who can join</a>.{/if}
			{:else if policy === 'invite'}
				This community is invite-only. <a href="/admin/invite">Invite someone</a>.
			{:else}
				When someone asks to join, they'll show up here for you to let in or decline.
			{/if}
		</p>
	</div>
{:else}
	{#if open.length > 1}
		<form method="POST" action="?/approve" use:enhance={submit('all')} class="all">
			{#each open as r (r.did)}<input type="hidden" name="did" value={r.did} />{/each}
			<button class="quiet" disabled={!!busy}>{busy === 'all' ? 'Letting everyone in…' : `Let all ${open.length} in`}</button>
		</form>
	{/if}
	<ul class="requests">
		{#each data.requests as r (r.did)}
			{@const a = avatar(r.did, r.handle)}
			<li class="card">
				<div class="who">
					<span class="avatar" style={a.style} aria-hidden="true">{a.letter}</span>
					<div>
						<strong>@{r.handle}</strong>
						<div class="muted small">asked {ago(r.createdAt)}</div>
					</div>
				</div>
				{#if r.message}<blockquote>{r.message}</blockquote>{/if}
				{#if blocked.has(r.did)}
					<p class="small"><strong>Blocked.</strong> <span class="muted">Unblock them in <a href="/admin/people">People</a> before letting them in, or decline.</span></p>
				{/if}
				<div class="row actions">
					{#if !blocked.has(r.did)}
					<form method="POST" action="?/approve" use:enhance={submit(r.did)}>
						<input type="hidden" name="did" value={r.did} />
						<input type="hidden" name="handle" value={r.handle} />
						<button disabled={!!busy}>{busy === r.did ? 'Letting in…' : 'Let in'}</button>
					</form>
					{/if}
					<form method="POST" action="?/decline" use:enhance={submit(`no ${r.did}`)}>
						<input type="hidden" name="did" value={r.did} />
						<input type="hidden" name="handle" value={r.handle} />
						<button class="quiet" disabled={!!busy}>{busy === `no ${r.did}` ? 'Declining…' : 'Decline'}</button>
					</form>
				</div>
			</li>
		{/each}
	</ul>
	<p class="muted small">Declining doesn't tell them, and they can ask again. To keep someone out, block them from People.</p>
{/if}

<style>
	.requests { list-style: none; padding: 0; margin: 0; }
	.who { display: flex; gap: 0.75rem; align-items: center; }
	.avatar { flex: none; width: 2.5rem; height: 2.5rem; border-radius: 50%; display: grid; place-items: center; font-weight: 600; }
	blockquote { margin: 0.75rem 0 0; padding: 0.5rem 0.75rem; background: var(--soft); border-radius: 10px; white-space: pre-wrap; }
	.actions { margin-top: 0.85rem; }
	.all { margin: 0.5rem 0; }
	.empty p { margin: 0.25rem 0; }
</style>
