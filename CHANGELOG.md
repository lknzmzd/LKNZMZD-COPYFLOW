# Copyflow 0.5.0

December 20, 2026 · Chrome and Cloudflare packages

- Add a responsive public website with an interactive sample library, installation help, versioned Chrome download, checksums and privacy documentation.
- Add optional website buttons for the library, blank editor, templates and settings. Existing users keep their current storage and permission choices.
- Check every launch against the approved site and current registration. Keep automatic capture separate from website navigation.
- Include a Workers static asset configuration, a Cloudflare Pages upload ZIP, deployment instructions, automated site checks and a native browser integration test.

# Copyflow 0.4.0

December 20, 2026 · Chrome release candidate

- Select clips across searches and pinned results. Reorder them and choose how to separate them.
- Preview formatting for each clip, then copy the combined result or edit and save it as a clip or template. Press M in the library to begin.
- Preserve existing clips at the history limit and flag source changes from other windows.
- Add popup and library tests, extend the native Chromium check and include a fifth store screenshot. Existing library and backup formats and Chrome permissions stay unchanged.

# Copyflow 0.3.0

December 20, 2026 · Chrome release candidate

- Export clips, pins and templates to a passphrase-protected file. Review the counts before merging into another profile. Existing items and website approvals stay unchanged.
- Prevent outdated edit, pin, delete and history dialogs from discarding newer changes. Keep an unsaved draft open if an edit conflicts.
- Find canonically equivalent Unicode spellings. Leave the saved text untouched.
- Avoid excessive processing of malformed template fields and block filled templates over 500,000 UTF-16 code units.
- Use stable file ordering and timestamps for the Chrome ZIP. Add browser coverage for cross-profile restore, incorrect passphrases and conflicting updates.

# Copyflow 0.2.0

Release candidate for local testing and Chrome Web Store review.

- Fixed JSON formatting so it retains large integers, repeated keys, escaped strings, numeric spelling and key order. Deep or overly large results return unchanged.
- Fixed tracker removal so unrelated URL parameters retain their exact encoding and order.
- Excluded selections that cross editable regions. Recheck permission before sending a selection and again before storing it.
- Added AES-256-GCM storage with automatic migration of the prior local record. A Web Lock serializes saves from the popup, worker and workspace. If decryption fails, the extension preserves the record and shows an error.
- Added a local privacy page, clearer capture disclosure and a separate store build without demo entries.
- Adjusted the 128 px icon padding and improved the color preview. Added package validation, automated store screenshots and a developer handoff kit.
