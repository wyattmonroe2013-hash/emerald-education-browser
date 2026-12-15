WMC RESEARCH BROWSER 2.0
=======================

A Cloudflare Worker-hosted Scramjet research browser.

ARCHITECTURE
------------
- The browser frontend and Scramjet runtime assets are deployed together as
  static assets by the Cloudflare Worker named wmc-research-browser.
- The Worker exposes GET /health for deployment verification.
- The browser's Wisp transport remains on:
  wss://proxy.education.monroecorp.org/wisp/
- The Wisp service is separate from this Worker. This project does not replace
  or modify the existing Render-hosted Wisp service.

BUILD AND DEPLOY
----------------
Build command:
  npm run build

Deploy command:
  npm run deploy

This runs Wrangler's Worker deployment using wrangler.jsonc. Do not use
`wrangler pages deploy`; this project is deployed as a Worker, not Pages.

Wrangler reads wrangler.jsonc. The Worker serves files from ./dist using its
static-assets binding. No Pages project or Pages deploy command is required.

CLOUDFLARE CONFIGURATION
------------------------
Set CLOUDFLARE_API_TOKEN as a protected build environment secret. The token
needs permission to edit Workers Scripts for the selected account. The account
resource must include the account that owns the research subdomain.

After the first successful deployment, attach the custom domain
research.education.monroecorp.org in the Worker Domains & Routes settings.
Do not change proxy.education.monroecorp.org; it remains the Wisp endpoint.

BROWSER REQUIREMENTS
--------------------
- HTTPS is required for service workers.
- Use a current Chromium, Firefox, or Safari browser.
- The first visit may require one reload while the service worker takes control.
- Destination websites may block proxied traffic or embedded browsing.

SECURITY
--------
This is a research browsing frontend. The Wisp relay provides network access
and must have appropriate abuse prevention, resource limits, and access
controls. An Origin check alone is not authentication.

LICENSING
---------
Scramjet is distributed under AGPL-3.0-only. Review the license and comply
with its source-distribution and attribution requirements before publishing
modified or network-accessible versions.
