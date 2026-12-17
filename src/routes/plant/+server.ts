import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

// Old /plant with no slug -> the plant list.
export const GET: RequestHandler = () => redirect(301, '/plants');
