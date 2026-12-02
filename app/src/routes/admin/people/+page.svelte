<script lang="ts">
	import { enhance } from '$app/forms';
	import { avatar } from '#lib/people.ts';
	import { LEVELS, ago, levelOf, mayChange, rolesAt } from '#lib/roles.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const viewer = $derived(data.group.viewer!);
	let query = $state('');
	let open = $state<string | null>(null);
	let confirming = $state<'remove' | 'block' | null>(null);
	let busy = $state(false);

	const label = (level: string) => LEVELS.find((l) => l.id === level)?.label ?? level;
	const people = $derived(
		data.group.roster
			.filter((m) => m.handle.toLowerCase().includes(query.trim().toLowerCase().replace(/^@/, '')))
			.sort((a, b) => LEVELS.findIndex((l) => l.id === levelOf(b.roles)) - LEVELS.findIndex((l) => l.id === levelOf(a.roles)) || a.handle.localeCompare(b.handle))
	);
	const counts = $derived(
		Object.fromEntries(LEVELS.map((l) => [l.id, data.group.roster.filter((m) => levelOf(m.roles) === l.id).length]))
	);
	const toggle = (did: string) => {
		open = open === did ? null : did;
		confirming = null;
	};
	const submit = () => {
		busy = true;
		return async ({ update }: { update: () => Promise<void> }) => {
			await update();
			busy = false;
			confirming = null;
		};
	};
</script>

<h2>People</h2>
<p class="muted small">
	{data.group.roster.length} in the community: {counts.admin} admin{counts.admin === 1 ? '' : 's'}, {counts.staff} staff, {counts.member} member{counts.member === 1 ? '' : 's'}.
</p>

<div role="status">
	{#if form?.changed}
		<p class="notice small">@{form.changed} is now {form.level === 'admin' ? 'an admin' : form.level === 'staff' ? 'on the staff' : 'a member'}.</p>
	{:else if form?.removed}
		<p class="notice small">Removed @{form.removed}{form.blocked ? ' and blocked them from coming back' : ''}.</p>
	{:else if form?.unblocked}
		<p class="notice small">Unblocked @{form.unblocked}. They can ask to join again.</p>
	{/if}
</div>
{#if form?.error}<p class="error small" role="alert">{form.error}</p>{/if}

<label for="search" class="sr-only">Find someone</label>
<input id="search" type="search" placeholder="Find someone by handle" bind:value={query} autocomplete="off" />

<ul class="people">
	{#each people as m (m.did)}
		{@const a = avatar(m.did, m.handle)}
		{@const level = levelOf(m.roles)}
		{@const me = m.did === viewer.did}
		{@const canRemove = !me && mayChange(viewer.assignable, m.roles, [])}
		{@const choices = LEVELS.filter((l) => mayChange(viewer.assignable, m.roles, rolesAt(l.id, m.roles)))}
		{@const manageable = canRemove || choices.length > 1}
		<li class="person" class:open={open === m.did}>
			<div class="line">
				<span class="avatar" style={a.style} aria-hidden="true">{a.letter}</span>
				<div class="name">
					<div class="title">
						<strong>@{m.handle}</strong>{#if me}<span class="muted small nowrap">(you)</span>{/if}
						<span class="badge {level}">{label(level)}</span>
					</div>
					<div class="muted small">
						{#if m.since}joined {ago(m.since)}{/if}
						{#if !m.confirmed} · hasn't opened the app since being let in{/if}
					</div>
				</div>
				{#if manageable && data.unlocked}
					<button class="quiet small" aria-expanded={open === m.did} onclick={() => toggle(m.did)}>
						{open === m.did ? 'Close' : 'Manage'}
					</button>
				{/if}
			</div>

			{#if open === m.did}
				<div class="manage">
					{#if choices.length > 1}
						<form method="POST" action="?/level" use:enhance={submit}>
							<input type="hidden" name="did" value={m.did} />
							<fieldset>
								<legend>Role</legend>
								{#each LEVELS as l (l.id)}
									{@const allowed = choices.some((c) => c.id === l.id)}
									<label class="choice" class:disabled={!allowed}>
										<input type="radio" name="level" value={l.id} checked={l.id === level} disabled={!allowed} />
										<span><strong>{l.label}</strong><br /><span class="muted small">{l.blurb}</span></span>
									</label>
								{/each}
							</fieldset>
							{#if me}<p class="muted small">This is your own role. If you step down, you may lose access to this panel.</p>{/if}
							<button disabled={busy}>{busy ? 'Saving…' : 'Save role'}</button>
						</form>
					{/if}

					{#if canRemove}
						<div class="danger">
							{#if confirming}
								<p>
									{confirming === 'block'
										? `Remove @${m.handle} and keep them from coming back? Their posts will be hidden here.`
										: `Remove @${m.handle}? ${data.group.joinPolicy === 'open' ? 'Anyone can join right now, so they could come back.' : 'They would need to ask or be invited to come back.'}`}
								</p>
								<form method="POST" action="?/remove" use:enhance={submit} class="row">
									<input type="hidden" name="did" value={m.did} />
									{#if confirming === 'block'}<input type="hidden" name="block" value="1" />{/if}
									<button class="danger-button" disabled={busy}>{busy ? 'Removing…' : confirming === 'block' ? 'Yes, remove and block' : 'Yes, remove'}</button>
									<button type="button" class="quiet" onclick={() => (confirming = null)}>Cancel</button>
								</form>
							{:else}
								<div class="row">
									<button class="quiet" onclick={() => (confirming = 'remove')}>Remove from the community</button>
									{#if viewer.canBlock}<button class="quiet" onclick={() => (confirming = 'block')}>Remove and block</button>{/if}
								</div>
							{/if}
						</div>
					{/if}
				</div>
			{/if}
		</li>
	{:else}
		<li class="muted">No one matches “{query}”.</li>
	{/each}
</ul>

{#if data.group.blocked.length}
	<h2>Blocked</h2>
	<ul class="people">
		{#each data.group.blocked as b (b.rkey)}
			<li class="person">
				<div class="line">
					<span class="name">@{b.handle}</span>
					{#if data.unlocked && viewer.canBlock}
						<form method="POST" action="?/unblock" use:enhance={submit}>
							<input type="hidden" name="rkey" value={b.rkey} />
							<input type="hidden" name="handle" value={b.handle} />
							<button class="quiet small" disabled={busy}>Unblock</button>
						</form>
					{/if}
				</div>
			</li>
		{/each}
	</ul>
{/if}

<style>
	.people { list-style: none; padding: 0; margin: 0.75rem 0; }
	.person { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius); margin: 0.5rem 0; }
	.person.open { border-color: var(--field); }
	.line { display: flex; align-items: center; gap: 0.75rem; padding: 0.7rem 0.9rem; }
	.name { flex: 1; min-width: 0; overflow-wrap: anywhere; }
	.avatar { flex: none; width: 2.25rem; height: 2.25rem; border-radius: 50%; display: grid; place-items: center; font-weight: 600; }
	.badge { flex: none; font-size: 0.8rem; font-weight: 600; border-radius: 999px; padding: 0.15rem 0.6rem; background: var(--soft); }
	.badge.admin { background: var(--accent); color: var(--accent-ink); }
	.badge.staff { background: var(--accent-soft); color: var(--accent); }
	.manage { border-top: 1px solid var(--line); padding: 0.75rem 0.9rem 1rem; }
	fieldset { border: 0; padding: 0; margin: 0 0 0.75rem; }
	legend { font-weight: 600; margin-bottom: 0.25rem; }
	.choice { display: flex; gap: 0.6rem; align-items: flex-start; font-weight: 400; margin: 0.4rem 0; padding: 0.5rem 0.6rem; border-radius: 10px; cursor: pointer; }
	.choice:hover { background: var(--soft); }
	.choice input { width: auto; margin-top: 0.3rem; }
	.choice.disabled { opacity: 0.55; cursor: default; }
	.danger { margin-top: 1rem; padding-top: 0.75rem; border-top: 1px dashed var(--line); }
	.danger p { margin: 0 0 0.5rem; }
	.danger-button { background: var(--danger); color: var(--surface); }
	.title { display: flex; flex-wrap: wrap; align-items: center; gap: 0.2rem 0.5rem; }
	.nowrap { white-space: nowrap; }
</style>
