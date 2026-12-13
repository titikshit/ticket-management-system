# Assumptions

Gaps filled with a reasonable default. Newest on top.

## 2026-12-13 — Browsing requires an account

- **Status:** active
- **Assumption:** Guests see a sign-in call to action on `/` instead of the event feed, because every events endpoint is protected in the PDF.
- **Because:** `GET /api/events` and `/search` require a bearer token, and the phase forbids backend changes.
- **Impact if wrong:** If public browsing is wanted, the API needs a public read path and the home page swaps its guest block for the feed.


## YYYY-MM-DD — Title

- **Status:** active | superseded
- **Assumption:** what we assumed
- **Because:** the reason or evidence
- **Impact if wrong:** what breaks or changes
