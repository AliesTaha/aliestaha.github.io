# alibytes.com

Personal writing, technical articles, and a WHOOP dashboard. Built with Jekyll on GitHub Pages.

## Writing

All articles live in one place:

- `blogs/personal/`: personal writing in the journal style.
- `blogs/technical/`: technical metadata and permanent URLs. The full articles are in `_includes/writing/`.

Create a file such as `blogs/personal/on-purpose.md`:

```md
---
layout: post
title: "On Purpose"
description: "This is my current purpose. Hill-climb"
date: 2026-10-04
category: personal
permalink: /writing/on-purpose/
---

Your writing here. Keep crossed-out words with <del>hours</del>.
```

Soul shows the description under each title and renders the full Markdown inline. The last part of the permalink gives each post a shareable link such as `/#soul/on-purpose`. The original `/writing/on-purpose/` page remains available for bookmarks and RSS.

Use `category: technical` for technical writing. For an external article, use `layout: external` and add `external_url` and `external_source`. The homepage, RSS feed, and sitemap use these files automatically, sorted by date. Add `published: false` to keep a draft off the site.

### Native technical writing

Mind loads one article at a time into the center column. The timeline and training calendar open the same reader, with shareable links such as `/#mind/turboquant`. The standalone `/writing/turboquant/` page works without JavaScript and supplies the article HTML to the reader. Keep each permalink slug unique.

Use title case for Mind. Each title links directly to the complete article. Off-site sources open in a new tab.

Use `layout: technical`, `category: technical`, a title, date, description, byline, estimated minutes, and a stable `/writing/.../` permalink. Write new Markdown directly below the front matter. Existing imports use `manuscript: writing/name.html` instead. Edit those files directly, keeping the Liquid raw tags around the HTML so code samples remain literal. No importer runs at build time.

Use `source_url` and `source_name` for attribution. Keep `external_url` for link-only posts. Use `related_url` and `related_title` for a companion edition. Secondary editions live in `editions/` and are linked from their primary articles. Only long-form writing belongs in Mind.

Keep media under `assets/writing/`. Link a preview image to the full file with `<a class="enlarge" href="...">`. Use relative site-root paths. All article content works without JavaScript. The script adds figure zoom, heading navigation, reading progress and code copying.

For illustrations, choose a `data-ink` treatment on the preview link or its `.plate-art` panel. Use `sketch` for drawings and `plot` for white-backed charts. Leave photos in color. When color separates groups, use one of the `cuts` in `_includes/figure-ink.svg`: each gives red, green, blue and yellow its own tone or hatch. If neither can keep the groups apart, or the text names a color, keep the color and set `data-diagram` instead. Add `data-fine` to a diagram whose lettering is too small to read on a phone. It shows “Tap to enlarge” there. Use HTML for code and data that readers need to copy. Check the interior of each illustration as well as its edges in both the inline reader and zoom view.

Build with `bundle exec jekyll build`, then run `python3 scripts/check_writing.py`. The check covers generated local links, assets, unique IDs, XML and reader page counts. Verify coauthor credit and republication rights before deploying company editions.

`redirects/` preserves old links. It contains no articles.

### Link previews

Run `python3 scripts/link_previews.py [slug ...]` after adding a post or changing a title. It draws `assets/og/<slug>.png` from the post's engraving and title. Describe the engraving in `_data/previews.yml` for the alt text. Posts missing from that file use `assets/og.png`.

## Preview

```sh
bundle install
bundle exec jekyll serve
```

The static site is generated in the ignored `_site/` folder. Dependencies stay in the ignored `vendor/` folder.

After replacing artwork in `assets/images/`, run `sh scripts/mobile-assets.sh` with libwebp and Ruby installed. This refreshes the smaller phone assets and renders the Strength illustrations with transparent backgrounds in both sizes.

## Health

The browser reads WHOOP measurements from `assets/data/health.json` and Hevy workout totals from `assets/data/lifting.json`. The Mac updater runs independently of Codex. See [HEALTH.md](HEALTH.md) for its commands.

For a lightweight checkout without the site's image and data history:

```sh
git clone --depth 1 --single-branch https://github.com/AliesTaha/aliestaha.github.io.git
```
