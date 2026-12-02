<script lang="ts">
	// Asks a staff member or admin to sign in as the group at its host,
	// which is how this app gets permission to make changes for them.
	import { page } from '$app/state';
	let { compact = false }: { compact?: boolean } = $props();
</script>

<div class="unlock" class:compact>
	<div>
		<strong>Unlock admin tools to make changes</strong>
		{#if !compact}
			<p class="muted small">
				Changes go through the community's host, which checks that your role allows them. You'll confirm
				it's you there and come straight back. It takes a few seconds, and this device stays unlocked
				until you lock it again.
			</p>
		{/if}
	</div>
	<form method="POST" action="/auth/group">
		<input type="hidden" name="returnTo" value={page.url.pathname} />
		<button>Unlock</button>
	</form>
</div>

<style>
	.unlock {
		display: flex;
		gap: 1rem;
		align-items: center;
		justify-content: space-between;
		background: var(--warm-soft);
		border-radius: var(--radius);
		padding: 0.9rem 1.1rem;
		margin: 0.75rem 0 1.25rem;
	}
	.unlock p { margin: 0.25rem 0 0; }
	@media (max-width: 560px) {
		.unlock:not(.compact) { flex-direction: column; align-items: stretch; }
	}
</style>
