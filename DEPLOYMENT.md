# Deployment

Live at https://moneyminority.com/greek-economy/ since 2026-12-29, as option A, uploaded by hand. The live site changes only when the owner does it or explicitly approves it.

Checked from outside on 2026-12-29: moneyminority.com runs WordPress on Hostinger (LiteSpeed) behind Cloudflare, with Elementor, WPML and LiteSpeed Cache. Before the upload `/greek-economy/` was free: it answered 404, and no page in the sitemap used it.

## The package

`npm run build` in `web/` writes `web/dist/`: static files for `/greek-economy/`, about 10 MB. There is no PHP and no database. It contains:

- `index.html` for the overview and a folder with an `index.html` for every tab and indicator, already rendered as text (`web/prerender.mjs`), so search engines and readers without JavaScript see the latest values
- `assets/`: scripts, styles, fonts and data. Names change with the content
- `og-image.png`: picture for shared links
- `sitemap.xml`: all the addresses, for search engines
- `.htaccess`: caching rules for this folder only

Every successful run of **Update data** on GitHub also keeps the package: open the run, section **Artifacts**, `website`. It is a zip with one folder, `greek-economy`.

For another folder: `BASE_PATH=/other/ npm run build`. Change the canonical, `og:url` and `og:image` addresses in `web/index.html` too.

## A. Static folder next to WordPress (recommended)

1. Take a backup in hPanel.
2. hPanel, **Websites**, **Manage site**, **File Manager**, folder `public_html` (the one with `wp-config.php`). For the first upload, check that there is no `greek-economy` folder yet.
3. Upload the zip there, right-click it, **Extract to**, **Here**. The result must be `public_html/greek-economy/index.html`.
4. Delete the zip.
5. Do the checks below. Then link the page from the WordPress menu, which is also how search engines find it.

**Update:** upload the new zip and choose **Extract to**, **Here, replacing existing files**. Older files in `assets/` can stay for a few days, for visitors who still have the page open.

**Undo:** delete or rename `public_html/greek-economy`. WordPress is not touched by any of these steps.

### Checks after the upload

- `https://moneyminority.com/greek-economy/` opens; without the last slash it redirects to the same `https` address
- `/greek-economy/unemployment-rate/#DE-IT`, and the old `/greek-economy/#unemployment-rate/DE-IT`, open unemployment with Germany and Italy
- The page opens on a phone, and an image and a CSV download work
- The home page, an article and `/en/` work as before
- The response of `/greek-economy/` has `Cache-Control: no-cache`

## B. Plugin with a shortcode

For when the page must have the WordPress header, menu and footer. Not built yet.

The files go to a folder as in A, under another name, for example `/data-lab-app/`, built with that `BASE_PATH`. A small plugin adds the shortcode `[greek_economy_monitor]`, which prints an `<iframe>` of that folder and adjusts its height. A normal WordPress page with the slug `greek-economy` holds the shortcode. The frame keeps the two sets of CSS and JavaScript apart.

| | A | B |
|---|---|---|
| WordPress menu and footer | No, own header with links to the site | Yes |
| Speed | Only its own files | Also loads theme, Elementor, ads and analytics |
| Search engines | The text belongs to the page | The text belongs to the frame, so the page needs its own introduction |
| Shared links to one indicator | Work | Need extra code to pass the address into the frame |
| Can break with a theme or plugin update | No | Yes |

A and B cannot both use `/greek-economy/`: a real folder hides the WordPress page with the same slug.

## Conflicts with WordPress

| Area | A | B |
|---|---|---|
| Routing | The standard WordPress rules skip files and folders that exist. Never create a WordPress page with the slug `greek-economy`. Every view is a real file in its own folder, so nothing below the folder needs a rewrite rule | A normal page |
| Languages (WPML) | Does not run for the folder. The page exists in Greek only | Exclude the page from translation, or WPML may offer an empty English one |
| CSS and JavaScript | The theme and plugins do not load | Separated by the frame. Exclude the plugin's script from LiteSpeed's "JS Combine" and "JS Defer" |
| LiteSpeed Cache | Caches WordPress pages only | Purge the page after changing the shortcode |
| Cloudflare | Does not cache HTML on this site today. Keeps `assets/` for long, which is safe because names change. If a rule "Cache everything" is ever added, exclude `/greek-economy/` | Same |
| Security plugins | May block JSON or unknown folders. Our data are inside `.js` files, so this is not expected | May block frames |
| Analytics and ads | Own code for Google Analytics, only after the reader agrees (below). AdSense does not run here | They run on the page around the frame |

## New data on the live page

The owner approved automatic publishing of new data on 2026-12-29. The whole path was tested the same day: a data update reached the live page without any manual step.

1. **Update data** runs every day and commits the data to `main`.
2. If it succeeded, **Publish website** (`.github/workflows/publish.yml`) tests and builds the site with that data and puts the result in the branch `site`.
3. Hostinger copies the branch `site` to `public_html/greek-economy`.

If the update, a test or the build fails, the live page keeps its last version.

**Changes to the website code do not go live by themselves.** The build uses the code of `web/` at the commit written in `.github/website-version`. After the owner approves a new version, write its commit there and run **Publish website** by hand:

```bash
git rev-parse HEAD > .github/website-version
git commit -m "Approve website version" .github/website-version && git push
```

**Settings in hPanel** (**Advanced**, **Git**): branch `site`, source directory `./`, root directory `public_html/greek-economy`.
**Warning:** Hostinger deletes files that are not in the repository. The root directory must never be `public_html`, because WordPress itself would be deleted.

**To stop it:** disconnect the repository in hPanel, or disable **Publish website** on GitHub. Uploading by hand still works.

## Visits

The page uses the Google Analytics property of moneyminority.com, so its visits appear next to those of the site, under paths that start with `/greek-economy/`. The code is `web/src/lib/visits.ts` and the question to the reader `web/src/components/Consent.tsx`.

- Nothing loads from Google before the reader agrees. Both answers are kept for 180 days, and "Cookies" in the footer changes them. Advertising storage stays denied.
- It works only on `moneyminority.com`, not in previews, tests or local copies.
- Page views come from the property's setting **Page changes based on browser history events**. If somebody turns it off, only the first page of every visit is counted.
- Events: `chart_image`, `chart_csv`, `chart_link`, `compare_country`, `household_choice`, with the parameters `indicator`, `country` and `choice`. The parameters appear in reports after they are registered in Analytics as custom dimensions (scope: event).

## What was tested

On 2026-12-29, on a local Apache server with the standard WordPress rewrite rules: the folder is served without reaching WordPress, the missing slash redirects, caching headers are as intended, and overview, indicator with four countries, all charts and phone width open without errors or requests to other sites. After the upload the same day: the page, a shared link with two countries, caching headers and the missing slash work on the live site, and the home page, `/en/`, an article and the newsletter page open as before.

Sources: [Hostinger Git](https://www.hostinger.com/support/1583302-how-to-deploy-a-git-repository-in-hostinger/), [Hostinger archives](https://www.hostinger.com/support/1583613-how-to-extract-archives-using-the-file-manager-in-hostinger/).
