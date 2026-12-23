# Ahnaf Shahriar — Portfolio

**Four Rooms, One Desk.** A premium matte editorial portfolio for Ahnaf Shahriar — Humanities student at Notre Dame College, Dhaka; designer; builder of AI-assisted tools; founder of Goods 4U.

The four rooms: **The Study** (HSC 2028 Humanities), **The Studio** (college design), **The Lab** (AI agents & automation), **The Shop** (Goods 4U).

## Design

- Dark matte charcoal theme (`#121212`) with a warm bone light-mode toggle, stored in `localStorage`
- Muted clay accent (`#B65C38`), used sparingly — no gradients, glass, glow or neon
- Fraunces (display serif) + Archivo (name/UI) + IBM Plex Mono (labels) + Noto Serif/Sans Bengali
- Central matte 3D sculpture: a corridor of stepped arches built in code with Three.js (`roughness: 1`, `metalness: 0`), tilting gently with the mouse and opening on scroll via GSAP ScrollTrigger + Lenis
- Index-style project list with a sticky preview, asymmetric editorial layout, semantic HTML, keyboard focus states, `prefers-reduced-motion` support, static arch fallback if WebGL is unavailable

## Run locally

Any static server works, for example:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Deploy

Static site — publish the repository root with GitHub Pages (Settings → Pages → Deploy from branch → `main` / root). All paths are relative.

## Structure

```
index.html      content and structure
styles.css      matte editorial design system (dark + light)
app.js          theme toggle, smooth scroll, reveals, Three.js corridor
assets/         portrait photo (WebP + JPG)
```
