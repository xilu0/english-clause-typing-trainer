# Enable GitHub sign-in and progress sync

Guest practice works without configuration. To enable sync, use one Supabase project and one GitHub OAuth app for this site. Learners only need a GitHub account.

## Connect the site

1. Create or select a project in the [Supabase dashboard](https://supabase.com/dashboard). In the SQL Editor, run the [progress migration](../supabase/migrations/20261221122914_create_progress.sql) once. It creates `public.progress` with [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security). Keep the Data API enabled for the public schema.
2. In Supabase Authentication, open the [GitHub provider](https://supabase.com/docs/guides/auth/social-sign-in/auth-github) and copy its callback URL. It usually looks like `https://<project-ref>.supabase.co/auth/v1/callback`.
3. [Register a GitHub OAuth app](https://github.com/settings/applications/new). Use your site as the homepage. Paste the Supabase callback into **Redirect URI** (also called **Authorization callback URL**). Leave **Allow wildcard matching** and **Enable Device Flow** unchecked. Register the app and generate a client secret. Enter the client ID and secret only in the Supabase GitHub provider settings. Enable GitHub and save. The app requests no repository or Gist permissions.
4. In Supabase Authentication, set **Site URL** to the production site. Add exact [redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls) for each app location, including the path and trailing slash. For example, allow `http://localhost:5173/` for local development and `https://example.org/clause-studio/` for a site under a subpath. The browser returns to the same origin and path where it started login.
5. Copy [.env.example](../.env.example) to `.env.local`. Set `VITE_SUPABASE_URL` to the project URL and `VITE_SUPABASE_PUBLISHABLE_KEY` to its [publishable key](https://supabase.com/docs/guides/getting-started/api-keys). Vite embeds these values in the site. Never put a GitHub client secret, Supabase secret key or service role key in the browser build.
6. Restart `npm run dev`. For production, set the same two variables in the build environment and rebuild with `npm run build`. Deploy the resulting `dist/` files.

## Verify sync

- Complete a sentence as a guest. Select **GitHub 登录** and finish login in the same browser. Choose **导入访客进度** to copy built-in results. This replaces existing account results after confirmation. The guest save remains available after sign-out.
- Sign in to the same account in another browser. Check module completion in **学习统计**. The current draft, settings and custom songs are separate on each device.
- Disconnect the network while practicing. Once connected, click the status and **立即同步**. Pending results also retry every 30 seconds, on reconnect, and at the end of a smart round.
- To test a conflict, practice on two offline devices. Sync one and then the other. Export each version before choosing which one to keep. The app never adds overlapping totals.
- Sign out and check the guest save. Use another GitHub account to verify that it starts with separate results.

## Data and recovery

The app caches account data in the browser, including pending changes. Signing out ends this browser session and keeps the local cache. On shared computers, sync or export before clearing site data. Clearing site data also removes guest saves and local songs.

Each account owns one row. A database trigger changes its revision on every update. Writes and deletes require the revision the app last saw. If a newer app saved unknown exercise IDs, sync pauses to protect them. Update the client before retrying. The database limits each snapshot to 2 MiB of JSON as serialized by PostgreSQL. Long recall histories can reach this limit. If uploads keep failing, export a local backup and check database errors and quotas.

**删除云端进度** deletes synced results for this account. Other devices clear those results on their next sync. Devices with unsent results show a conflict. This action keeps local songs, settings, typing statistics and the separate guest save.
