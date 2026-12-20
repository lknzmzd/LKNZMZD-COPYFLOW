# Copyflow 0.3.0 test report

December 20, 2026 · Linux x64 · Node 24 · Chrome for Testing 159.0.8154.112

**65 local automated checks passed.** A separate full Chromium smoke test was blocked during local browser startup. This report covers the local build. The Chrome Web Store release checklist is still open.

| Suite | Result | Coverage |
| --- | ---: | --- |
| Vitest | 42 passed | Backup round trips and tampering, merge limits, history conflicts, Unicode search, templates, formatting, site scope, access denial and permission removal |
| Playwright with Chrome Headless Shell | 22 passed | Backup download and restore in a fresh browser context, cross-window conflicts, packaged UI, preview, clipboard, keyboard, migration, persistence, encryption, broken-key handling and capture exclusions |
| Listing capture | 1 passed | Four 1280 × 800 images from the packaged interface using fictional data and no outside requests |
| Build and packaging | Passed separately | TypeScript, production build, ZIP contents, metadata lengths, permissions, icon padding, image dimensions, policy consistency and demo exclusion |
| Full Chrome for Testing | Blocked locally | The environment denied creation of the browser profile socket before the browser could load the extension. |

## Regression checks

The 0.2.0 build reproduced data loss when one window tried to edit, delete or clear a clip after another window had saved a newer version. All three tests pass on 0.3.0 after a page reload. A conflicting edit keeps the draft open.

The backup test downloaded an encrypted file, tried an incorrect passphrase, reviewed a merge with one duplicate and restored two items. The destination retained the local title, recovered the pin and template, and kept its library encrypted. Tests also rejected modified bytes and invalid files.

The packaged UI tests served the Chrome ZIP contents with the extension content security policy in an isolated browser context. Clipboard events, rendering, storage, Web Crypto and Web Locks ran in Chrome Headless Shell. Chrome-only APIs were simulated. See [VERIFY.md](VERIFY.md) for native browser checks including toolbar, right-click menu, real permission prompts, opt-out and restart persistence.

## Chrome package

The SHA-256 digest of the tested Chrome ZIP is `0e0338c965ca9eda8fb7c6f3712f9d5afeaeda434330d82730585d49feae7e54`. The build uses a fixed file order and modification time. Different platform libraries and toolchains can still affect generated files.
