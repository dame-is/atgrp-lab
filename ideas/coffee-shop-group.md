# Coffee shop group

Status: idea. The shop isn't named in this repo yet. Decide whether to name it publicly before approaching the owners (see "Before the pitch").

## The idea

Build a custom Atmosphere Group and website for a local coffee shop, as an online counterpart to the physical space where regulars already gather. Then show the working demo to the owners and ask whether they'd like to use it to help regulars and staff connect, keep each other informed, and build community.

A note on terms: Ray Oldenburg's *The Great Good Place* (1989) calls these spots "third places" (the first being home, the second work). "Third space" is also in common use, though it has a separate meaning in Homi Bhabha's cultural theory. Either works in conversation; "third place" is the term to search for if you want the research behind it.

## What it could include

A raw list, not prioritized:

- A public page with hours, address, a menu link and what's on this week.
- An events space for open mics, chess nights, book clubs and art openings. The spec's own example of a modality space is `community.lexicon.calendar.events`, so events are a natural first space.
- A community board: the online version of the cork board by the door, for flyers, lost and found, and "looking for a bandmate" notes.
- Smaller groups that already exist informally among regulars (the morning laptop crowd, a knitting circle) could become their own groups and link back to the shop.
- The art on the walls, with links to the artists.
- Roles that match the room, such as `staff`, `regular` and the default `member`.

## Getting from the room to the group

Joining has to start in the shop. Options:

- A QR code or NFC tag at the counter or on table cards that opens the join flow.
- Baristas sending invites to people they already know.
- Join policy: `open` is the least work for staff; `approval` gives more control but means someone has to review requests.

## Things to be careful about

- **Location privacy.** A member list for one specific café tells anyone who can read it where those people spend their mornings. Keep the `members` space members-only, and skip any "who's here now" check-in feature unless it's opt-in and expires quickly.
- **Staff workload.** Join approvals and moderation land on somebody. If the tool adds chores for baristas during a rush, it'll get dropped. Work out who moderates before launch.
- **Who owns the group.** The business, the regulars, or both? The spec leaves governance to each group. Groups can move between hosts with their members and data, so if the shop changes hands or closes, the community could keep its group. That may be one of the stronger parts of the pitch.
- **Existing channels.** The shop probably already has Instagram, a Google Maps listing, maybe a mailing list. The pitch needs to say plainly what this does that those don't, and how much time it would cost the owners each week.
- **Accounts.** Customers need an atproto account to join. Anyone on Bluesky already has one; everyone else needs to make one. That's friction worth testing with a few regulars before the pitch.
- **Hosting.** A café won't run a Rust server. Someone has to host the group (self-hosted group-host or a hosted option like opensocial.fyi), and that someone carries responsibility for keys and backups.
- **Beta spec.** Parts may change under a live community. Tell the owners.

## Before the pitch

- Keep the demo private or unlisted. Don't create a public group under the shop's name, or publish a site using its name or logo, until the owners agree.
- Don't commit real customers' or staff names, handles or photos to this repo.
- Use the shop's real hours and address in the demo, and fill events with clearly labeled sample entries.

## The pitch itself

- Start with questions before showing features. What do regulars already do together? What's hard to get across today (closures, schedule changes, events)?
- Show a working demo on a phone.
- Make the ask small: try it for one recurring event for a month.

## Open questions

- Which shop, and is it fine to name it in a public repo?
- What do the owners care about most: foot traffic, community, less time on social media, something else?
- What would make this feel worth it after three months, from the owners' side and from the regulars'?

## Related

- [Group site builder](group-site-builder.md). Building this site by hand first would show what a builder needs to handle.
