# Group site builder

Status: idea

## The idea

A tool that helps a group make its own website with AI, using the group's Atmosphere Groups data as the source of truth. A group admin signs in as the group and describes what they want, something like "a calm site for a Sunday hiking club that shows upcoming hikes and how to join". They get back a site they can adjust, publish, and link from the group's `about.website` field.

## Why it fits the spec

The spec's opening section says groups "may also have a web presence of their own", and the landing page says a group can run its own site or app. The data model already expects this:

- `org.atgrp.about` has a `website` field ("Group website. Must be http or https.").
- opensocial.fyi's `fyi.opensocial.profile` has a `url` field described as "the group's own site, if it keeps one. A third-party app that shows the group can link back to it."

So there's a slot for a group's site, but nothing yet that helps a group make one. The projects page lists only Grain so far. Before building, search the [community forum](https://discourse.atmosphere.community/c/wg/community-standards-wg/46) for anyone already working on this.

## What a generated site could show

Pulled live from the group rather than copied in, so the site stays current when the group changes:

- Name, description and avatar from `about`.
- How to join, from `config.joinPolicy`, with a join button. A visitor would sign in with their own atproto account, and the site would call `org.atgrp.requestJoin` with their service auth.
- The group's rules. These are `rule` records in the `members` space, which is usually members-only, so whether they can appear publicly depends on the group's policy.
- Content from public modality spaces, such as events or photos.
- A members-only section for signed-in members.

## Parts to build

1. **Sign in as the group.** OAuth against the group host. `authManageBasic` is enough to write `about`, which includes setting `website`.
2. **Read the group.** Go through the space API, not plain repo reads (see AGENTS.md). Confirm how this works against a local group-host first.
3. **Generate the site.** Two options:
   - The AI writes a theme and layout config (colours, fonts, ordered content blocks, copy) for a fixed renderer. Easier to edit, easy to regenerate, and harder to break.
   - The AI writes the whole HTML and CSS. More freedom, but harder to maintain and to keep in sync with the group's data.

   Starting with the config approach and offering a custom CSS field as an escape hatch seems like the better first step.
4. **Store the site config.** Also two-sided:
   - As a record in the group's own `meta` space. The config then belongs to the group, moves with it if it changes hosts, and other renderers could read it. The spec allows apps to "publish modality-specific info about the group in `meta`". The catch is that no standard permission set covers a custom collection, so the session needs an individual permission, and the record needs an NSID under a domain we control.
   - In the builder's own database. Simpler, but the group doesn't own it, which cuts against the spec's portability goal.
5. **Host the site.** A static export the group can host anywhere, a hosted renderer at a subdomain, or a custom domain. group-host lets a group take a handle on its own domain, so the site and the handle could share one (for example a group whose handle is `hikers.example` with its site at `https://hikers.example`). Whether that works cleanly with group-host's handle setup is untested.
6. **Write back** the published URL to `about.website`.

## Open questions

- Who in a group gets to edit the site? Anyone whose roles allow writing `about`, or a separate role such as `web-editor`?
- How do we keep the AI from inventing facts about the group (events that don't exist, a made-up founding story)? One rule: generated copy only uses the group's own data and text the admin typed, and every change shows a preview before it goes live.
- Can a static site read a public `meta` space straight from the browser, or does it need a small server to hold the read credential? Needs testing.
- Which host to target first: a local group-host, opensocial.fyi, or both? They don't serve the same lexicon names.
- group-host can connect an AI app over MCP, acting as the member who connected it. The builder could be a set of MCP tools used from an existing chat client instead of a custom UI. Worth trying before building a UI.
- Who pays for AI generation, and how is it rate limited?

## Smallest first step

Run group-host locally, create a test group, and write a script that reads `about` and `config` and renders one static page with a join link. No AI yet. Add the AI theming layer once that works.

## Related

- [Third place group template](third-place-template.md). Its first venue site, built by hand, would show what the builder needs. The template could also become one of the builder's starting points.
