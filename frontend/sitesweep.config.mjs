// sitesweep config, written by `sitesweep init`.
// Anything left out here uses sitesweep's defaults (three devices, Google's thresholds, ...).
// node_modules/sitesweep/examples/bstore.config.mjs documents every field, with the reasoning.
export default {
  brand: { site: "BStore", title: "BStore - every page, every metric", label: "BStore sweep", click: "Switch to button" },

  // Measured as it is served: nothing is built or started.
  site: { origin: "http://localhost:4173" },

  pages: { source: 'sitemap', sitemap: "http://localhost:4173/sitemap.xml" },

  // Found like a screen reader would: a button whose accessible name matches this pattern.
  journey: { click: { role: 'button', namePattern: "Switch to", flags: 'i' } },

  // Laravel answers at most 60 API requests a minute (AppServiceProvider), so stay under that.
  budgets: { rateLimitPerMinute: 60, apiPathPrefix: '/api/' },
}
