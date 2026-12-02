import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// Setup moved into the admin panel.
export const load: PageServerLoad = () => redirect(308, '/admin/setup');
