TABLE TAP — VERCEL DEPLOYMENT PACKAGE

1. Open https://vercel.com/drop
2. Sign in or create a Vercel account.
3. Drag the entire tabletap_vercel folder (or tabletap_vercel.zip) onto the page.
4. Choose a project name and deploy.
5. Open the generated .vercel.app URL.

The site is configured to use /api/scryfall as a same-origin Vercel Function.
The function only proxies requests to https://api.scryfall.com and does not require an API key.

IMPORTANT:
- This publishes the current prototype as a public website.
- It does NOT yet add shared multiplayer, persistent rooms, user accounts, or synchronised game state.
- Keep the project source private if you do not want the prototype source publicly accessible through a public Git repository. A deployed website's front-end code is inherently inspectable.