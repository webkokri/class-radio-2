/* Address previews such as ?weather=snow, ?occasion=canada-day or ?logo=spin exist only while developing.
   The live site ignores them: it always follows the real weather, the real calendar and its own schedule. */
export const previewParam = (name) => (import.meta.env.DEV ? new URLSearchParams(window.location.search).get(name) : null);
