# Code Sketcherz — Portfolio Website

A responsive, single-page creative technology studio portfolio built with vanilla HTML, CSS and JavaScript.

## Run locally

1. Open this folder in VS Code.
2. Start the site with the Live Server extension, or run `python -m http.server 8000` in this folder.
3. Visit `http://localhost:8000`.

Opening `index.html` directly also works for basic browsing, but a local server is recommended for consistent asset loading and browser behavior.

## Main files

- `index.html` — page content, SEO metadata and structured business data.
- `css/style.css` — design tokens, component styling, responsive layouts and light/dark themes.
- `js/main.js` — section navigation, contact form, theme toggle, and interactive effects.
- `Images/` — logo and portfolio previews.
- `privacy.html`, `terms.html`, `404.html` — supporting pages.

## Site behavior

- The page uses a full-screen section deck. Header navigation and section buttons switch between Hero, Why Us, Services, Our Work, Testimonials and Contact.
- On tablet and mobile, the section navigation moves to a horizontally scrollable bottom bar.
- Light/dark mode is saved in browser storage and follows the operating-system preference when no saved choice exists.
- The contact form validates the fields and opens the visitor's email app or WhatsApp with a prefilled enquiry. It does not submit to a server.
- Native panel scrolling remains available when the optional Lenis library is not loaded.

## Before publishing

- Confirm the phone number, email address, social profile URLs and portfolio links.
- Replace placeholder or demonstration project details with approved client content.
- Keep `sitemap.xml`, `robots.txt` and the canonical URL aligned with the production domain.
