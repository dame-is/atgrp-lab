<script lang="ts">
	import { enhance } from '$app/forms';
	import { ago } from '#lib/roles.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const about = $derived(data.group.about);
	const viewer = $derived(data.group.viewer);
	const name = $derived(about?.displayName ?? data.community.name);
	const policy = $derived(data.group.joinPolicy);
	const waiting = $derived(!form?.cancelled && (form?.joined === 'pending' || !!data.pendingSince));
	let busy = $state<string | null>(null);
	const submit = (key: string) => () => {
		busy = key;
		return async ({ update }: { update: () => Promise<void> }) => {
			await update();
			busy = null;
		};
	};
</script>

<section class="hero">
	<h1>{name}</h1>
	{#if about?.description}<p class="lede">{about.description}</p>{/if}
	{#if about?.website}<p><a href={about.website}>{about.website.replace(/^https?:\/\//, '')}</a></p>{/if}
</section>

{#if !viewer}
	<div class="card">
		<h2>Come on in</h2>
		<p>
			This is the online side of {name}: a place to chat with the other regulars, see what's coming up, and
			find out who's who.
		</p>
		<a class="button" href="/auth/login">Sign in to join</a>
		<p class="muted small">
			You sign in with an Atmosphere account, like the one you use for Bluesky. This site never sees your
			password.
		</p>
	</div>
{:else if !viewer.isMember}
	{#if data.invites.length}
		{@const invite = data.invites[0]}
		<div class="card invited">
			<h2>You're invited</h2>
			<p>{name} has invited you to join{invite.createdAt ? ` (${ago(invite.createdAt)})` : ''}.</p>
			{#if invite.message}<blockquote>{invite.message}</blockquote>{/if}
			<form method="POST" action="?/join" use:enhance={submit('accept')}>
				<input type="hidden" name="invite" value={invite.uri} />
				<button disabled={!!busy}>{busy === 'accept' ? 'Joining…' : 'Accept and join'}</button>
			</form>
			{#if form?.error}<p class="error small" role="alert">{form.error}</p>{/if}
		</div>
	{:else if waiting}
		<div class="card">
			<h2>Your request is in</h2>
			<p>
				The people who run {name} will look at it soon. When they let you in, you'll see a welcome here the
				next time you visit.
			</p>
			{#if data.pendingSince}<p class="muted small">You asked {ago(data.pendingSince)}.</p>{/if}
			<form method="POST" action="?/cancel" use:enhance={submit('cancel')}>
				<button class="quiet small" disabled={!!busy}>{busy === 'cancel' ? 'Withdrawing…' : 'Withdraw my request'}</button>
			</form>
			{#if form?.error}<p class="error small" role="alert">{form.error}</p>{/if}
		</div>
	{:else if policy === 'invite'}
		<div class="card">
			<h2>Invite only</h2>
			<p>
				New people join {name} by invitation. Next time you're in, ask someone behind the counter to invite
				<strong>@{viewer.handle}</strong>, then come back here.
			</p>
		</div>
	{:else}
		<div class="card">
			<h2>Join {name}</h2>
			<p class="muted">
				{policy === 'approval'
					? 'Ask to join, and someone who runs the place will let you in.'
					: 'Anyone can join. You will be in straight away.'}
			</p>
			<form method="POST" action="?/join" use:enhance={submit('join')}>
				{#if policy === 'approval'}
					<label for="message">Say hello <span class="muted small">(optional)</span></label>
					<textarea id="message" name="message" rows="2" maxlength="2000" placeholder="I'm the one who always orders the oat flat white."></textarea>
				{/if}
				<p>
					<button disabled={!!busy}>
						{busy === 'join' ? 'Sending…' : policy === 'approval' ? 'Ask to join' : 'Join'}
					</button>
				</p>
			</form>
			{#if form?.error}<p class="error small" role="alert">{form.error}</p>{/if}
		</div>
	{/if}
{:else if !viewer.confirmed}
	<div class="card invited">
		<h2>You're in</h2>
		<p>Welcome to {name}. Take a minute to say who you are, and you're all set.</p>
		<form method="POST" action="?/confirm" use:enhance={submit('confirm')}>
			<button disabled={!!busy}>{busy === 'confirm' ? 'One moment…' : 'Get started'}</button>
		</form>
		<p class="muted small">This saves a note in your own account that you've joined, which is how other members know you're here.</p>
		{#if form?.error}<p class="error small" role="alert">{form.error}</p>{/if}
	</div>
{:else}
	<div class="card">
		<p>Welcome back, @{viewer.handle}.</p>
		<p class="muted">
			Nothing's set up yet.
			{#if viewer.isAdmin}<a href="/admin/setup">Set up the community</a>.{:else}The people who run it are still getting it ready.{/if}
		</p>
	</div>
{/if}

<style>
	.hero { margin: 1.5rem 0 1rem; }
	.lede { font-size: 1.1rem; }
	.invited { border-color: var(--accent); }
	blockquote { margin: 0.5rem 0 1rem; padding: 0.5rem 0.75rem; background: var(--soft); border-radius: 10px; white-space: pre-wrap; }
</style>
