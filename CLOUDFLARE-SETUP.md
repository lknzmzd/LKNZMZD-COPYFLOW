# Copyflow — exact Cloudflare setup

Use **Cloudflare Workers Builds** connected to GitHub. This is the recommended setup because pushes to `main` can rebuild and deploy the site automatically.

## Enter these values

| Cloudflare field | Value |
|---|---|
| Application type | Worker |
| Worker name | `lknzmzd-copyflow` |
| GitHub account | `lknzmzd` |
| Repository | `LKNZMZD-COPYFLOW` |
| Production branch | `main` |
| Root directory | `/` (repository root) |
| Build command | `npm run build:site` |
| Deploy command | `npx wrangler deploy` |
| Node.js version | `24` |
| Install dependencies | `npm ci` (automatic dependency installation enabled) |
| Build output directory | Leave blank; Wrangler reads `website/dist` from `wrangler.jsonc` |
| Environment variables | `NODE_VERSION=24` only if Cloudflare does not detect `.node-version` |
| Secrets / bindings | None |

Do not set `dist` as the Worker output directory. The repository's root `dist/` is the Chrome extension package; the public website is generated into `website/dist/`.

## Domain to use

**Production website:** `https://copyflow.lknzmzd.com`

Add this as a **Custom Domain** on the Worker after its first successful deployment:

1. Open the Worker `lknzmzd-copyflow` in Cloudflare.
2. Go to **Settings → Domains & Routes → Add → Custom Domain**.
3. Enter `copyflow.lknzmzd.com`.
4. Confirm the DNS change Cloudflare proposes and wait for its TLS certificate.
5. Test `/`, `/guide/`, `/privacy/`, the Chrome ZIP download and the four extension launch buttons.

Use the subdomain, not the apex `lknzmzd.com`, because the apex is already the LKNZMZD portal. Do not create a second Pages project for this hostname. Do not manually guess a CNAME target; Cloudflare supplies the correct DNS configuration when you add the custom domain.

## GitHub connection

1. Open [Cloudflare Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages).
2. Choose **Create application → Workers → Connect to Git** (the exact button wording may vary).
3. Authorize the Cloudflare GitHub App for `lknzmzd/LKNZMZD-COPYFLOW`.
4. Enter the values from the table. Keep automatic dependency installation enabled.
5. Deploy and first test the assigned `workers.dev` address.
6. Add the custom domain only after the preview works.

If Cloudflare offers a separate build system selector, use the standard Node/npm build. The checked-in `wrangler.jsonc` already defines the static asset directory, HTML URL handling, 404 handling and compatibility date.

## After deployment: connect the extension

1. Install the matching Chrome ZIP from the website or repository.
2. In Copyflow open **Settings → Website buttons → Enable buttons**.
3. Approve the exact production origin `https://copyflow.lknzmzd.com`.
4. Refresh the website and test Library, New clip, Templates and Settings.
5. This permission is separate from automatic copy capture. You do not need an API token or extension ID.

## Files and verification

- Worker configuration: [`wrangler.jsonc`](wrangler.jsonc)
- Build script: [`package.json`](package.json)
- Full deployment and rollback guide: [`CLOUDFLARE.md`](CLOUDFLARE.md)

From the repository root, verify with Node 24:

```sh
npm ci
npm run build:site -- --verify-build --verify-site
npx wrangler@4 deploy --dry-run
```

A successful dry run validates the Worker configuration and static assets; it does not publish the site or change DNS. A production deploy happens only after you connect and deploy from your Cloudflare account.
