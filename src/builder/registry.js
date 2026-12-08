/* Addresses that currently have a published page-builder page ("home" = "/"). Filled in at start-up. */
let published = new Set();
export const setPublishedPages = (slugs) => {
  published = new Set(Array.isArray(slugs) ? slugs : []);
};
export const slugOf = (pathname) => pathname.replace(/^\/+|\/+$/g, '') || 'home';
export const hasPublishedPage = (slug) => published.has(slug);
