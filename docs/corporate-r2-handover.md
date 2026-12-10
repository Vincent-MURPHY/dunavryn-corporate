# Corporate R2 integration handover

This workstream is limited to the corporate website. It does not change ATS
Core, customer administration, email delivery or private-production
infrastructure.

## Immutable artifact

Build the image from the repository `Dockerfile` once, then select the
deployment mode with runtime environment variables. Do not rebuild the site
to change a destination:

| Variable | Required value |
| --- | --- |
| `DUNAVRYN_ENVIRONMENT` | `sandbox`, `private-production`, or `public-production` |
| `DUNAVRYN_SITE_ORIGIN` | HTTPS origin serving this instance |
| `DUNAVRYN_REGISTRATION_ORIGIN` | HTTPS origin for the customer registration service |
| `DUNAVRYN_DEVELOPER_ORIGIN` | HTTPS developer registration and sign-in origin |
| `DUNAVRYN_API_ORIGIN` | HTTPS developer API origin |
| `DUNAVRYN_ALLOWED_HOSTS` | Optional comma-separated host allowlist; defaults to the site origin host |

`DUNAVRYN_CLIENT_REGISTRATION_ORIGIN` is optional. Sandbox must leave it
unset so the browser uses the same-origin gateway. Private and Public
Production default to the configured registration origin. If set, it must
match `DUNAVRYN_REGISTRATION_ORIGIN`.

The checked-in `assets/runtime-config.js` fallback is for the public
GitHub Pages host (`CNAME` is `dunavryn.com` and `.nojekyll` is present).
It contains only the approved public registration service origin. The
Cloud Run handler replaces it at request time for Sandbox, Private
Production, and other configured Public Production instances.

The process validates every origin before serving requests. Origins must be
HTTPS origins without paths, queries or fragments. Public Production also
requires the canonical Production site, developer and API origins. Sandbox
cannot use those Production developer/API origins.

## Environment behavior

- **Sandbox**: the generated client configuration uses the same-origin
  registration gateway; the upstream is selected only by the server runtime
  configuration. Responses send `X-Robots-Tag: noindex, nofollow` and
  `/robots.txt` disallows crawling.
- **Private Production**: the same artifact can use private service origins
  without changing the HTML bundle. The site remains non-indexable by default.
- **Public Production**: the site origin is `https://dunavryn.com`, the
  developer origin is `https://developers.dunavryn.com`, and the API origin is
  `https://developer-api.dunavryn.com`. Public robots and sitemap behavior
  remains enabled. Canonical and hreflang metadata always points to the
  Production `dunavryn.com` URLs; runtime rewrites never alter SEO metadata.

GitHub Pages serves the static fallback directly, so public registration
requests use the approved public registration service rather than a Pages
`/v1` route. The runtime server remains the deployment mechanism for
environment-isolated modes; do not use the static fallback for Sandbox or
Private Production.

## Handover checks

Run these checks from the repository root before an integration promotion:

```sh
python3 -m unittest tests.test_site_regression tests.test_sandbox_gateway -v
python3 -m unittest tests.test_indexnow -v
```

With the approved browser dependencies, run the three-mode browser matrix
with `ATS_BROWSER_CHROMIUM` set to the supplied Chromium executable and
`ATS_BROWSER_SITE_DIR` set to the pinned local Swagger assets directory.

The browser workflow additionally runs the desktop/mobile Playwright
regression. It verifies bilingual navigation, customer registration,
developer registration and sign-in links, documentation navigation, local
interactive examples, responsive layout, canonical URLs, hreflang, robots and
sitemap coverage. The environment contamination gate rejects embedded
service-specific Sandbox or development destinations.

Codex should supply the approved backend origins and deployment bindings at
integration time. This branch intentionally contains no service project
numbers, credentials, deployment commands or ATS Core changes.
