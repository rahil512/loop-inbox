# Loop

**Save it with a next step.** Loop is a small, private link inbox for the articles, recipes, tools, and ideas you mean to come back to. A saved link can carry the reason you kept it, one next step, and an optional due date.

## Run it

No install, account, or build step is required. With Node.js installed, run:

```sh
node server.js
```

Then open [http://localhost:4173](http://localhost:4173). Stop the server with `Ctrl+C`. You can also open `index.html` directly; browser reminders need `localhost` or HTTPS.

## What it does

- Capture an HTTP(S) link with a reason, next action, and reminder date.
- Keep links in Inbox, Today, Upcoming, or Done, with search and date filters.
- Switch between the soft light canvas (`#F9F8F9`) with gentle mauve-gray (`#EEEDEE`) cards and Raisin Black (`#242124`) dark theme with mauve (`#ABA4AB`) text and accents; your choice stays in this browser.
- Mark links done, restore them, inspect their context, or remove them.
- Export and import a JSON backup.
- Optionally request browser notifications for overdue or due-today links while the app is open.
- Try to fetch page titles after capture. If that optional request fails, the saved link still works.

## Privacy and limitations

Link data lives in this browser's `localStorage`; it is not sent to a Loop server. Export a backup before clearing browser data or switching browsers. Optional title lookup uses Microlink, and favicons load from Google's favicon service, so those services may receive the page domain. Both are display enhancements; the link still saves if they fail. Notifications are checked while the page is open, not in the background. A date is a lightweight reminder, not a guaranteed alarm.

## Project evidence

See [the lifecycle evidence pack](docs/evidence-pack.md) for the eight stages, product decisions, validation plan, and automation boundaries. See [AGENTS.md](AGENTS.md) for the project working agreement.
