# Copyflow — exact Cloudflare setup

Use **Cloudflare Workers Builds** connected to GitHub. This is the recommended setup because pushes to `main` can rebuild and deploy the site automatically.

## Enter these values

| Cloudflare field | Value |
|---|---|
| Application type | Worker |
| Worker name | `lknzmzd-copyflow` |
| Git account | `lknzmzd` |
| Git repository | `LKNZMZD-COPYFLOW` |
| Production branch | `main` |
| Root directory | Repository root (`/`) |
| Build command | `npm run build:site` |
| Deploy command | `npx --yes wrangler@4 deploy` |
| Preview command | Leave default, or use `npx --yes wrangler@4 preview` |
| Node.js version | `24` |
| Dependency installation | Automatic enabled; npm lockfile is present |
| Build output directory | Leave blank; Wrangler reads `website/dist` from `wrangler.jsonc` |
| Build environment variable | None required; set `NODE_VERSION=24` only if Cloudflare does not detect `.node-version` |
| Runtime variables / secrets | None |
| Storage bindings / databases | None |

Do not set `dist` as the Worker output directory. The repository's root `dist/` is the Chrome extension package; the public website is generated into `website/dist/`. The Worker name must exactly match the `name` value in `wrangler.jsonc`.

## Domain to use

**Production website:** `https://copyflow.lknzmzd.com`

Use this subdomain, not the apex `lknzmzd.com`, which remains your main LKNZMZD portal.

After the first successful deployment:

1. Open the Worker `lknzmzd-copyflow` in Cloudflare.
2. Go to **Settings → Domains & Routes → Add → Custom Domain**.
3. Enter `copyflow.lknzmzd.com`.
4. Confirm the DNS record Cloudflare proposes and wait for the TLS certificate.
5. Test `/`, `/guide/`, `/privacy/`, the Chrome ZIP download and the four extension launch buttons.

Cloudflare Custom Domains automatically create the required DNS record and certificate for the Worker. Do not manually guess a CNAME target. If Cloudflare reports that the hostname is already in use or has an existing CNAME, stop and inspect the existing service before changing anything.

## Connect GitHub

1. Open [Cloudflare Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages).
2. Choose **Create application → Workers → Connect to Git** (wording may vary).
3. Authorize the Cloudflare GitHub App for `lknzmzd/LKNZMZD-COPYFLOW`.
4. Enter the table values. Keep automatic dependency installation enabled.
5. Save and deploy. Test the assigned `workers.dev` preview first.
6. Add the custom domain only after the preview works.

If connecting an existing Worker, open **Settings → Builds → Connect**. Workers Builds stores the Git branch and build/deploy commands in Cloudflare; Wrangler stores the Worker runtime configuration and static assets in the repository.

## Connect the website buttons

1. Install the matching Chrome ZIP and use the same Chrome profile for the extension and website.
2. In Copyflow open **Settings → Website buttons → Enable buttons**.
3. Approve the exact production origin `https://copyflow.lknzmzd.com`.
4. Refresh the website and test Library, New clip, Templates and Settings.

This permission is separate from automatic copy capture. No API token or extension ID is required.

## Verification

Run from the repository root with Node 24:

```sh
npm ci
npm run build:site
npx --yes wrangler@4 deploy --dry-run
```

The dry run validates the Worker configuration and static assets. It does not publish the site or change DNS. A production deployment happens only after you connect and deploy from your Cloudflare account.


The site build always rebuilds the extension from the current checkout. Checked-in ZIPs are historical snapshots; the live download is generated from source. To compare against a committed snapshot explicitly, run `npm run build:site -- --verify-snapshot`.
