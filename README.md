# Convex: TV audience time series

Clickable demo of a TV audience explorer, rebuilt from the "Convex - Time Series Analysis" design in the Time Blocking style. Fictional stations, programs, audience sizes and numbers.

- Introduction: https://yonaa.github.io/convex-ts/
- Demo: https://yonaa.github.io/convex-ts/demo/
- Single self-contained page: `demo/index.html` (vanilla JS, SVG charts, state in localStorage)
- Source: `src/` (head, TB base CSS, convex CSS, embedded fonts, seeded data library, app); `./build.sh` builds `demo/index.html`
- Test: `node smoke.js` (jsdom; set `JSDOM_PATH` if jsdom lives elsewhere)

## What changed from the design

1. Real y-axis scale and unit for TVR, share and viewers (no "xxxx").
2. Time axes always run forward; minute view follows the program air time.
3. Fictional stations and programs; initials avatar instead of a photo.
4. Summary is generated from the chart, starts with the leading figure, and slides over the right side of the chart; closed by default, Escape closes it.
5. Name tags at the line ends are spaced so they never overlap; a tag highlights its line, its arrow opens the next level.
6. One highlighted line, the rest grey; single-colour program line; gain and loss as two neutral hues with a key.
7. Hover and keyboard tooltip, empty state for an empty filter, loading skeleton, CB legend, filter counts with clear-all, phone layout with a filter drawer.
8. Station, Category and Program lists take one tick each: it highlights a line, or switches what is open.
9. No hidden leftover frames: only the screens that are used.

claude.ai artifact: https://claude.ai/artifact/KxWsAexDmNamMMtt1oNZMA (slug 9984cee3-11e2-44e5-abda-490a3348a179). Republish demo/index.html there after every push.

## Spacing

Comfort or Compact, in the account menu. Compact is the default with a mouse on a wide window; touch screens start on Comfort and phones always use it.
