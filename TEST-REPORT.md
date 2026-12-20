# Copyflow 0.4.0 test report

December 20, 2026 · Linux x64 · Node 24 · Chrome Headless Shell 159.0.8154.112

## Local verification

| Suite | Result | Coverage |
| --- | ---: | --- |
| Vitest | 53 passed | Combining and moving clips, separator handling, output limits, capacity protection, backups, history conflicts, search, formatting and site permissions |
| Playwright with Chrome Headless Shell | 26 passed | Clipboard round trips, saving in the popup, cross-window changes, opening backups, persistence, encryption, keyboard navigation, capture exclusions and packaged UI |
| Listing capture | 1 passed | Five 1280 × 800 images of the packaged interface with synthetic examples and no outside requests |
| Build and packaging | Passed separately | TypeScript, production build, ZIP contents, metadata lengths, permissions, icon padding, image dimensions, policy consistency and demo exclusion |

The packaged UI tests use the exact ZIP contents and the extension content security policy in isolated browser contexts. Clipboard events, rendering, storage, Web Crypto and Web Locks run in the browser. Chrome-only APIs use test doubles in this suite.

## Combining clips

The clipboard test selected three clips across search results, removed one, reordered the others, applied single-line formatting and joined the two results with a custom separator. The pasted text matched the preview. Each selected clip received a single copy count increase and the excluded clip remained unchanged.

The popup test edited a combined draft, saved it and verified both sources after reopening the library. Concurrent changes blocked a stale save. An oversized result disabled saving while keeping the copy action available. Layout checks covered widths of 320, 375, 418, 741, 966 and 1280 pixels.

## Native extension verification

The [Copyflow checks workflow](https://github.com/lknzmzd/LKNZMZD-COPYFLOW/actions/workflows/ci.yml) runs a separate full Chromium smoke test. It loads the extension in a fresh profile, starts the service worker, verifies popup and library sharing, saves a combined clip and checks that automatic capture has no initial registrations. Check the run for this commit for its result. [VERIFY.md](VERIFY.md) lists the manual checks for toolbar menus and permission prompts before store publication.

## Chrome package

The SHA-256 digest of the tested Chrome ZIP is `75c5b07e96215db438bb55c39939641d5f40101b95046b4834787e03520ff494`. The only manifest changes from 0.3.0 are the version and description.
