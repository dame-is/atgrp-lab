# atgrp-lab

Experiments with [Atmosphere Groups](https://www.atmospheregroups.org) and
atproto's permissioned spaces. Each experiment lives in its own folder under
`experiments/`, with its own README, dependencies and deploy setup. You can run,
fork or deploy one without the others.

| Experiment | What it is |
| --- | --- |
| [`experiments/commons`](experiments/commons) | An online space for a café's regulars: chat channels, events, a member directory, and an admin panel for the staff. |

## Adding an experiment

Make a folder under `experiments/` that holds everything the experiment needs:
its code, lexicons, a README that says how to run it, and, if it gets deployed,
a Dockerfile or similar that builds from that folder alone. Nothing at the root
is shared yet. If two experiments end up needing the same code, it can move to a
`packages/` folder then.

The local test network in `experiments/commons/dev` (Bluesky's group-host, a
reference PDS and PLC, test accounts) is the easiest starting point for a new
experiment. Copy it until there's a second user worth sharing it with.
