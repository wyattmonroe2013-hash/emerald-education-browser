WMC RESEARCH BROWSER — SCRAMJET FRONTEND
======================================

This is the source package for the WMC Research Browser static Pages site. It preserves the original Emerald stylesheet and interface,
and replaces the placeholder iframe navigation with Scramjet 2.x.

IMPORTANT ARCHITECTURE
----------------------
- The website and Scramjet runtime assets are served from research.education.monroecorp.org.
- The Wisp transport is served by the existing Render service at:
  wss://proxy.education.monroecorp.org/wisp/
- The Render Wisp service does not serve the browser UI or Scramjet runtime files.

BUILD / DEPLOY
--------------
Cloudflare Pages Direct Upload projects cannot be converted into Git-integrated
projects. To use Cloudflare's build pipeline:

1. In Cloudflare Dashboard > Workers & Pages, create or open a Pages project.
2. Choose Connect to Git and select:
   wyattmonroe2013-hash/emerald-education-browser
3. Configure:
   Framework preset: None
   Build command: npm run build
   Build output directory: dist
   Root directory: /
4. Deploy and test the generated *.pages.dev address first.
5. Once the new site works, attach research.education.monroecorp.org to this
   Pages project. Do not remove any working project until the new deployment
   has been tested.

BUILD DETAILS
-------------
Cloudflare's build environment installs the pinned npm packages and runs
build.mjs. The script copies Scramjet core, controller, utils, libcurl transport,
service worker, and the original site assets into dist.

BROWSER REQUIREMENTS
--------------------
- HTTPS is required.
- Service workers must be available.
- The first visit may need one automatic reload for service-worker control.
- Browser compatibility varies by destination website.

WISP BACKEND
------------
The frontend expects:
wss://proxy.education.monroecorp.org/wisp/

The existing Render service currently reports a JSON health response.
That health check confirms HTTP availability, not successful Wisp handshakes.
After the frontend deploys, test navigation and inspect the browser console
if the Wisp transport does not connect.

SECURITY
--------
Do not advertise this as a public proxy until the Wisp service is protected
with suitable access control, abuse prevention, and resource limits. A Wisp
relay can provide network access beyond ordinary website browsing. An Origin
header check alone is not authentication.

LICENSING
---------
Scramjet is distributed under AGPL-3.0-only. Review the license and comply
with its source-distribution and attribution requirements before publishing
modified or network-accessible versions.
