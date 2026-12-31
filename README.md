# Orbit · orbit.curtis.network

Choose a planet, launch a satellite and share its orbit at [orbit.curtis.network](https://orbit.curtis.network).

## Development

Use Node 22. Run npm ci, npx playwright install chromium, npm run build and npm test.
The build embeds public assets, fonts and their licences in worker.mjs. The browser tests use an in-memory SQLite instance. Run node test.mjs https://orbit.curtis.network for read-only production checks.

Upload the ES module to a Cloudflare Worker with a D1 database bound as DB. Initialise new databases with schema.sql. Each five-second window has a single launch slot. The database stores a random identifier, planet, colour, launch time and slot. The visible fleet includes three built-in probes, the latest 48 satellites and any locally saved or linked satellite. There is no automatic expiry.

The planetary artwork is generated offline. To regenerate it on Linux with libwebp-dev and GCC, run

    g++ -O3 -fopenmp worlds.cpp -lwebp -o /tmp/orbit-worlds
    /tmp/orbit-worlds

DM Sans and Instrument Serif are served locally with their licences at /sans.txt and /serif.txt.

## Licence

Orbit is released under the [MIT License](LICENSE). Third-party fonts retain their own licences.

## Deploy from GitHub

In Cloudflare Workers & Pages, open the existing `curtis-orbit` Worker. Under Settings → Builds, connect `Nectarine9/orbit` and enable automatic production builds for `main` only. Leave non-production builds disabled.

Use the repository root and set these build variables before the first deployment.

- `NODE_VERSION` = `24`
- `ORBIT_D1_ID` = the UUID of the existing D1 database bound to `DB`. Verify the ID in Cloudflare. A valid UUID alone does not confirm which database it identifies.

Use `npm run build:cloudflare` as the build command and `npx wrangler deploy` as the deploy command. The build generates an ignored Wrangler configuration and bundles the site into worker.mjs. Deployment does not run schema.sql. Keep the existing custom domain and database.

After deployment, check the commit in the build log and run `node test.mjs https://orbit.curtis.network` for a read-only smoke test. Anyone who can push to main can update production.

To verify an automatic deployment, match the commit SHA in Cloudflare Workers Builds with the latest commit on `main`.
