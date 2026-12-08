# Loop project notes

## Product intent

Help one person resume useful saved links without having to remember where they saved them or why. The core unit is a link plus its reason, next action, and optional date.

## Working rules

- Keep the app dependency-free and usable as a static site.
- Keep link content in browser storage. Any external lookup must remain optional and must not block capture.
- Preserve the JSON export/import path when changing the stored record format; document version changes.
- Use semantic controls, visible focus, mobile layouts, and reduced-motion support.
- Do not claim user research or validation that has not happened. Update `docs/evidence-pack.md` with dated evidence as it is collected.
- Keep lifecycle decisions and known limitations in the evidence pack and README.

## Files

- `index.html`: app structure
- `styles.css`: responsive visual system
- `theme.css`: cloud-white and dark color themes
- `app.js`: local data, filters, capture, import/export, optional notifications
- `docs/evidence-pack.md`: lifecycle evidence and next validation steps
