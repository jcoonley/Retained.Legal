# Legal Education Section (Gated)

Defines the authenticated Legal Education experience: content model, UX, gating, and endpoints.

## Objectives
- Provide high‑quality, structured legal education content to logged‑in users.
- Enforce gating via server‑verified session.
- Keep content maintainable (markdown stored in DB or CMS; returned via API).

## UX & Pages
- `education.html` (new):
  - On load: call `/user/me`. If 401/403 → redirect to `signin.html`.
  - Fetch `/content/education` to list articles (filter by category).
  - Navigate to article view by slug → fetch `/content/education/:slug` and render markdown.
  - Progressive enhancement; accessible landmarks; keyboard navigation.

## Content Model
- Categories: Fundamentals, Templates, How‑To Guides, Compliance, Texas‑Specific.
- Article fields: id, slug, title, body_md, category, published_at, updated_at.
- Excerpts auto‑generated (first 200 chars) or separate field.

## API
- GET `/content/education?category=...` → list
- GET `/content/education/:slug` → single article
- Auth required for both.

## Authorization Rules
- Only authenticated users.
- Optional: different tiers see different categories or full text.

## Rendering
- Client renders `body_md` to HTML (marked or similar). Sanitize output (DOMPurify) if needed.
- Headings create a local TOC for accessibility.

## Acceptance Criteria
- Unauthenticated users cannot access content.
- Authenticated users can browse list and view articles.
- Article rendering is readable on mobile and desktop.
- 404 for missing slugs; friendly empty‑state for empty category.

## SEO
- Add `meta name="robots" content="noindex"` in `education.html`.
- Do not expose content via public sitemap.

## Future Enhancements
- Search within education content.
- Save favorites / recently viewed.
- Track satisfaction (thumbs up/down) without storing PII.
