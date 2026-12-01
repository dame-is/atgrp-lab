# Smaller sparks

Short ideas that came up while writing the first two idea files. These are suggestions from Claude, not yet vetted. Promote one to its own file if it starts to look worth building.

- **Embeddable join button.** A small script any website can include. It shows a group's name and avatar and runs `org.atgrp.requestJoin` after the visitor signs in. Both the [site builder](group-site-builder.md) and the [coffee shop group](coffee-shop-group.md) need one.
- **Group inspector.** Paste a handle and see the group's `about`, `config`, roles and space index (whatever the viewer is allowed to read), plus which lexicon namespace its host serves. Useful for debugging and for learning the spec.
- **Printable invite cards.** Generate a card or table tent with a QR code that leads into a group's join flow. A small piece of the room-to-group bridge.
- **Group directory.** `org.atgrp.declaration` records sit in groups' public repos, so a firehose or Jetstream consumer could collect them and list groups that chose to be discoverable. Check how many declarations exist on the network before building.
- **Events space demo.** A group space of type `community.lexicon.calendar.events` holding events and RSVPs, read by a simple calendar page. A small end-to-end test of modality spaces.
