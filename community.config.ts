// What makes this copy of the app one community's. A fork for another
// community or group changes these, and the lexicon namespace (see the
// README's "Forking it").

export const community = {
  /** Shown in the app's header and used as the test group's display name. */
  name: 'The Corner Café',
  /** One or two sentences about the community, for the test group. */
  description: 'The regulars of the corner café, online between cups.',
  /** ISO 3166 country code, which event locations (community.lexicon.location.address) require. */
  country: 'US',
  /** The test group's handle on the local network: <devHandle>.groups.test */
  devHandle: 'corner',
  /** The chat channels the setup page offers to create. */
  channels: [
    { id: 'general', name: 'general', description: 'Anything and everything.' },
    { id: 'intros', name: 'introductions', description: 'New here? Say hello.' },
    {
      id: 'announcements',
      name: 'announcements',
      description: 'News from the shop. Only admins post here.',
      adminsOnly: true
    }
  ]
};
