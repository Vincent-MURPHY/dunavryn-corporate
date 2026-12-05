# DUNAVRYN console standalone static preview

Deploy the contents of this `console/` directory as the document root of `console.dunavryn.com` using an independently configured static host. Do **not** deploy the corporate repository root to the console host.

This is a public, **unconnected** prototype with illustrative data. No authentication, OTP, backend calls, API key issuance, or customer data. All privileged actions are disabled. The page carries `noindex,nofollow`; this is not access control. Do not treat it as a customer portal or advertise it as authenticated. Configure HTTPS, DNS and security headers at the hosting layer; do not assume any are provisioned by this commit.

The original SVG logo is bundled locally to avoid broken cross-origin asset paths. No public sign-up or Google/Apple login.
