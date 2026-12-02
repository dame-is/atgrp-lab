<script lang="ts">
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

<h1>Sign in</h1>
<p class="muted">
	Use the account you already have on the Atmosphere, such as your Bluesky account. You sign in at
	your own provider; this app never sees your password.
</p>
<form method="POST" class="card">
	<label for="handle">Your handle</label>
	<input id="handle" name="handle" placeholder="you.bsky.social" value={form?.handle ?? ''} autocomplete="username" required />
	{#if form?.error}<p class="error small">{form.error}</p>{/if}
	<p><button>Continue</button></p>
	{#if data.testNetwork}
		<p class="muted small">Test network: try alice.test, bob.test or carol.test, password "password".</p>
	{/if}
</form>
