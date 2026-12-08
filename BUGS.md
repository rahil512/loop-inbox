# Bug fixes

**Status:** All reported and audited issues below are fixed in the local working tree (8 December 2026). Changes have not been committed or pushed.

## User-reported experience

- [x] Choose Inbox, Today, Upcoming, or a custom reminder date while saving.
- [x] Make toast messages higher contrast, larger, longer lasting, and visible above the mobile navigation.
- [x] Make the profile controls open settings for a local display name and page-title privacy preference.
- [x] Add local Work, Private, and custom workspaces with independent saved-link lists, preserving existing data during the one-time migration.

## Audit findings

- [x] Normalize and validate imported and stored link records; skip malformed records and normalize numeric IDs to strings.
- [x] Reject null-byte paths and handle synchronous filesystem errors per request in the local server.
- [x] Save link changes before updating in-memory state; show a clear error and a “Not saved” status when browser storage fails.
- [x] Read the latest link list before every change and refresh views when another tab updates storage.
- [x] Check due reminders immediately at startup, then continue checking once per minute while the page is open.
- [x] Remove remote favicon requests. Page-title lookup is off by default and requires opt-in from profile settings.
- [x] Use dark foreground text on mauve accent fills and darken light-theme text accents for readable contrast.

## Verification

- `node --check app.js`, `node --check server.js`, and `git diff --check` passed.
- Browser smoke checks confirmed Today and Upcoming captures, profile settings persisting after reload, and a link added in one tab appearing in a second tab.
- On an isolated browser origin, migration kept the three legacy test links; Work retained its own saved test link, and Private remained empty after switching. Workspace settings visibly identify these as local spaces, not online accounts. The settings dialog preloads the selected workspace name and title-fetch preference on first open and when switching.
- Focused checks covered malformed records and dates, numeric IDs, rejected `javascript:` URLs, storage quota errors without in-memory mutation, reminder startup and deduplication, privacy opt-in, toast colors, and `/%00` returning HTTP 400 while the server remained available.
- The check did not exercise real browser notification permission, a full user-selected backup import, or a mobile-device session.
