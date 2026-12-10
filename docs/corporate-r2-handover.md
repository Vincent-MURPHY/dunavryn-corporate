# Corporate R2 hosting handover

Cloud Run uses the same OCI image in DEV, Private Production and Public
Production. Set `DUNAVRYN_SITE_ENVIRONMENT` to `dev`,
`private-production` or `production` and provide the approved
`DUNAVRYN_SITE_ORIGIN`, `DUNAVRYN_REGISTRATION_UPSTREAM`,
`DUNAVRYN_DEVELOPER_ORIGIN`, `DUNAVRYN_CUSTOMER_ORIGIN` and
`DUNAVRYN_DEVELOPER_API_ORIGIN`. The server validates the host bindings and
serves an uncached same-origin registration configuration. Private
Production uses a service identity for the upstream call.

The existing corporate website continues to use GitHub Pages from protected
`main` when the required protection is configured and the owner authorizes
publication. The static fallback supplied by Copilot follows the current
Production registration service's existing cross-origin contract. The
browser uses this fallback exclusively on the canonical public DUNAVRYN
site. It sends no browser cookies to the registration service. The Cloud
Run handler overrides this fallback in all three modes. No public hosting
migration is required.

Preserve the reviewed Pages commit and verify the serving GitHub Pages
deployment after the authorized merge. If registration, links, rendering
or SEO regress, revert through a protected rollback PR to restore the
previous serving content. The private site keeps its non-indexing controls.
