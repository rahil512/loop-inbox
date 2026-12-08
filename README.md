# Loop

**Save it with a next step.** Loop is a small, private link inbox for the articles, recipes, tools, and ideas you mean to come back to. A saved link can carry the reason you kept it, one next step, and an optional due date.

## Run it

No install, account, or build step is required. With Node.js installed, run:

```sh
node server.js
```

Then open [http://localhost:4173](http://localhost:4173). Stop the server with `Ctrl+C`. You can also open `index.html` directly; browser reminders need `localhost` or HTTPS.

## What it does

- Capture an HTTP(S) link with a reason, next action, and a direct Inbox, Today, Upcoming, or custom-date choice.
- Keep links in Inbox, Today, Upcoming, or Done, with search and date filters.
- Switch between the soft light canvas (`#F4F0F2`) with gentle mauve-gray (`#EEEDEE`) cards and Raisin Black (`#242124`) dark theme with mauve (`#ABA4AB`) text and accents; your choice stays in this browser.
- Mark links done, restore them, inspect their context, or remove them.
- Create and switch between local Work, Private, and custom workspaces. Each keeps a separate link list in this browser; workspaces are not online accounts or synced between devices.
- Choose whether to fetch page titles separately for each workspace.
- Export and import a version 2 JSON backup containing all workspaces. Version 1 link-only backups are still supported and import into the active workspace.
- Optionally request browser notifications for overdue or due-today links while the app is open.
- Page-title lookup is off by default. You can opt in from profile settings; capture still works if that request fails.

## Privacy and limitations

Workspace names, preferences, and link data live in this browser's `localStorage`; they are not sent to a Loop server. Each browser profile/device has its own independent workspaces. Export a version 2 backup before clearing browser data or switching browsers. Site initials are generated locally. If you opt in to page-title lookup for a workspace, Microlink receives the full URL of each new link saved there so it can return a title. Notifications are checked while the page is open, not in the background. A date is a lightweight reminder, not a guaranteed alarm.

## Project evidence

See [the lifecycle evidence pack](docs/evidence-pack.md) for the eight stages, product decisions, validation plan, and automation boundaries. See [AGENTS.md](AGENTS.md) for the project working agreement.
