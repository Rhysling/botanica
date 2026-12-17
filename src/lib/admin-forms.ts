import { goto } from '$app/navigation';
import type { SubmitFunction } from '$app/forms';

/**
 * For `use:enhance` on admin forms: like the default, except that a redirect (e.g. after a save
 * closes the editor) keeps the scroll position instead of jumping to the top of the list.
 */
export const keepScroll: SubmitFunction = () => {
	return async ({ result, update }) => {
		if (result.type === 'redirect') await goto(result.location, { reset: false, refreshAll: true });
		else await update();
	};
};
