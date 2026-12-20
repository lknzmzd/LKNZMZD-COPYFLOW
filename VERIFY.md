# Browser release checklist

Use a fresh development profile and disposable, non-sensitive text. Complete these checks in desktop Chrome before publishing. The repository includes an automated Chromium smoke test. These manual checks also cover native menus and permission prompts.

1. Load the extracted build in Developer mode. Check the extension details for manifest or service worker errors. Confirm that the toolbar icon opens an empty library and that the full workspace shows the same data.
2. On a regular HTTPS page, copy a selected sentence. With automatic capture off, the library should remain empty. Save the same selection using the right-click menu. Confirm one clip and the expected source hostname.
3. In the popup, enable automatic capture for that site. Decline the prompt once and check that capture remains off. Repeat, grant access and refresh. Copy a new selection twice. Confirm one entry for the new selection and a count of two.
4. Copy from an unapproved site and a standard text input. Neither should add an entry. Remove the approved site and repeat on the original open page before and after reload.
5. Paste a multi-line clip from another app. Pin it, copy it with the single-line format and paste into a plain text editor. Restore Original text and verify line breaks remain.
6. Save a template with repeated fields, fill it, and verify the pasted result and unchanged template. Confirm filled values do not appear in the library.
7. Close and reopen Chrome. Compare the popup and full workspace. Verify search, keyboard shortcuts, history clearing, pin retention and individual deletion.
8. Check the extension's network activity with Chrome DevTools. No external requests should originate from Copyflow.
9. Export an encrypted backup from the library. In a separate fresh profile try a wrong passphrase, then review and cancel. Confirm the library stays empty. Restore, verify the pins and templates, and repeat to check duplicate counts. No capture approvals should transfer.
10. Open the same clip in two windows, edit in both and save the first. Saving the second must preserve the newer version and leave the unsaved draft visible.
11. Save two ordinary clips. Choose Combine in the popup, select both and review them. Reverse their order, choose Tab and paste the result into a spreadsheet. Verify the values occupy adjacent columns. Save the result as a new clip and confirm the originals remain.
12. Follow [CLOUDFLARE.md](CLOUDFLARE.md) to verify the production origin and download hash. Decline the website permission once, enable it, refresh, open each screen and disable it. Check the original tab again. Confirm the capture list stays unchanged.
