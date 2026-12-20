# Copyflow 0.5.0 test report

December 20, 2026 · Linux x64 · Node 24 · Chrome Headless Shell 159.0.8154.112

## Local verification

| Suite | Result | Coverage |
| --- | ---: | --- |
| Vitest | 62 passed | Combining and moving clips, separator handling, output limits, capacity protection, backups, history conflicts, search, formatting and site permissions |
| Playwright with Chrome Headless Shell | 31 passed | Clipboard round trips, saving in the popup, cross-window changes, opening backups, persistence, encryption, keyboard navigation, capture exclusions and packaged UI |
| Listing capture | 1 passed | Five 1280 × 800 images of the packaged interface with synthetic examples and no outside requests |
| Build and packaging | Passed separately | TypeScript, production build, ZIP contents, metadata lengths, permissions, icon padding, image dimensions, policy consistency and demo exclusion |

The packaged UI tests use the exact ZIP contents and the extension content security policy in isolated browser contexts. Clipboard events, rendering, storage, Web Crypto and Web Locks run in the browser. Chrome-only APIs use test doubles in this suite.

## Website and download

The browser tests intercepted requests at the intended origin and served the generated Cloudflare ZIP with its response headers. They verified sample search, pins, copying and pasting, installation help, navigation, the download filename and exact Chrome ZIP bytes, privacy content, 404 handling and layouts from 320 to 1600 pixels. Tests rejected synthetic launch attempts, tested fallback instructions and confirmed that website buttons can be switched independently of automatic capture. Website layout screenshots were checked for desktop and mobile.

The generator checked internal links and anchors. It verified the package version, launcher origin and privacy text. The 14-file Cloudflare ZIP is reproducible and is compared to the tracked archive in CI. The automated checks do not publish a site, issue a TLS certificate or test production DNS.

## Combining clips

The clipboard test selected three clips across search results, removed one, reordered the others, applied single-line formatting and joined the two results with a custom separator. The pasted text matched the preview. Each selected clip received a single copy count increase and the excluded clip remained unchanged.

The popup test edited a combined draft, saved it and verified both sources after reopening the library. Concurrent changes blocked a stale save. An oversized result disabled saving while keeping the copy action available. Layout checks covered widths of 320, 375, 418, 741, 966 and 1280 pixels.

## Native extension verification

The [GitHub Actions workflow](https://github.com/lknzmzd/LKNZMZD-COPYFLOW/actions/workflows/ci.yml) runs the full extension smoke test and a separate website launch test in Chromium. The latter uses a temporary copy with a pre-granted test origin so the runner can exercise registration, trusted clicks, all four local destinations and revocation without interacting with Chrome’s native permission prompt. The distributed extension requests no required host access. The workflow also runs Wrangler in dry-run mode. Check the run for this revision for results. Manual checks for the real permission prompt and custom domain are in [VERIFY.md](VERIFY.md).

## SHA-256

| Archive | Digest |
| --- | --- |
| Chrome 0.5.0 | `bba59abd394aaef4a01dedd553c25a87fefd21ff48166af8d9fba0f9937e9b57` |
| Cloudflare 0.5.0 | `fb6274088afa1a1cda0b529dfe536a06e4323586edd88abc3777dbd84a5dcfd4` |
