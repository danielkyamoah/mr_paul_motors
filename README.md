# Mr. Paul Motors

## Supabase setup

1. Create a Supabase project.
2. In Supabase SQL Editor, run `supabase.sql`.
3. In Supabase Authentication > Users, create the admin email and password.
4. Open `supabase-config.js` and replace `YOUR_SUPABASE_PROJECT_URL` and `YOUR_SUPABASE_ANON_KEY`.
5. Never put a Supabase service-role key in frontend files.

## Run locally

Open `index.html` through a local server, for example:

```powershell
python -m http.server 5500
```

Then visit `http://localhost:5500` and `http://localhost:5500/admin.html`.

## Deploy to Vercel

Import this folder as a static project. Vercel does not require framework configuration. Deploy, then add the Vercel domain to the Supabase allowed redirect URLs if password auth redirects are used.
