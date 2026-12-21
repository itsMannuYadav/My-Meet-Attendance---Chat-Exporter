/**
 * Everything that depends on where the site is hosted and who runs it. Null means "not decided yet":
 * the site then leaves the item out or explains the alternative, and never shows an invented value.
 */
export interface SiteConfig {
  /** Public address, e.g. "https://my-meet.example". Needed for the sitemap, canonical links and social previews. */
  url: string | null;
  /** Contact address or page, e.g. "mailto:…" or "https://…", with the text to show for it. */
  contact: { href: string; label: string } | null;
  /** Store listings, once they are published. Until then "Get the Extension" leads to the install guide. */
  stores: { chrome: string | null; edge: string | null };
  /** Name for the copyright line. */
  owner: string;
}

export const site: SiteConfig = {
  url: process.env.SITE_URL?.replace(/\/$/, '') || null,
  contact: null,
  stores: { chrome: null, edge: null },
  owner: 'My Meet',
};

export const PRODUCT = 'My Meet Attendance & Chat Exporter';
export const TAGLINE = 'Every message. Every participant. One organised meeting record.';
/** Where every "Get the Extension" button goes. */
export const installHref = site.stores.chrome ?? './docs.html#install';
