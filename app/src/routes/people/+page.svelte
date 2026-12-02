<script lang="ts">
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	const me = $derived(data.group.viewer?.did);
	const roleName = (id: string) => data.group.roles.find((r) => r.id === id)?.displayName ?? id;
	const rolesOf = (did: string) => data.group.roster.find((m) => m.did === did)?.roles.filter((r) => r !== 'member') ?? [];
</script>

<div class="row" style="justify-content: space-between">
	<h1>People</h1>
	<a class="button quiet" href="/people/edit">{data.profiles.some((p) => p.did === me) ? 'Edit your profile' : 'Add your profile'}</a>
</div>
<p class="muted">Profiles here are only for this community. Each one lives in its owner's own account.</p>

{#each data.profiles as p (p.did)}
	<article class="card">
		<h3 style="margin: 0">
			{p.displayName || p.handle}
			{#if p.pronouns}<span class="muted small">({p.pronouns})</span>{/if}
			{#each rolesOf(p.did) as r (r)}<span class="tag">{roleName(r)}</span>{/each}
		</h3>
		<div class="muted small">@{p.handle}</div>
		{#if p.bio}<p style="white-space: pre-line">{p.bio}</p>{/if}
		{#if p.interests?.length}
			<div>{#each p.interests as i (i)}<span class="tag">{i}</span>{/each}</div>
		{/if}
		{#if p.links?.length}
			<p class="small">
				{#each p.links as link, i (i)}
					{#if link.uri.startsWith('https://') || link.uri.startsWith('http://')}
						<a href={link.uri} rel="noopener nofollow ugc">{link.label || link.uri}</a>{i < p.links.length - 1 ? ' · ' : ''}
					{/if}
				{/each}
			</p>
		{/if}
	</article>
{:else}
	<p class="muted">No profiles yet. Be the first.</p>
{/each}

{#if data.others.length}
	<h2>Also here</h2>
	<p class="small">
		{#each data.others as m, i (m.did)}@{m.handle}{m.confirmed ? '' : ' (joining)'}{i < data.others.length - 1 ? ', ' : ''}{/each}
	</p>
{/if}
