// /tina-island/[name]: renders one click-to-edit region for the editor on each keystroke. astro.config.mjs adds
// this route only when the editor runs (TINA_EDIT=1), so the published site stays all static pages.
import type { APIRoute } from 'astro';
import { experimental_createIslandRoute } from '@tinacms/astro/experimental';
import { islands } from './islands';

export const prerender = false;
export const ALL: APIRoute = experimental_createIslandRoute(islands);
