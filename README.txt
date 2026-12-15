EMERALD EDUCATION — SCRAMJET FRONTEND
======================================

This is a replacement source package for the original Emerald Education
static Pages site. It preserves the original Emerald stylesheet and interface,
and replaces the placeholder iframe navigation with Scramjet 2.x.

IMPORTANT ARCHITECTURE
----------------------
- The website and Scramjet runtime assets are served from education.monroecorp.org.
- The Wisp transport is served by the existing Render service at:
  wss://proxy.education.monroecorp.org/wisp/
- The Render Wisp service does not serve the browser UI or Scramjet runtime files.

BUILD / DEPLOY
--------------
Cloudflare Pages Direct Upload projects cannot be converted into Git-integrated
projects. To use Cloudflare's build pipeline:

1. Create a NEW private GitHub repository, for example:
   emerald-education-browser
2. Upload the contents of this source package to the repository root.
3. In Cloudflare Dashboard > Workers & Pages > Create application > Pages >
   Connect to Git.
4. Select the new repository.
5. Configure:
   Framework preset: None
   Build command: npm run build
   Build output directory: dist
   Root directory: /
6. Deploy and test the generated *.pages.dev address first.
7. Once the new site works, move education.monroecorp.org from the old
   Direct Upload Pages project to the new Git-integrated Pages project.
   Do not remove the old project until the new deployment has been tested.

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
