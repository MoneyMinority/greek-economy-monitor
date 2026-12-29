# Deployment

Nothing is deployed. The live site must not be changed without the owner's approval. This is a first outline; Phase 7 completes it.

Seen on moneyminority.com on 2026-12-29: WordPress, Elementor, WPML, LiteSpeed Cache.

**A. Static folder (recommended).** Upload the build to a real `/greek-economy/` directory next to WordPress. Standard WordPress rewrite rules skip files and directories that exist, and theme CSS and JavaScript do not load there. To check on staging: no page uses the same slug, LiteSpeed caching rules, WPML language redirects.

**B. Plugin with shortcode.** Shows the app inside a WordPress page. It keeps the theme's header and footer, but needs isolated CSS and exclusion from LiteSpeed's CSS/JS optimisation.
