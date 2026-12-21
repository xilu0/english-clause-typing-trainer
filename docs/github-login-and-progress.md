# GitHub sign-in and free progress storage

Research for Clause Studio, 2026-12-21. For implementation and setup, see [Enable GitHub sign-in](supabase.md).

**Start with [Supabase Auth for GitHub](https://supabase.com/docs/guides/auth/social-sign-in/auth-github) and Postgres.** Keep guest practice and JSON export. Offer sync when a learner signs in. The existing static site can use Supabase directly. Learners need no repository or database account. The app owner manages one Supabase project and one GitHub OAuth app.

This recommendation assumes a small pilot with regular use. If the app may sit idle for weeks, consider Firebase Spark or Cloudflare D1. Test sign-in and restore on the networks learners actually use before choosing a host.

## Free options

| Option | What the free plan includes | Main trade-off |
| --- | --- | --- |
| Supabase Auth + Postgres | [50,000 monthly active users, 500 MB database, 5 GB uncached outbound data per month](https://supabase.com/pricing) | Supabase can [pause a project after a week of low activity](https://supabase.com/docs/guides/deployment/going-into-prod). The owner can restore it from the dashboard. Keep independent [backups](https://supabase.com/docs/guides/platform/backups). |
| Firebase Authentication + Cloud Firestore | [Spark needs no payment details](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans). [1 GiB, 50,000 document reads and 20,000 writes per day, 10 GiB outbound per month](https://firebase.google.com/docs/firestore/quotas). | [GitHub sign-in](https://firebase.google.com/docs/auth/web/github-auth) works from the web app. Set [owner-only rules](https://firebase.google.com/docs/firestore/security/rules-conditions). Each document has a 1 MiB limit. [Offline writes to one document](https://firebase.google.com/docs/firestore/manage-data/enable-offline) can overwrite other edits. |
| Cloudflare Workers + D1 | [100,000 Worker requests per day](https://developers.cloudflare.com/workers/platform/limits/). [5 million rows read and 100,000 rows written per day](https://developers.cloudflare.com/d1/platform/pricing/). [500 MB per database, 5 GB total, 2 MB per row](https://developers.cloudflare.com/d1/platform/limits/). | Good fit if the project already uses Workers. Build or integrate the [OAuth callback](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps), sessions and access checks. Store the client secret in [Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/). |
| A private GitHub repository per learner | [GitHub Free includes private repositories](https://docs.github.com/en/get-started/learning-about-github/githubs-plans). Each file update creates a commit. | Useful for an optional manual backup. Each learner must grant write access. Old versions remain in Git history. |

### How GitHub storage would work

Use a dedicated private repository and [install a GitHub App only on that repository](https://docs.github.com/en/apps/using-github-apps/installing-a-github-app-from-a-third-party). Grant `Contents` write permission. Read the previous file SHA and send it with the [file update](https://docs.github.com/en/rest/repos/contents). If the file changed, fetch both versions before replacing anything.

Avoid asking for the OAuth [`repo` scope](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/scopes-for-oauth-apps). It grants broad access to private code. A shared repository would also need a server to enforce access per learner. GitHub generally limits [content creation](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api) to 80 requests per minute and 500 per hour. A [secret Gist](https://docs.github.com/en/get-started/writing-on-github/editing-and-sharing-content-with-gists/creating-gists) is readable by anyone with its URL.

## How much data would we store?

I simulated one correct recall pass in curriculum order with the working copy of [the typing model](../src/model.ts) and [the review model](../src/learning.ts). The simulation used `input()` for every character, a fresh draft per item and no custom songs. Each full snapshot passed `parseBackup()`. Sizes are compact UTF-8 JSON before compression or database overhead.

| Exercises | Character inputs | Full state | Completed counts + review memory | Counts + memory + recall history |
| ---: | ---: | ---: | ---: | ---: |
| 10 | 175 | 5,649 B | 2,136 B | 3,078 B |
| 100 | 6,579 | 49,890 B | 21,049 B | 30,309 B |
| 473 | 22,857 | 194,844 B | 103,251 B | 148,945 B |

At 1,000 learners, one full-course snapshot of counts, memory and history per learner would total about 149 MB. Fetching one per learner daily for 30 days would transfer about 4.47 GB before overhead or compression. That is close to the Supabase free outbound quota. Check the revision first and download only changed data. A write should return only the new revision. Measure actual database size and traffic during the pilot.

Recall history grows with repeated practice. Store older history in batches or keep aggregate counts for the review rates before the snapshot grows too large. With 1,000 daily learners and 10 round saves each, one write per round would use 10,000 writes per day. Extra retries, indexes and separate history writes can increase usage.

## Suggested first release

1. **Set up sign-in.** Register a GitHub OAuth app with the Supabase callback URL. Save the client secret in Supabase. Configure [allowed return URLs](https://supabase.com/docs/guides/auth/redirect-urls) for local development and production. Use the project URL and [publishable key](https://supabase.com/docs/guides/getting-started/api-keys) in Vite. Skip repository and Gist permissions.
2. **Keep one private snapshot per account.** Use `progress(user_id, revision, schema_version, payload, updated_at)` with `user_id` as the primary key. Enable [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security). Allow signed-in users to read, insert, update and delete only their own row. Check ownership on both existing and new rows using `auth.uid()`. Limit payload size on the server.
3. **Sync built-in practice results.** Include `completed`, `learning.memory` and `learning.history` for built-in exercise IDs. This preserves accuracy by exercise, review dates and recall results. Keep drafts, settings, custom songs and active rounds local. Word and key counts, focus time and session totals currently mix built-in and custom practice. Keep those device-specific initially and label them clearly. Split their sources before syncing them. Avoid combining cloud recall counts with local focus time for per-minute rates.
4. **Protect existing work.** Keep the guest save separate from each account's local cache and pending writes. On first sign-in, offer to import guest results. If both copies contain progress, show both and offer a backup before replacing either. Validate the cloud format separately. The [current import](../src/main.tsx) expects a full backup including a draft. Preserve unknown exercise IDs when a device has an older curriculum.
5. **Save locally on each key.** Queue a cloud save after a round, periodically during continuous practice, or on manual sync. Retry pending changes after reconnecting. Show pending, synced and failed states. Keep local practice available during outages. On sign-out, stop account sync and return to the guest save.
6. **Prevent silent overwrites.** Insert the first snapshot only if absent. For updates, match the expected revision and replace it with a fresh UUID in the same database operation. If no row matches, fetch the remote version and preserve both copies. Let the learner choose a version after export. Adding both sets of totals would count shared practice twice. Automatic merging would need unique IDs for new practice events.

Before release, test first login, guest import, account switching, and cloud deletion. Verify that account B cannot read or change account A's data. Practice offline on two devices and reconnect in reverse order. Check that neither copy disappears and that a failed upload survives a reload.
