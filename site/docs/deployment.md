# Deploying on Dokploy

Shad Digital VPS (`72.61.206.65`), Dokploy at https://app.shad.digital, apps
built from this repo's `Dockerfile`. Each project starts with **two apps, each
with its own Postgres database**, and finishes with one:

| | Staging (Phases 0–5) | Live before launch | After launch |
|---|---|---|---|
| App | `<slug>-staging` | `<slug>-live` (coming soon only) | the staging app, renamed `<slug>-live` |
| Branch | `staging` | `main` | `main` |
| Domain | `<slug>-staging.shad.digital` | client domain (+ `www` → bare) | client domain; the staging address redirects to it |
| `COMING_SOON` | `false` | `true` | `false` (`true` during the final check) |
| Coming soon → "Show the coming soon page" | off (the seed turns it off) | on (never seeded) | off: the client can turn it on again to hide the site |
| `NOINDEX` | `true` | `false` | `false` |
| Basic auth | none: clients open the link directly; `NOINDEX` keeps it out of search | none | none |

Work is committed to `staging`; a pull request `staging` → `main` updates live.
Migrations run when each app starts. At launch the staging app, with all the
content, becomes the live app (section 6), so nothing has to be copied.

## The Dokploy helper (do this once per machine)

Claude Code talks to Dokploy through `scripts/dokploy.py`. Copy it to
`~/.config/dokploy/dokploy.py` and put the API key in
`~/.config/dokploy/credentials.env`:

```
DOKPLOY_URL=https://app.shad.digital
DOKPLOY_API_KEY=<Dokploy → Settings → Profile → API keys>
```

Then allow it in Claude Code (`/permissions` → Allow →
`Bash(python3 /home/<user>/.config/dokploy/dokploy.py:*)`). Without this,
the auto-mode permission check blocks domain, certificate and deploy changes
even after you say yes in chat. The helper hides secrets in everything it
prints. Commands:

```
python3 ~/.config/dokploy/dokploy.py get  <endpoint> [key=value ...]
python3 ~/.config/dokploy/dokploy.py post <endpoint> '<json>'
python3 ~/.config/dokploy/dokploy.py set-env <applicationId> KEY=value ...
```

Run each as one plain command (no pipes or `&&`), or the permission rule
doesn't match. The API's endpoints are listed in Dokploy's OpenAPI document
(Settings → API).

Write secrets as `{{NAME}}` in a `post` body or a `set-env` value, for example
`"databasePassword":"{{STAGING_POSTGRES_PASSWORD}}"`. The helper fills them in
from `~/.config/dokploy/*-secrets.env`, so they never appear in a command or
the transcript.

## 1. Secrets

Per app (staging and live never share them). Keep them in
`~/.config/dokploy/<slug>-secrets.env` and the password manager, never in the
repo:

| Name | Command |
|---|---|
| Postgres password | `openssl rand -hex 24` |
| `PAYLOAD_SECRET` | `openssl rand -hex 32` |
| `PREVIEW_SECRET` | `openssl rand -hex 32` |
| `CRON_SECRET` | `openssl rand -hex 32` |

`PAYLOAD_SECRET` also encrypts the API keys stored in Site settings: change it
and those keys must be re-entered.

## 2. DNS

`<slug>-staging.shad.digital`, the client domain and `www` must resolve to
`72.61.206.65` before Let's Encrypt can issue certificates (check with
`getent hosts <domain>`). DNS changes are Shad's: Claude's permission check
blocks them.

## 3. Project and databases

1. Create the Dokploy project **<Client name>**, with environments `staging`
   and `production`.
2. In each, create a **PostgreSQL** service: image `postgres:17`, database
   `payload`, user `payload`, password from step 1, **no external port** (the
   app reaches it over Dokploy's internal network).
3. Deploy each; its **Internal Connection URL** is the app's `DATABASE_URI`.

## 4. Apps

Use the **shad-digital-server** GitHub provider (the Dokploy GitHub App on the
shad-digital organisation; providers on a personal account can't see org
repos). For each app:

1. **Source:** GitHub, `shad-digital/<repo>`, branch per the table. **Build
   type:** Dockerfile (`Dockerfile`, context `.`). **Auto deploy** on.
2. **Environment:**

   ```
   DATABASE_URI=<internal connection URL>
   PAYLOAD_SECRET=<step 1>
   PREVIEW_SECRET=<step 1>
   CRON_SECRET=<step 1>
   NEXT_PUBLIC_SERVER_URL=https://<slug>-staging.shad.digital   # live: https://<domain>
   COMING_SOON=false                                            # live: true (forces the coming soon page on)
   NOINDEX=true                                                 # live: false
   ```

   No build-time variables: the build never touches the database, and the
   switches are read at runtime. Email and spam protection keys go in the
   admin (Email → Sending, Site settings → Spam protection), not here.
3. **Mounts:** two **Volume** mounts (not bind mounts; a named volume takes the
   image folder's ownership, so the app can write to it):
   `<slug>-<env>-media` → `/app/public/media` and `<slug>-<env>-cvs` →
   `/app/private/cvs`. Include both in backups.
   With `storage: 's3'` in `src/site.config.ts` no volume is needed: set the `S3_*` variables
   (`.env.example`) to a private bucket and its keys (Garage on the VPS: one bucket and key per
   app), and include the bucket in backups instead.
4. **Domains:** port `3000`, HTTPS, Let's Encrypt. Live: the bare domain plus
   `www`, with a permanent redirect `^https?://www\.<domain>/(.*)` →
   `https://<domain>/${1}`.
5. **Deploy.** The first build takes several minutes; the deploy log shows the
   migrations applied. The `HEALTHCHECK` hits `/next/health` (app + database).
6. **First admin user:** open `/admin` straight away and create it (the first
   visitor to an empty install gets to). Use `hello@shad.digital`.
7. **Seed staging** (once, before anyone edits): `set-env <id> ALLOW_SEED=true`
   and `application.reload`. On boot the app seeds itself if it has no pages
   (`src/instrumentation.ts`; it never touches a site with content), and the
   admin dashboard shows **Seed the database** for a reseed. Then remove
   `ALLOW_SEED` and reload again: the button disappears and `/next/seed`
   refuses requests.

## 5. Check

| Check | Staging | Live before launch |
|---|---|---|
| `curl -I https://<domain>/` | `200`, `X-Robots-Tag: noindex, nofollow` | `200`, coming soon page |
| `/robots.txt` | `Disallow: /` | `Disallow: /` until Site settings → SEO → "Hide the whole site" is off at launch; then `Allow: /`, sitemap listed |
| `/admin` | Payload login | Payload login |
| Any public URL | the site | coming soon page (the site, when logged in: the login is checked, not just the cookie) |
| `/privacy-policy` | the policy page | coming soon page with the policy open as a popup |

## 6. Launch: the staging app becomes the live app

The content was entered on staging, so make that app the live one instead of
copying the database (Dokploy's API can't restore databases, and copying needs
root on the VPS). Content, images and the encrypted keys all stay where they
are.

1. Merge the release pull request `staging` → `main` (`gh pr merge`).
2. Old live app: delete its redirect and both domains (`redirects.delete`,
   `domain.delete`), then `application.stop`.
3. Staging app:
   - `application.saveGithubProvider` with `branch: "main"`
   - `set-env <id> NEXT_PUBLIC_SERVER_URL=https://<domain> COMING_SOON=true NOINDEX=false`
   - `domain.create` for the domain and `www` (port 3000, https, letsencrypt)
   - `redirects.create`: `www` → bare domain, and
     `^https?://<slug>-staging\.shad\.digital/(.*)` → `https://<domain>/${1}`
   - `application.deploy`
4. Check the certificates (`openssl s_client -servername <domain> …`), the
   redirects, and that the public sees coming soon while a logged-in editor
   sees the site.
5. Delete the old live app and its empty database (`application.delete`,
   `postgres.remove`). Rename the staging app and database to `<slug>-live`
   and move them to the production environment (`application.update`,
   `application.move`, `postgres.update`, `postgres.move`). Their internal
   names still start `<slug>-staging-`; note that in the project's docs.
6. QA on the live domain while logged in (`PREVIEW=1 pnpm qa:crawl https://<domain>`,
   `pnpm qa:lighthouse`, a test enquiry and application, "Send a test email to me").
7. `set-env <id> COMING_SOON=false` and redeploy (or merge the next release). The Coming soon
   global's switch, off since staging, then decides: switching it on in the admin hides the site
   again (takes a few seconds), with no deploy. Then switch off Site settings → SEO → "Hide the
   whole site" (on until launch), so robots.txt allows crawlers and pages drop their noindex.
8. Search Console: verify the domain (DNS is simplest) and submit
   `https://<domain>/sitemap.xml`. Run Google's Rich Results Test on the home
   page, a service, an article and a job.

After launch there is no staging site. Check changes locally with a
production build (`pnpm build && pnpm start`) before each pull request.

## 7. Backups

Before launch, set up off-server backups of the live database (Dokploy →
database → Backups, to an S3-compatible destination such as Backblaze B2 or
Cloudflare R2) and of the media and CV volumes (Dokploy volume backups).

## 8. Google Maps (the maps module)

Maps and address suggestions need two API keys from a Google Cloud project with billing on (Google
asks for a card even within its free monthly allowance). Make them in the client's own Google
account, at console.cloud.google.com:

1. Create a project ("<Client> website"), turn on billing, then under APIs and services → Library
   enable **Maps Embed API** and **Places API (New)**
2. **Maps key** (Credentials → Create credentials → API key): Application restrictions → Websites:
   the live domain with and without `www.`, and the staging domain, each as `https://<domain>/*`;
   API restrictions → Maps Embed API only. It shows in the page source, which is why it's locked
   to these addresses and to maps
3. **Address lookup key**: Application restrictions → IP addresses: the VPS's public address; API
   restrictions → Places API (New) only. It's kept encrypted and never leaves the server
4. Limits, so a mistake or abuse can't run up a bill: Billing → Budgets and alerts, a small monthly
   budget (for example £10) emailing the client and Shad Digital; and Places API (New) → Quotas, a
   daily cap on Autocomplete and Place Details requests (for example 1,000). The Maps Embed API has
   no charge
5. Add the maps wording to the privacy policy first (`docs/architecture.md` → Maps and addresses),
   then in Site settings → Features → Google Maps paste both keys and switch on "Use Google Maps"

A staging copy of live has its own `PAYLOAD_SECRET`, so a copied address lookup key can't be read
there: paste it again in staging's admin to test suggestions.

## 9. Newsletters (the newsletters module)

1. In the client's Resend account: API Keys → a new key with **Full access** (contacts, segments
   and broadcasts need it; the sending key under Email → Sending can stay "Sending access")
2. Webhooks → add `https://<live domain>/next/resend-webhook` for the **contact.updated** event, and
   copy its signing secret (`whsec_…`)
3. Leave open and click tracking off (Domains → the domain → Tracking): it needs people's consent,
   and the site doesn't use it. Check Resend's plan: broadcasts stop when the contacts stored are
   over the plan's limit
4. Add the newsletter wording to the privacy policy first (`docs/architecture.md` → Newsletters)
5. On live: Email → Newsletter, paste the key and the secret (and a reply-to address if replies
   shouldn't go to the sender); Site settings → Features → Newsletters on; then Subscribers → "Copy
   everyone to Resend" once, so the existing list is in the segment

A staging copy of live can't read live's encrypted keys and uses its own `-staging` segment (it has
`EMAIL_OVERRIDE_TO`). To test there, paste the full access key again, add a second webhook for the
staging address and paste its secret, and only put addresses on the `EMAIL_OVERRIDE_TO` domain on
staging's list: it refuses to send otherwise.

## 10. Staging: a copy of live (after launch)

Once live has real content, build and test on a copy of it instead of a staging database of its
own. Content is only ever entered on live; the staging copy is thrown away at each refresh, and
code only travels `staging` → pull request → `main`. Database changes reach live as committed
migrations only (`docs/PLAYBOOK.md` → Content changes by migration).

**Set up once** (Dokploy, the project's `staging` environment):

1. On live's Postgres, a read-only login for the refresh: `CREATE ROLE live_reader LOGIN PASSWORD
   '…'; GRANT pg_read_all_data TO live_reader;` (password in the secrets file, never in a command)
2. A staging Postgres and a staging app on the `staging` branch with its own `PAYLOAD_SECRET`,
   `NOINDEX=true`, `COMING_SOON=false` and `EMAIL_OVERRIDE_TO`, and its own media volume
3. A compose service `<slug>-staging-refresh` from `deploy/refresh-staging.compose.yml` on the
   `staging` branch, **auto deploy off**, with `LIVE_DB_HOST`, `LIVE_DB_NAME`, `LIVE_DB_USER`
   (`live_reader`), `LIVE_DB_PASSWORD`, `STAGING_DB_HOST`, `STAGING_DB_NAME`, `STAGING_DB_USER`,
   `STAGING_DB_PASSWORD`, `LIVE_MEDIA_VOLUME` and `STAGING_MEDIA_VOLUME` in its environment

**Refresh** (before work starts, before each review on staging, and right before a pull request
that carries migrations, so they are tested on a current copy of live):

1. `application.stop` on the staging app
2. `compose.deploy` on the refresh service. It refuses while anything is connected to staging's
   database; it dumps live, then in one transaction replaces staging's database with it and clears
   form submissions, subscribers, job applications and CVs, orders, customers and their log-ins,
   and admins' two-factor records (sealed with live's secret), and switches off "Run analytics on
   staging too". Any failure leaves staging as it was. Only then does it copy live's media
3. Check both containers' logs: `database copied: <pages> pages, <users> users, latest migration
   <name>` and `media copied: <n> files`, both exited 0. `refusing: … stop the staging app first`
   means step 1 was missed; it also refuses when the staging database or media volume is set to
   live's. Either way nothing was changed
4. `application.start`: staging applies any migrations the `staging` branch has that live doesn't
   yet

Keys saved in the admin come across encrypted with live's `PAYLOAD_SECRET`, which staging can't
read (they read as empty): paste test keys again in staging's admin to try email, Turnstile, maps
or newsletters there.

## 11. Google reviews (the reviews module)

Shows the business's own reviews from its Google Business Profile, through Google's Business Profile
APIs (free). One Google Cloud project and one OAuth client, Shad Digital's, serve every client site;
each client signs in once from their site's admin, so each site holds only its own client's access.

**Once, for Shad Digital** (console.cloud.google.com, in Shad Digital's Google account):

1. Create a project ("Shad Digital websites") and note its **project number** (Dashboard). No
   billing is needed
2. Ask Google for access: the [GBP API contact form](https://support.google.com/business/contact/api_default),
   "Application for Basic API Access", with the project number. Google wants the person applying to
   manage a Business Profile that has been verified for 60 days or more and lists a website (Shad
   Digital's own, or a client's with Shad added as a manager), and the email used must be an owner
   or manager of that profile. Describe the use plainly: "Showing each client's own Google reviews on
   their website, refreshed every 6 hours; read only". Until Google approves, every request is
   refused for quota (0 a minute) and the connection panel says so; approved, the quota is 300 a
   minute (APIs and services → Quotas). Approval can take a couple of weeks
3. APIs and services → Library: enable **My Business Account Management API** and **My Business
   Business Information API**, and, once approved (it only appears then), **Google My Business API**
4. Google Auth Platform → Branding: app name "Shad Digital websites", support email, shad.digital's
   home page and privacy policy, authorised domain `shad.digital`. Audience: user type **External**,
   then **Publish app** to "In production" (in "Testing", sign-ins end after 7 days). Data access:
   `.../auth/business.manage`, `openid`, `email`. If Google lists the scope as sensitive, sign-in
   shows "Google hasn't verified this app" until the app is verified (Google Auth Platform →
   Verification centre): the client clicks Advanced → Continue, or verify the app once for every site
5. Google Auth Platform → Clients → Create client → **Web application**. Authorised redirect URIs:
   each site's `https://<domain>/next/google-reviews/callback`, for staging and live (the connection
   panel shows the exact address). Copy the client ID and secret into Shad Digital's password manager

**For each site:**

1. Add the site's staging and live callback addresses to the OAuth client (step 5)
2. Add the reviews wording to the privacy policy first (`docs/architecture.md` → Google reviews)
3. Site settings → Features → Google reviews: switch on "Show Google reviews", paste the client ID
   and secret, save, then **Connect with Google**. Sign in with the Google account that owns or
   manages the business profile (the client, on a call; or the client adds Shad Digital as a manager
   of the profile first). With several profiles, choose the one to show
4. Choose which new reviews show by themselves (four and five stars to start with) and how names
   read, then check Google reviews: tick or untick any review. Reviews sections show the ticked ones
   wherever "Show Google reviews" is on

The copies are refreshed every 6 hours, a review deleted on Google goes from the site at the next
refresh, and a copy not refreshed for 30 days stops showing (Google's policy: its content may only
be kept for a limited time). Disconnecting forgets the site's sign-in and deletes every copy. It
doesn't revoke the sign-in at Google: that ends the Google account's whole grant to Shad Digital's
client, cutting off every site connected with the same account, live and staging. The account's
owner can remove "Shad Digital websites" from their Google account (Security → Third-party apps)
once no site uses it. A staging copy of live has its own `PAYLOAD_SECRET`, so live's sign-in can't
be read there: connect again on staging to test, or leave it disconnected (copies older than 30
days are deleted either way).
