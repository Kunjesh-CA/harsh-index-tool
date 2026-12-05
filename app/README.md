# Index Research Tool (Harsh Roongta edition)

Vite + TypeScript app that builds to one self-contained `dist/index.html`. The data
(Nifty 50 TRI, S&P 500 TRI, Gold, HDFC Liquid Fund) is embedded in the page, so
there are no uploads and no server calls. The only external requests are Google Fonts.

## Commands (run in this `app/` folder)

| Command | What it does |
|---|---|
| `npm install` | Install dependencies (once per machine) |
| `npm run dev` | Local dev server with live reload |
| `npm test` | Run the engine tests |
| `npm run build` | Type-check and build `dist/index.html` |

On Windows, run `npm test` from a path that starts with a capital `D:`. A lowercase `d:` makes Vitest fail to load.

## Publishing a new version

The live site is served by GitHub Pages from the repository's `docs/` folder.

1. Refresh the data, if needed: replace `data/NAV_File_Article.csv` with the new file.
   Keep the same column names: `Date`, `HDFC Liquid Index + ICRA`, `Gold`, `Nifty 50 TRI`
   and `S&P 500 TRI`. Then run `python scripts/build_data.py`. Any other columns are
   ignored, because the tool computes its own combo.
2. `npm run publish`: builds the tool and copies it to `../docs/index.html`.
3. From the repository root: `git add docs && git commit -m "Data update" && git push`.
   The site updates about a minute later.

## Where to edit things

- **Source Info text:** `src/content/source-info.ts`. Lines marked `[VERIFY]` still need checking.
- **Review pop-up:** `src/ui/shared/review-popup.ts`. You can change the delay, the share text and the storage key.
- **Header share icons** (X, LinkedIn, Instagram, WhatsApp): the markup is in `index.html` and the behaviour is in `src/ui/shared/header-share.ts`. They use the same share text as the pop-up.
- **Default date range** (30 Jun 1999 to 25 Nov 2026): `DEFAULT_RANGE_FROM` / `DEFAULT_RANGE_TO` in `src/ui/setup/setup-wizard.ts`. Dates outside the embedded data are trimmed to what the selected series actually have.
- **Default setup:** `src/main.ts` (`applyDefaultSetup`). It sets the combo name and weights, and the periods.
- **Mobile layout:** the end of `src/style.css`.
