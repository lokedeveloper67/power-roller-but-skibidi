# Accounts and your old data

Your site was on Ideavo. Two things matter here, and they are separate:

1. **The code** already came across (this repo).
2. **The data** — accounts and roll counts — did **not** live on Ideavo's web hosting.
   It lived in the **Supabase project** that Ideavo connected to your app.

So there is nothing to "export" from this repository. `ideavo_project_with_cutscenes.zip`
contains source files only: no database dump, no credentials. To get your players back,
you point this app at that same Supabase project again.

---

## Why sign-up currently says "not connected"

`src/app/auth/page.tsx` only enables accounts when two environment variables exist.
They are read at build time, so the app can run without them (the roll itself always works).

| Variable | Where to find it |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → your project → **Project Settings → API → Project URL** |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | same page → **Publishable key** (older projects: the `anon` `public` key) |

Add both in **AppJet → Settings → Environment variables**, then redeploy. That is the
only thing standing between you and working sign-ups.

> Use the **publishable / anon** key only. Never put the `service_role` secret in a
> `NEXT_PUBLIC_*` variable — it would be shipped to every visitor's browser.

---

## Keeping your existing data (the good path)

If the Supabase project Ideavo used still exists, everything is still there: every
account, every username, every roll count.

1. Open <https://supabase.com/dashboard> and find that project (the one your Ideavo
   app was linked to — Ideavo's dashboard shows the connection too).
2. Copy its **Project URL** and **Publishable key**.
3. Paste them into AppJet's environment variables as shown above and redeploy.
4. Open the site, sign in with your old account. Your roll count is already in the
   `profiles` table, untouched.

Nothing is rewritten by this app, so the old rows simply become visible again.

### Make sure the schema matches

The app expects one table (`public.profiles`) and one function (`record_roll()`).
Run [`supabase/schema.sql`](supabase/schema.sql) in **Supabase → SQL Editor** once.

It is written to be safe on a live project: `create ... if not exists` and
`create or replace function` only. It never deletes, truncates or overwrites rows,
and it re-creates the sign-up trigger that fills in a new player's profile.

### Take a backup first (optional, recommended)

Supabase → **SQL Editor** → run this and use **Download CSV** on the result:

```sql
select p.id, p.username, p.roll_count, p.last_roll_at, p.created_at, u.email
from public.profiles p
left join auth.users u on u.id = p.id
order by p.roll_count desc;
```

That file is your leaderboard, safe somewhere other than a dashboard.

---

## If the old Supabase project is gone

Then the accounts themselves are gone too. Passwords are stored as hashes inside
Supabase's `auth.users` table, not in this app, so they cannot be rebuilt from the
zip or from the code. What you *can* do:

- Keep the exported CSV above as a record of who was on the leaderboard and with
  what score.
- Players sign up again with the same usernames.
- Roll counts can be re-applied by an admin in the Supabase SQL editor, for example:

```sql
update public.profiles p
   set roll_count = v.roll_count
  from (values ('OldUsername', 412)) as v(username, roll_count)
 where lower(p.username) = lower(v.username);
```

---

## Admin settings are a separate store

The admin panel (weather, luck multiplier, forced rarity, announcements) is saved in
`.data/global-settings.json` on the server, not in Supabase. On the Free plan that file
lives inside the container, so it resets to the committed defaults whenever the app is
redeployed. If you want those settings to survive redeploys permanently, that needs a
persistent disk (Starter plan or above) — say the word and I'll wire it up.
