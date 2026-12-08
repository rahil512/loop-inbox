# Loop · lifecycle evidence pack

**Project:** Loop, a private link inbox with a next step  
**Evidence status:** Initial solo-build record, 8 December 2026. No outside user interviews or deployment are claimed yet.

## The problem in one sentence

Useful links get scattered across chats, browser tabs, and notes; when they are saved without context, the person who saved them later cannot recall why they mattered or what to do next.

## Eight stages, from Understand to Automate

| Stage | Work and artifact | Evidence / open question |
|---|---|---|
| 1. Understand | Framed the recurring “save this for later” failure: capture takes seconds, but retrieval depends on memory and scattered sources. Wrote the problem statement above. | This is a maker hypothesis, not interview evidence. Ask 3–5 people to show their last five saved links and describe which they acted on. |
| 2. Define | Primary user: a person who saves useful links during a busy day and wants to pick one up later. Need: remember the reason and a concrete next step, then find the link at the right time. | Success signal: a user can capture and retrieve one real link without explaining the interface. Confirm that the problem happens weekly and is worth changing. |
| 3. Ideate | Considered a browser extension, chat bot, and standalone inbox. Chose a small web app because it is quick to try, works on a phone, and needs no account or platform permissions. Core loop: capture → resurface → act → keep or clear. | Revisit the form factor after observing current saving behavior. A browser extension may be better if capture friction proves decisive. |
| 4. Prototype | Built the responsive capture flow and four views in plain HTML/CSS/JS: Inbox, Today, Upcoming, Done. Each link accepts context and can be placed directly in Inbox, Today, or Upcoming, or assigned a custom date. Light canvas `#F4F0F2`, card surface `#EEEDEE`, and Raisin Black `#242124` dark theme with `#ABA4AB` text and accents. | First prototype is the runnable interface in this repo. No prototype usability session has been conducted. |
| 5. Build | Implemented local storage, cross-tab refresh, search, date filters, complete/restore/delete, schema-checked JSON import/export, local Work/Private/custom workspaces, and optional browser notifications. Site initials render locally. | Workspaces separate links and preferences in this browser; they are not authenticated accounts or synced. Page-title lookup is off by default and can be enabled per workspace; the full URL is sent to Microlink only when opted in. No favicon service receives saved-link domains. |
| 6. Test | On 8 December 2026, syntax and diff checks passed. Browser smoke checks confirmed Today and Upcoming capture, profile settings after reload, cross-tab refresh, and migration of legacy links into a local workspace. An isolated browser session confirmed that Work and Private keep separate lists, settings show the selected workspace’s values, and a link saved in Work does not appear in Private. Focused checks covered malformed records, quota failures, reminder deduplication, toast contrast, and null-byte requests. | `BUGS.md` records exact checks and limits. A user-selected backup-file import, browser notification permission, and a mobile-device session were not exercised. This is implementation verification, not user research or usability evidence. |
| 7. Launch | Prepared a static runnable release with no build step. Run `node server.js` and open `http://localhost:4173`. README explains privacy and limitations. Public source and five commits are at [github.com/rahil512/loop-inbox](https://github.com/rahil512/loop-inbox). | No hosted live URL yet; the local runnable release satisfies the release path for this first version. |
| 8. Automate | Added opt-in reminders. When permission is granted and the page is open, due and overdue links trigger a browser notification; reminders are checked at startup and every minute, and a per-session set prevents repeat alerts. | This is best-effort foreground automation. Service-worker/background notifications, recurring schedules, and cross-device sync are deliberately outside this first release. Check browser support and reminder expectations with users. |

## Model and reasoning record

- **Build partner:** Codex, GPT-6, working as a single agent in the supplied workspace.
- **Human ownership:** The product problem, scope, and release remain a solo project. No other agent or external service was used to make product decisions.
- **Reasoning choices:** Favor a low-friction, local-first capture path; attach context at save time; add a due date only when useful; make backup visible; ensure optional network enrichment cannot prevent capture.
- **Research integrity:** No user interviews, analytics, usability tests, or public launch have been completed for this initial record. The research and validation items above are next actions, not findings.

## Manual validation script for a first user session

1. Ask the participant to save a link they actually want to revisit, without coaching.
2. Ask them to explain why they kept it and choose a next step and optional date.
3. Have them find it later using search and the appropriate view.
4. Ask what they expect the reminder to do, then compare that expectation with the foreground-only implementation.
5. Try backup export and import in another browser profile; confirm their understanding of local-only storage.
6. Record capture time, missed controls, hesitation, privacy concerns, and whether they would use Loop again next week.

## Release checklist

- [x] Runnable static app and setup instructions
- [x] Eight-stage evidence pack with honest evidence status
- [x] Product limitations and privacy notes
- [ ] Run the manual validation session and record results
- [x] Create the public GitHub repository with commit history
- [ ] Publish to a static host and add the live URL
