# OC LOCO Cap Configurator

A 3D product page and side-embroidery configurator for the **Classic Snapback Hat**. Customers rotate a real 3D cap, then choose a design for the left side, the right side, or both, with a live preview and live pricing.

**Live demo:** https://oc-loco-builder.vercel.app

Built as a self-contained front-end that a Shopify theme (or any host page) embeds and talks to through a small event API.

## Features

- **Interactive 3D hero**: drag to rotate and tilt, or use the thumbnails (front, back, side) and arrows.
- **Side embroidery modal**: left and right side designs are projected onto the real cap surface and update live.
- **Two modal layouts** from the design mockups: text options (A) and image tiles (B).
- **Live pricing**: base price plus a per-side add-on, with an itemised summary.
- **Apple-style UI**: Inter, black and white, spring motion, responsive down to phone width.
- **Accessible controls**: options are native radio inputs (arrow keys, focus rings, screen readers), `Esc` closes the modal, and `prefers-reduced-motion` is respected.
- **Host-friendly**: configured through `window.OC_LOCO_CONFIG`, reports back through DOM events. No cart code lives in the app.

## Tech stack

| Concern | Choice |
| --- | --- |
| UI | React 19, Vite |
| 3D | Three.js (GLTF + Draco, decal projection, one shared canvas) |
| Animation | GSAP (3D camera, intro, price count-up), Framer Motion (UI transitions, shared selection ring) |
| Type | Inter (self-hosted via Fontsource) |
| Hosting | Vercel (static) |

## Getting started

Requires Node 20 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/
npm run preview    # serve the production build locally
```

Development URL parameters:

| Parameter | Effect |
| --- | --- |
| `?screen=A` / `?screen=B` | Open modal A (text) or B (tiles) on load |
| `?variant=tiles` | Make the **Add** button open modal B instead of A |

A black **Debug view** bar at the top switches between the three mockup screens (Product page, Modal A, Modal B). Turn it off for production with `debug: false`.

## Integrating with a host page (Shopify)

Optional configuration, set before the bundle loads:

```js
window.OC_LOCO_CONFIG = {
  productName: 'Classic Snapback Hat',
  basePrice: 59,
  sidePrice: 10,                      // added per customised side
  variant: 'text',                    // modal the Add button opens: 'text' (A) or 'tiles' (B)
  debug: false,                       // hide the mockup switcher
  initial: { left: 'none', right: 'none' }
}
```

Events emitted on `window`:

```js
// Customer applied side selections in the modal
window.addEventListener('oc-loco:apply-selections', (e) => {
  const { price, left, right, properties } = e.detail
  // properties → { 'Left side': 'Serape Flag', 'Right side': 'Anaheim' }
})

// Customer pressed "Add to cart" on the product page
window.addEventListener('oc-loco:add-to-cart', (e) => {
  const { price, properties } = e.detail
  // POST /cart/add.js with `properties` as line-item properties
})

// Modal closed (Close button, backdrop, or Esc)
window.addEventListener('oc-loco:close', () => {})
```

Option ids (`none`, `hecho`, `serape`, `oranges` on the left; `none`, `orange`, `anaheim`, `santaana`, `buenapark`, `fullerton` on the right) are stable and can be mapped to Shopify variants or SKUs.

## Project structure

```
public/
  cap.glb            Draco-compressed cap model
  draco/             Draco decoder (loaded at runtime)
  favicon.svg
src/
  CapViewer.jsx      One canvas, one model, one viewport per [data-angle] element
  App.jsx            Product page, modal A/B, debug bar, host events
  emblems.js         Placeholder artwork for the side designs and the front logo
  styles.css         All styling
  main.jsx           Entry; waits for fonts before first paint
vercel.json          Cache and security headers
.github/workflows/   CI: install and build on every push and pull request
```

### How the viewer works

`CapViewer` renders every 3D view into **one** WebGL canvas. Any DOM element with a `data-angle` attribute (`front`, `back`, `left`, `right`, or `hero` for the draggable one) becomes a viewport: its on-screen rectangle is read each frame and the shared model is drawn into it. Layout (stacked, side by side, thumbnails, scrolling) is therefore plain CSS, and the camera is fitted automatically to the cap's current angle.

Side designs are **decals** raycast onto the crown mesh, so they follow its curvature. The model must contain the materials `Cap Main`, `Brim` and `Topstitch` (it logs an error and shows a fallback message otherwise).

## Replacing artwork and the model

- **Side designs**: `src/emblems.js` draws placeholder vector art. Replace the `EMBLEMS` entries (or load PNG/SVG embroidery renders into a canvas) and keep the ids stable.
- **Front logo**: `frontCanvas()` in the same file.
- **Cap model**: swap `public/cap.glb`. If it is Draco-compressed the decoder in `public/draco/` is already wired up. Keep the material names above and a front-facing +Z, up +Y orientation.
- **Cap colour**: `tint` in `src/App.jsx` (`CONFIG.tint`).

## Deployment

The app is a static Vite build; `vercel.json` adds long-lived caching for the model and decoder and basic security headers.

```bash
vercel          # preview
vercel --prod   # production
```

`base: './'` in `vite.config.js` keeps `cap.glb` and `draco/` resolving next to the page wherever it is served from (a subpath, a CDN, or Shopify theme assets).

## Known limitations and next steps

- Side designs are placeholder artwork until the real embroidery files are supplied.
- No crown colour options (the mockups define none).
- The app reports selections through events only; the Shopify `/cart/add.js` call and variant mapping belong to the theme.
- The model is fairly low-poly and has no fabric texture; a higher-detail GLB would improve realism.
- Decal sizes and heights are tuned for this model and may need adjusting if it is replaced.

---

## Author & maintainer

**Enis Gjini** — Full-Stack Engineer & founder of [ANEN Builds](https://anenbuilds.com)  
Kosovo · Available worldwide

I build software for products that don't fit into templates — real-time 3D configurators, custom commerce platforms, business software and AI-powered tools — from the first interface to the infrastructure behind it.

**OC LOCO Cap Configurator** is part of my project portfolio. It is built with React, Three.js, Vite. See [AUTHOR.md](AUTHOR.md) for my full profile.

[GitHub](https://github.com/enisgjinii) · [Portfolio](https://enis-gjini.framer.website/) · [ANEN Builds](https://anenbuilds.com) · [LinkedIn](https://linkedin.com/in/enisgjinii) · [hello@enis.dev](mailto:hello@enis.dev)
