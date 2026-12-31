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
