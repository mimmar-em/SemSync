# Run CourseTrack on Vercel

This directory is a self-contained Next.js application. Use Node.js 24.x and npm. Keep the lockfile. You need one Supabase project for authentication and durable progress. No ChatGPT subscription, Sites runtime or D1 binding is required.

## 1. Prepare Supabase

1. Create a dedicated Supabase project. Run [0001_progress.sql](supabase/migrations/0001_progress.sql) once in its SQL Editor as the project administrator. The migration creates a new table and intentionally fails if the table exists. Apply later changes in new migrations. Do not run the original SQLite migration here.
2. Enable the email provider. In Authentication settings turn off **Allow new users to sign up**. Under Users, create your owner with email and a strong password and confirm that address administratively. Keep registration disabled for a private tracker. Use the dashboard to manage access or recover the account. No public registration page is included.
3. Copy the project URL and publishable key from the project connection settings. These are the only two deployment variables. Use the same project and owner on every device.

## 2. Environment

Copy .env.example to .env.local for local use. On Windows PowerShell use `Copy-Item .env.example .env.local`. On macOS or Linux use `cp .env.example .env.local`.

| Variable | Required | Meaning |
| --- | --- | --- |
| NEXT_PUBLIC_SUPABASE_URL | Yes | HTTPS origin of your Supabase project, without an API path |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | Yes | Client-safe publishable key from that same project |
| IMPORT_EMAIL | Only during local transfer | Owner email. Remove after import. |
| IMPORT_PASSWORD | Only during local transfer | Owner password. Remove after import. |

Both NEXT_PUBLIC values are bundled for browsers. Never use a secret or service-role key. Never commit .env.local, session tokens or progress exports. The app uses the signed-in user's token and the database enforces row ownership. Changing either public setting requires rebuilding. Use separate Supabase projects for previews if you want isolated test data.

## 3. Run locally

From this directory, run the following commands.

```sh
npm ci
npm test
npm run dev
```

Visit [localhost](http://localhost:3000) and sign in. For a production check, stop the development server and run the following commands.

```sh
npm run build
node tests/api-smoke.mjs
npm start
```

The smoke test runs a local mock of Supabase Auth and REST plus the compiled production API on ports 50121 and 50122. It uses synthetic records. The unit tests use embedded PostgreSQL with simulated auth roles and check anonymous denial, cross-account isolation, upserts, database constraints and curriculum rules. Neither test suite needs real credentials.

## 4. Deploy

1. Push only this directory to a private Git repository. If using the entire export in a private repository, select **vercel** as Vercel's Root Directory. If you copied its contents into the repository root, use the root.
2. Import the repository in Vercel. Select Next.js and Node 24.x. Use the included build script and default Next.js output settings. Keep server functions enabled.
3. Set the two NEXT_PUBLIC variables in the intended deployment environment before building. Deploy. Set the Supabase Auth Site URL to your HTTPS production origin. Password sign-in uses no OAuth callback.
4. Sign in from two devices using the same account. Check ENG102 on one, then focus the other tab or wait about 12 seconds. Confirm three credits and ENG103 availability. Undo the test if appropriate. Sign out on shared devices.

## Optional transfer from the original private site

The source archive contains no personal records. A new account starts blank. Perform the transfer before making edits in the destination.

1. While signed in as the original owner, open the [private progress endpoint](https://nsu-cse-tracker-fh27.team-lastslice.chatgpt.site/api/progress) in a browser. Save only its JSON object as progress.json in this directory. A valid example is `{"ENG102":"done","MAT120":"active","name":"BUS 101"}`. If the object is empty, skip the import. Do not copy a login page or any cookies.
2. Temporarily add IMPORT_EMAIL and IMPORT_PASSWORD to .env.local for the intended Supabase owner. Quote values using Node dotenv syntax. Keep these local only.
3. Run `npm run import -- progress.json` from this folder. The script validates course codes and values, signs in as the owner, refuses a nonempty destination and inserts the rows together. It never clears or overwrites existing rows. No administrator key is used.
4. Remove the temporary import credentials and secure or delete the JSON file. Reload the tracker and compare counts. The two deployments are independent after transfer.

## Source map and sync

- app/page.tsx creates the browser auth client, handles password login, listens for session changes and supports device-local sign-out.
- app/Tracker.tsx contains the original dashboard and progress interactions. It fetches on mount, focus and every 12 seconds while visible. Changes save one key at a time and refresh the snapshot. Changes to the same key resolve by last successful write. There is no offline write queue. If a save fails, reconnect and check the stored status before retrying.
- app/courses.ts contains 89 checklist entries, category targets, prerequisites, electives, fractional credits and capped totals. app/globals.css, app/layout.tsx and public/ provide presentation and assets.
- app/api/progress/route.ts verifies the bearer token using getUser. GET returns a private JSON dictionary. POST also requires x-track set to 1 and accepts a JSON object with code and value. Allowed status values are done, active or an empty string. The name key stores the elective label up to 80 characters. A successful write returns the refreshed dictionary. An unauthenticated call returns 401, missing write header 403, invalid input 400 and unavailable configuration or database 503.
- supabase/migrations/0001_progress.sql contains the schema, grants and policies. The composite primary key prevents duplicate records per account. Deleting the Supabase user cascades to that user's records.

If login fails, verify the confirmed owner, project URL and publishable key. If reads or writes fail, confirm the SQL migration ran on that project and the session is valid. Do not disable row-level security to troubleshoot.

## Verification and references

The export passed a Next.js production build, three automated tests and the mock HTTP smoke test locally. Real Supabase credentials and an actual Vercel deployment were not used. Perform the two-device check above after configuration.

[Supabase Auth](https://supabase.com/docs/reference/javascript/auth-signinwithpassword) · [Row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security) · [API keys](https://supabase.com/docs/guides/getting-started/api-keys) · [Vercel build settings](https://vercel.com/docs/builds/configure-a-build)
