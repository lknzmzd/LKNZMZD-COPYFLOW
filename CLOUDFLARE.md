# Deploy Copyflow on Cloudflare

Copyflow 0.5.0 ships with a static website, a sample clipboard, four extension launch buttons, a user guide and a privacy page. The recommended production hostname is **https://copyflow.lknzmzd.com**. The apex `lknzmzd.com` remains the main LKNZMZD portal. The GitHub push prepares the files; it does not create a Cloudflare project, publish to the Chrome Web Store or change DNS.

**For exact dashboard fields, use [CLOUDFLARE-SETUP.md](CLOUDFLARE-SETUP.md).**

[Website preview](docs/website.png) · [Cloudflare upload ZIP](packages/LKNZMZD-Copyflow-0.5.0-Cloudflare.zip) · [Chrome extension ZIP](packages/LKNZMZD-Copyflow-0.5.0-Chrome.zip)

## Recommended: Workers Builds connected to GitHub

Use **Workers Builds** for automatic deployments after pushes to `main`. Do not create a separate Pages project for the same hostname.

| Setting | Value |
|---|---|
| Repository | `lknzmzd/LKNZMZD-COPYFLOW` |
| Worker name | `lknzmzd-copyflow` (must match `wrangler.jsonc`) |
| Production branch | `main` |
| Root directory | Repository root (`/`) |
| Node.js | `24` |
| Dependency installation | Automatic enabled |
| Build command | `npm run build:site` |
| Deploy command | `npx --yes wrangler@4 deploy` |
| Preview command | Default, or `npx --yes wrangler@4 preview` |
| Static asset directory | `website/dist`, configured in `wrangler.jsonc` |
| Build output directory | Leave blank; Wrangler handles the assets |
| Build variables | None required; set `NODE_VERSION=24` only if the version file is not detected |
| Runtime secrets, storage bindings, databases | None |

**Important:** the root `dist/` directory is the unpacked Chrome extension. Do not configure it as the website output. The site build writes to `website/dist/`.

### Connect the existing GitHub repository

1. Open [Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages). Choose **Create application → Workers → Connect to Git**.
2. Authorize the Cloudflare GitHub app for `lknzmzd/LKNZMZD-COPYFLOW` and select the repository.
3. Enter the settings above. Keep automatic dependency installation enabled.
4. Save and deploy. Open the assigned `workers.dev` URL and test the sample library, guide navigation, privacy text and Chrome download. Extension launch buttons show setup instructions on preview domains.
5. After the preview works, open the Worker’s **Settings → Domains & Routes → Add → Custom Domain**. Enter `copyflow.lknzmzd.com`. Confirm the DNS record Cloudflare proposes and wait for HTTPS to become active. If the hostname is already in use or has an existing CNAME, inspect the existing service before changing any record.
6. Run the production checks below.

Cloudflare requires the dashboard Worker name to match the `name` in `wrangler.jsonc`. Workers Builds settings (Git connection, branch, build command and deploy command) are stored in Cloudflare. Worker runtime settings and static assets are stored in the repository.

## Manual alternative: Cloudflare Pages Direct Upload

Use this only if you prefer manual ZIP uploads rather than GitHub auto-deployment. Do not use both Workers Builds and Pages for the same hostname.

1. Download **LKNZMZD-Copyflow-0.5.0-Cloudflare.zip** with GitHub’s raw download button. It contains `index.html` at the archive root and includes the separate Chrome ZIP in `downloads/`.
2. In Workers & Pages, create a Pages project and choose the option for uploading prebuilt assets. Upload the Cloudflare ZIP and deploy.
3. Open the assigned `pages.dev` address and check the preview features. Under **Custom domains**, add `copyflow.lknzmzd.com` and follow the DNS and certificate prompts. For external DNS, use the exact CNAME target Cloudflare supplies after adding the domain to Pages.
4. Upload a fresh Cloudflare ZIP for each update.

## Connect the website buttons

1. Install the **Chrome** ZIP using the [extension instructions](README.md#install-the-chrome-build). Use the same Chrome profile for the website and extension. Keep the same installation folder when updating.
2. In the extension popup, open **Settings → Website buttons → Enable buttons**. Approve access to the exact HTTPS host `https://copyflow.lknzmzd.com`. This registration is independent of automatic copy capture.
3. Refresh the production homepage and try each quick action.

| Website action | Expected result inside the extension |
|---|---|
| Library | The local library opens in a new tab |
| New clip | A blank clip editor opens |
| Templates | The Templates view opens |
| Settings | The settings dialog opens |

The launcher accepts trusted top-level button clicks on `/` and `/guide/` only. It passes a fixed screen name to the extension worker. The worker checks sender identity, frame, origin, path, active registration and current permission. It does not take arbitrary URLs, clip text or commands from the site. No extension ID or API token needs to be entered. A disconnected visitor sees setup instructions.

To disconnect, choose **Disable buttons** in the extension and refresh the website. If you also enabled automatic capture for this host, remove it separately. Existing saved clips stay in the local library.

## Production checks

- Confirm HTTPS for the exact hostname and visit `/`, `/guide/` and `/privacy/`. Verify an unknown path returns the branded 404 page and HTTP status 404.
- Search, pin and copy a sample. Reload and verify the demo resets. Use synthetic data for testing.
- Download the extension from the website and compare its SHA-256 digest with [TEST-REPORT.md](TEST-REPORT.md).
- Confirm all four launches after opting in. Disable the buttons and retry from an open tab. Confirm no extension screen opens and setup instructions appear. Test Chrome’s real permission prompt for both approval and denial.
- Check that [response headers](website/src/_headers) are present. Keep third-party script injection and analytics disabled.
- Verify the privacy page in a signed-out browser before using its URL in the Chrome Web Store dashboard.

## Update or roll back

Website source lives in [website/src](website/src). The generator builds the Chrome archive from the current source and verifies its privacy page, checksum and website archive. Checked-in packages are historical snapshots; use the live website for the current build.

Run these commands from the repository root with Node 24:

```sh
npm ci
npm test
npm run build
npm run build:site
npx --yes wrangler@4 deploy --dry-run
npx playwright install chromium
npm run test:headless
npm run test:chrome
```

For website-only edits, run `npm run build:site`; both archives are generated automatically. To undo a website rollout, use a previous successful deployment or revert the website change in Git and redeploy. Keep the previous Chrome ZIP available. A website rollback does not downgrade installed extensions.

**Changing the domain** requires updating the exact origin in [src/website.ts](src/website.ts), the privacy and store text, tests and deployment notes. Rebuild and redistribute both packages. Disconnect the old host before changing domains. Avoid wildcards for shared preview domains.

## Cloudflare and Chrome references

- [Connect a Worker to GitHub](https://developers.cloudflare.com/workers/ci-cd/builds/) and [build configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)
- [Static asset headers](https://developers.cloudflare.com/workers/static-assets/headers/) and [Workers custom domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)
- [Pages Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) and [Pages custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/)
- [Chrome optional permissions](https://developer.chrome.com/docs/extensions/reference/api/permissions) and [dynamic content scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts)


The site build always rebuilds the extension from the current checkout. Checked-in ZIPs are historical snapshots; the live download is generated from source. To compare against a committed snapshot explicitly, run `npm run build:site -- --verify-snapshot`.
