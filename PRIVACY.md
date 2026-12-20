# Copyflow data handling

Version 0.5.0. See the [complete policy](public/privacy.html) bundled with the extension. Publish the same text at the public policy URL used in the dashboard.

## Stored locally

Copyflow stores clip text, optional titles, template text, pins, timestamps, copy counts, source hostname or entry method, and preferences in IndexedDB for the extension's Chrome profile. Site approvals and script registrations are managed through Chrome. The source metadata omits page paths, parameters and fragments. If a link is itself saved as clip text, it remains complete.

Copyflow sends no clips or usage data to a server. Fonts, icons and scripts are packaged locally. The popup, background worker and library use the same local database. The extension does not request clipboard-read access, read the operating system clipboard in the background or use cloud sync. Pasting and copying are user actions. Text copied out is subject to the operating system's clipboard settings and any other clipboard utilities installed.

The Combine clips tool keeps your selection, ordering and custom separator in the active view. Copying the result updates the source copy counts. Saving the result creates a local clip or template and follows the same duplicate rules as manual entry.

## Permissions

| Permission | Purpose |
| --- | --- |
| contextMenus | Offer a command to save selected text |
| activeTab | Suggest the current site in the popup's capture settings after the user opens the extension |
| scripting | Register or remove the capture listener and the optional website button listener separately |
| Optional HTTP and HTTPS host access | Request a single host and scheme when the user enables capture or website buttons |

The extension does not register capture scripts at installation. The copy listener ignores synthetic events, common editable fields and selections outside the focused page. The worker checks sender identity, frame, registration and host access before saving automatic selections. Incognito mode is disabled.

## Website access

Website buttons are off by default. When enabled, the launcher recognizes trusted button clicks at the homepage and guide on https://copyflow.lknzmzd.com. The worker checks the top-level sender, the exact origin, path, launcher registration, current grant and requested screen. It opens only one of four fixed extension routes. The page receives no library content. Enabling this feature does not register capture. If both features use the same site, disabling one keeps the host permission until the other is disabled.

Visiting the site and downloading files cause standard hosting requests to Cloudflare. The demo uses sample data in memory and loads its assets locally. There are no tracking scripts.

## What to avoid

The library record uses AES-256-GCM and a non-exportable key stored in the same Chrome profile. This does not lock the extension against profile users. Anyone who can access your browser profile could read the clips. Avoid storing secrets, passwords, payment information or private keys. An approved site may display sensitive information as ordinary text. Field filtering cannot identify every sensitive selection. Enable automatic capture only for sites you trust.

## User-initiated backups

An export downloads an encrypted file with clip and template contents, pins and metadata. The user chooses where to store it. The extension does not save the passphrase. Backups exclude the profile key, settings and website permissions. Restoring adds items after a local review. Deleting clips, clearing history or uninstalling does not remove previously downloaded files. A separate sync service may copy files stored in a synced folder.

## Controls

Use Settings to disable a site, reduce the history limit or clear unpinned history. Site removal stops new automatic saves. Existing clips stay until you delete them. To remove retained items, open Pinned and Templates and delete the entries. Profile loss, clearing extension storage or uninstalling can remove the library. There is no recovery service or remote backup.
