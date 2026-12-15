/**
 * Built-in skills for full-stack web and app development on the bot's computer.
 * Generic how-tos only; the packages they default to are baked into the computer image's
 * npm cache (web-warmup/stack), so new projects install from it in seconds.
 */
export const DEV_SKILLS: Array<{ name: string; description: string; body: string }> = [
  {
    name: "Full-stack App",
    description: "Build a web app with a backend, database, auth and an API",
    body: `Build a working app with real data, not a front end over hard-coded arrays.

## Defaults (already in the npm cache, so they install in seconds)
- Front end: Vite, React, TypeScript, Tailwind, shadcn/ui, React Router, TanStack Query, React Hook Form with Zod.
- API: Hono on @hono/node-server, in server/ beside the app, with the Vite dev server proxying /api to it. Use Next.js instead only when the user asks for it or needs server rendering.
- Database: Drizzle ORM with SQLite through @libsql/client (a local file in development, Turso or Postgres in production by changing the driver and URL). drizzle-kit for migrations.
- Auth: Better Auth with email and password plus sessions. Never hand-roll password storage or tokens.
- Validation: one Zod schema per entity, shared by the form, the API and the database insert.

## Steps
1. Write the data model first in SCHEMA.md: entities, fields, relations, who can read and change each. Then the schema in server/db/schema.ts and a migration.
2. Seed realistic sample data with a seed script so every screen has something to show.
3. Build the API route by route: validate input with Zod, check the session and ownership, return typed JSON and proper status codes (400, 401, 403, 404). Share the response types with the front end.
4. Build the screens on TanStack Query with loading, empty and error states, optimistic updates for quick actions, and toasts for results.
5. Secrets live in an untracked .env, with a committed .env.example. Never send secrets or other users' data to the browser.
6. Add a few API tests with Vitest (create, read, permission denied) and run them.
7. Run both servers with one command (a "dev" script that starts the API and Vite together), open it in the browser, sign up, and walk through the main flow end to end before calling it done. Then follow the Visual QA skill.`,
  },
  {
    name: "Cross-platform Mobile App",
    description: "Build an iOS and Android app with Expo and React Native",
    body: `Use this when the user wants a phone app for both iOS and Android, or for iOS at all. For an Android-only native app, the Build an Android app skill is fine.

1. Scaffold with \`npx create-expo-app@latest <name> --template default\` (Expo Router, TypeScript). Add NativeWind for Tailwind-style classes, and React Hook Form with Zod for forms.
2. Plan the screens and navigation first (tabs, stacks, modals) in SCREENS.md, then build them in app/ with Expo Router. Use safe areas, platform-appropriate touch targets (44 pt minimum) and the keyboard-avoiding view on forms.
3. Store data with expo-sqlite or AsyncStorage for local-only apps. For a backend, follow the Full-stack App skill and call its API.
4. Preview fast: \`npx expo start --web\` and check it in the computer's browser at phone width. Fix layout there first, then say what still needs a real device (camera, push, haptics).
5. Share for a phone: \`npx expo start --tunnel\` and give the user the QR code to open in Expo Go.
6. Builds: an Android APK can be built locally with \`npx expo prebuild -p android\` then \`./gradlew assembleRelease\` in android/ when the Android SDK is present. iOS builds and store uploads need the user's own Expo and Apple accounts through EAS; never sign in or submit for them without explicit approval.`,
  },
  {
    name: "Installable Web App",
    description: "Make a site installable and offline-ready as a PWA",
    body: `Turn a Vite site into a Progressive Web App that installs on phones and desktops and works offline.

1. Add vite-plugin-pwa (in the npm cache) with registerType "autoUpdate". Fill the manifest: name, short_name, description, theme_color and background_color from the design tokens, display "standalone", start_url "/", and icons at 192 and 512 px plus a maskable one (make them from the logo with ImageMagick).
2. Cache the app shell and static assets with the plugin's precache. Cache API reads with a network-first strategy and images with cache-first and an expiry. Never cache authenticated responses for another user.
3. Add an offline fallback page and an in-app "new version available" refresh prompt.
4. Add the iOS tags (apple-touch-icon, apple-mobile-web-app-capable, status bar style).
5. Verify with a production build and preview: the manifest loads, the service worker registers, and the page still loads after going offline in the browser's devtools. Report the installability result.`,
  },
  {
    name: "Debug and Fix",
    description: "Find the real cause of a bug or failing build and fix it",
    body: `Fix causes, not symptoms. Never guess-and-check blindly.

1. Reproduce it first: run the exact command or click path and capture the full error, stack trace, browser console and failed network requests (Playwright or the computer's browser devtools). If you cannot reproduce it, say what you tried and ask for the missing step.
2. Read the error from the bottom of the stack up to the first line in this project's code. Open that file and the code that calls it.
3. Form one hypothesis, test it with the smallest check (a log line, a single test, \`node -e\`), and keep notes of what you ruled out.
4. Common causes to check early: wrong import path or casing, a missing env variable, a version mismatch (\`npm ls <pkg>\`), stale caches (delete node_modules/.vite or .next), async code not awaited, a server not running or on another port, CORS, and type errors hidden by \`any\`.
5. Make the smallest fix that addresses the cause. If the bug could come back, add a test that fails before the fix and passes after.
6. Rerun the original reproduction plus the build, type check and tests. Report the cause in one sentence, the fix, and how you verified it.`,
  },
  {
    name: "Tests and CI",
    description: "Add unit, component and end-to-end tests plus a CI workflow",
    body: `Add the tests a real team would expect, then run them.

1. Unit and component tests: Vitest with jsdom and @testing-library/react (all in the npm cache). Test logic and key components by behavior a user sees, not implementation details.
2. End-to-end: @playwright/test for the main user journeys (sign up, the core action, checkout or submit). Use role and label locators, not CSS selectors. Start the app with the config's webServer option.
3. API: test each route's success, validation error and permission denied.
4. Add scripts: test, test:e2e, typecheck (\`tsc --noEmit\`), lint. Run them all and fix failures before delivering.
5. CI: add .github/workflows/ci.yml that installs with the lockfile, then runs typecheck, lint, unit tests, build and Playwright, caching the package store. Pushing it to a repository needs the user's go-ahead.
6. Report what is covered, the results, and the riskiest untested area.`,
  },
  {
    name: "Deploy",
    description: "Publish a web app to a host and hand back a live link",
    body: `Deploying puts the app on the public internet, so get the user's explicit go-ahead and the account to use first.

1. Pick the host from the app: a static site (Vite build) goes to Cloudflare Pages, Netlify, Vercel or GitHub Pages; an app with a Node API goes to Vercel, Render, Railway or Fly.io; ask which the user already has an account with before choosing.
2. Prepare: a clean production build passes, environment variables are listed with placeholders in .env.example, the database points to a hosted one (Turso or Postgres) with migrations run, and SPA routes fall back to index.html.
3. Deploy with the host's CLI through npx (\`npx vercel\`, \`npx netlify-cli deploy\`, \`npx wrangler pages deploy dist\`), signing in with the user's account the way they choose. Never paste tokens into code or commit them.
4. Open the live URL, walk the main flow, and run the Site QA and Performance skill against it.
5. Hand back the live link, how to redeploy (one command or a push), and where the environment variables are set.`,
  },
];
