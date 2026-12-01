# Third place group template

Status: idea

## The idea

A reusable template for an Atmosphere Group and website for a coffee shop, brewery, or any neighborhood spot where regulars already gather. It gives the physical space an online counterpart run by the people who use it.

The first version gets built as a demo for one local shop and shown to its owners, with the question: would you use this to help your regulars and staff connect, keep each other informed, and build community? That shop stays unnamed in this repo. The template itself is meant to work for most any venue.

A note on terms: Ray Oldenburg's *The Great Good Place* (1989) calls these spots "third places" (the first being home, the second work). "Third space" is also in common use, though it means something different in Homi Bhabha's cultural theory. "Third place" is the term to search for if you want the research behind it.

## What's shared and what each venue sets

The template defines the parts that stay the same from venue to venue:

- the spaces and their access policies
- the roles
- the site layout
- the join flow

Each venue then sets its own:

- name, hours, address, menu or tap list link, logo and colours
- join policy
- which feature modules are turned on

The repo ships with a fictional sample venue for demos and tests. Real venue data stays out of the repo (see AGENTS.md).

## Feature modules

A raw list, not prioritized. Each venue turns on what it wants.

- **Public page.** Hours, address, menu or tap list link, and what's on this week.
- **Events.** Open mics, trivia, chess nights, book clubs, art openings, release days. The spec's own example of a modality space is `community.lexicon.calendar.events`, so events are a natural first module.
- **Community board.** The online version of the cork board by the door, for flyers, lost and found, and "looking for a bandmate" notes.
- **Sub-groups.** Clusters that already exist informally (the morning laptop crowd, a knitting circle, a running club that ends at the brewery) can become their own groups and link back to the venue's group.
- **Art on the walls.** The current show, with links to the artists.
- **Brewery extras.** Tap list and food truck schedule. Alcohol marketing rules vary by place, so check whether a brewery's site or events need an age notice.
- **Roles.** Something like `staff`, `regular` and the default `member`, adjustable per venue.

## Keeping the member list private

A group can have members without the public seeing who they are. Here's what the spec and the atproto spaces proposal say, and where the gaps are:

- **The member list is private by default.** `membership` and `confirmation` records live in the `members` space. Space policies have a `publicRead` flag that defaults to `false`, and the spec says the `members` space is "usually readable only by members". In group-host, the member list and member count are only shown to callers who can read the `members` space.
- **Members can see each other.** The default `member` role can read the `members` space, so every member can see the full list. Hiding members from each other is a different setup that the spec doesn't describe. The policy format would allow it (separate `read` and `write` flags per role), but that's untested and may break apps that check roles by reading the `members` space.
- **Posting in a public space reveals you.** If a space is publicly readable, anyone can get a credential for it and call `com.atproto.space.listWriters`, which lists every account that has written to it. Only members can write to group spaces, so a member who posts or RSVPs in a public space is visibly a member. The proposal notes this directly: "even if a member list isn't published, members that have written to the space can still be enumerated through the writer set." Members who only read, or only write in private spaces, don't show up.
- **Private means access control, not encryption.** The proposal says spaces "provide access control, not confidentiality" and aren't end-to-end encrypted. Whoever runs the group host, members' PDSes, and any app a member or admin authorizes can read the data they handle. And any member can screenshot the list.

What that means for the template:

- Public content (hours, announcements, the events calendar) goes in a public space, written only by the group account, which staff post to through a group session. Its writer set then shows only the group.
- Anything members write (RSVPs, board posts, replies) goes in members-only spaces.
- Leave out "who's here now" check-ins, or make them opt-in, members-only and quick to expire. A member list for one café already tells readers where those people spend their mornings.
- Don't show member names, counts or avatars on the public site unless the venue and its members choose that.

## Getting from the room to the group

Joining has to start in the venue. Options:

- A QR code or NFC tag at the counter or on table cards that opens the join flow.
- Staff sending invites to regulars they already know.
- Join policy: `open` is the least work for staff. `approval` gives more control but means someone has to review requests.

## Things to be careful about

- **Staff workload.** Join approvals and moderation land on somebody. If the tool adds chores during a rush, it'll get dropped. Work out who moderates before launch.
- **Who owns the group.** The business, the regulars, or both? The spec leaves governance to each group. Groups can move between hosts with their members and data, so if a venue changes hands or closes, the community could keep its group. That may be one of the stronger parts of the pitch.
- **Existing channels.** Most venues already have Instagram, a Google Maps listing, maybe a mailing list. The pitch needs to say plainly what this does that those don't, and how much time it would cost each week.
- **Accounts.** Customers need an atproto account to join. Anyone on Bluesky already has one; everyone else needs to make one. That's friction worth testing with a few regulars before a pitch.
- **Hosting.** A café or brewery won't run a Rust server. Someone has to host the group (self-hosted group-host or a hosted option like opensocial.fyi), and that someone carries responsibility for keys and backups.
- **Beta spec.** Parts may change under a live community. Tell the owners.

## Before a pitch

- Keep the demo private or unlisted. Don't create a public group under a venue's name, or publish a site with its name or logo, until the owners agree.
- Use the venue's real hours and address in the private demo, and fill events with clearly labeled sample entries.
- Keep real venue details, customers' and staff names, handles and photos out of this repo.

## The pitch

- Start with questions before showing features. What do regulars already do together? What's hard to get across today (closures, schedule changes, events)?
- Show a working demo on a phone.
- Make the ask small: try it for one recurring event for a month.

## Open questions

- What do owners care about most: foot traffic, community, less time on social media, something else? Probably different for a café and a brewery.
- What would make this feel worth it after three months, from the owners' side and from the regulars'?
- How much of the venue setup can the [group site builder](group-site-builder.md) handle, so a new venue doesn't need a developer?

## Related

- [Group site builder](group-site-builder.md). Building the first venue's site by hand would show what the builder needs to handle, and the template could become one of the builder's starting points.
