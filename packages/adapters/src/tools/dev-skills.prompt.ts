/**
 * Built-in skills for full-stack web and app development on the bot's computer.
 * Generic how-tos only; the packages they default to are baked into the computer image's
 * npm cache (web-warmup/stack and web-warmup/frameworks), so new projects install from it in seconds.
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
  {
    name: "React Best Practices",
    description: "Write clean, fast, accessible React: components, state, hooks, perf",
    body: `Write React the way a senior front-end engineer reviews it. Apply this to every React build and when asked to refactor or speed up a React app.

1. Components: small and named for what they show, props typed with TypeScript, one component per file once it passes about 150 lines. Composition over configuration: pass children and slots instead of piles of boolean props. Keep presentational and data-fetching parts apart.
2. State: keep it as local as possible and derive instead of duplicating (compute from props or state during render, never sync with an effect). Server data lives in TanStack Query, URL state in the router's search params, forms in React Hook Form with Zod, and shared client state in context or Zustand only when it is truly global.
3. Effects: only for syncing with something outside React (subscriptions, timers, the DOM). No effect chains, no fetching in effects when a query library or a server component can do it, and always clean up.
4. Performance: measure first with the React DevTools profiler. Then fix the cause: stable keys from data ids, lists over about 100 rows virtualized (TanStack Virtual), heavy routes and components lazy-loaded with \`lazy\` and \`Suspense\`, images sized and lazy. Reach for memo, useMemo and useCallback only where the profiler shows wasted renders, or let the React Compiler handle it when the project uses it.
5. Accessibility: semantic elements before divs, labels on every input, buttons for actions and links for navigation, focus management in dialogs (use Radix or shadcn/ui primitives), and keyboard support for every interaction.
6. Errors and loading: an error boundary per route, a loading and an empty state for every async view, and user-facing messages instead of raw errors.
7. Finish by running the type check, the linter and the build, and fix every warning you introduced.`,
  },
  {
    name: "Next.js App",
    description: "Build a Next.js App Router site or app with server components and SEO",
    body: `Use Next.js when the user asks for it, or needs server rendering, SEO-heavy pages, or API routes beside the front end. Otherwise the Full-stack App skill's Vite setup is lighter.

1. Scaffold: \`npx create-next-app@latest <name> --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --yes\` (next, react and react-dom are in the npm cache). Add shadcn/ui with \`npx shadcn@latest init\` when the design needs components.
2. Structure with the App Router: app/ routes with layout.tsx, page.tsx, loading.tsx, error.tsx and not-found.tsx; route groups for sections; components/ and lib/ under src/.
3. Server first: pages and data fetching are server components by default; add "use client" only to leaves that need state, effects or browser APIs. Fetch on the server, mutate with Server Actions validated by Zod, and revalidate with \`revalidatePath\` or \`revalidateTag\`. Never import secrets into client components; only NEXT_PUBLIC_ variables reach the browser.
4. Data: Drizzle with SQLite or Postgres as in the Full-stack App skill, or the Supabase Backend skill when the user wants hosted auth and storage.
5. SEO and speed: \`generateMetadata\` per page, an opengraph-image, sitemap.ts and robots.ts, next/image for every image, next/font for fonts, and static rendering wherever the data allows.
6. Run \`npm run build\` and fix every type and lint error, then \`npm start\` and walk the main flow in the browser at phone and desktop widths. Deploy with the Deploy skill (Vercel fits Next.js best).`,
  },
  {
    name: "Supabase Backend",
    description: "Add Supabase auth, Postgres, storage and realtime to a web or mobile app",
    body: `Use Supabase when the user wants hosted auth, a Postgres database, file storage or realtime without running a server.

1. Project: use the user's Supabase project URL and anon key (ask them to connect it; never ask for the service role key in chat). For local work, \`npx supabase init\` and \`npx supabase start\` run the whole stack in Docker when Docker is available.
2. Schema as migrations: \`npx supabase migration new <name>\`, write SQL tables with primary keys, foreign keys, created_at defaults and indexes on what you filter by. Apply with \`npx supabase db push\` (remote) or \`db reset\` (local). Generate types: \`npx supabase gen types typescript --local > src/lib/database.types.ts\`.
3. Row Level Security on every table, always: \`alter table ... enable row level security\` plus policies such as \`using (auth.uid() = user_id)\` for read and \`with check (auth.uid() = user_id)\` for writes. Test that one user cannot read another's rows before calling it done.
4. Client: \`@supabase/supabase-js\` with the anon key in the browser, \`@supabase/ssr\` for Next.js cookies and server components. The service role key stays server-side only, in an untracked .env.
5. Auth: email and password or magic link first, OAuth providers when asked; protect routes on the server, and show signed-in, signed-out and loading states.
6. Storage buckets with policies for uploads, realtime channels for live lists, and Edge Functions only for server work that needs secrets (webhooks, payments, calling AI APIs).
7. Walk sign up, create, read, update and delete end to end in the browser, then deploy the front end with the Deploy skill.`,
  },
  {
    name: "Flutter App",
    description: "Build a cross-platform Flutter app for Android, iOS, web and desktop",
    body: `Use Flutter when the user asks for it or already has a Flutter project. For a React-based phone app use Cross-platform Mobile App instead.

1. Toolchain: check with \`flutter --version\`. If missing, install the stable SDK once (\`git clone https://github.com/flutter/flutter.git -b stable --depth 1 ~/flutter\`, add ~/flutter/bin to PATH, run \`flutter doctor\`), and use the Android SDK in $ANDROID_HOME for APK builds.
2. Scaffold: \`flutter create --org com.example --platforms android,ios,web <name>\`. Structure lib/ by feature (feature/screens, feature/widgets, feature/data), with go_router for navigation, Riverpod for state, dio or http for APIs, and freezed with json_serializable for models when the data is non-trivial.
3. Design with Material 3: a ThemeData built from a ColorScheme.fromSeed of the brand color, light and dark themes, text styles from the theme, and responsive layouts with LayoutBuilder for tablet and web.
4. Data: shared_preferences or drift (SQLite) for local data, supabase_flutter or Firebase only when the user wants a hosted backend, or the API from the Full-stack App skill.
5. Quality: \`flutter analyze\` clean, widget tests for the main screens with \`flutter test\`.
6. Preview fast with \`flutter run -d web-server --web-port 8080\` and check it in the computer's browser at phone width. Build an APK with \`flutter build apk --release\` and attach it. iOS builds need a Mac and the user's Apple account; say so instead of attempting them.`,
  },
  {
    name: "Browser Extension",
    description: "Build a Chrome, Edge or Firefox extension with Manifest V3",
    body: `Build a working Manifest V3 extension, loadable in one step.

1. Scaffold with WXT (in the npm cache): \`npx wxt@latest init <name> --template react --pm npm\`. It handles the manifest, hot reload, and Chrome and Firefox builds. For a tiny extension a hand-written manifest.json with plain JS is fine.
2. Pick the parts it needs: popup (quick actions), options page (settings), side panel, content script (reads or changes pages), background service worker (events, alarms, network, messaging), context menu items.
3. Permissions: ask for the fewest. Prefer \`activeTab\` over broad host permissions, list exact host_permissions when needed, and explain each permission in the README. Never collect browsing data the feature does not need, and never send it anywhere without telling the user.
4. Messaging between parts with \`browser.runtime.sendMessage\` and typed message shapes; store settings with \`storage.sync\`. Service workers stop when idle, so keep state in storage, not in variables.
5. Test: \`npm run build\`, load .output/chrome-mv3 as an unpacked extension in the computer's Chromium (\`--load-extension\`), and try the main flow on a real page. Run \`npm run zip\` and attach the zip, with steps to install it unpacked; publishing to the Chrome Web Store needs the user's own developer account.`,
  },
  {
    name: "Desktop App",
    description: "Turn a web app into a Windows, macOS and Linux desktop app with Tauri",
    body: `Ship a small, native-feeling desktop app from a web front end.

1. Default to Tauri 2 (tiny bundles, Rust backend): \`npm create tauri-app@latest <name> -- --template react-ts --manager npm --yes\`, or add it to an existing Vite app with \`npm i -D @tauri-apps/cli && npx tauri init\`. It needs Rust (\`curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y\`) and on Linux the webkit2gtk and libayatana-appindicator dev packages. Use Electron instead only when the user asks or needs Node APIs throughout.
2. Keep the app logic in the web front end; put file system, shell and OS work behind Tauri commands with narrow capabilities in src-tauri/capabilities, never blanket permissions.
3. Desktop polish: window size and min size, a real app icon (\`npx tauri icon icon.png\`), native menus and shortcuts, remembered window state, a system tray only when it helps, and auto-update only with the user's own signing keys.
4. Build: \`npx tauri build\` makes the installer for the computer's OS (Linux .deb and .AppImage here). Windows and macOS installers need those systems or CI; offer a GitHub Actions workflow with tauri-action that builds all three, and code signing with the user's own certificates.`,
  },
];
