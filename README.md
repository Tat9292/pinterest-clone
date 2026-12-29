# Bower

A visual pinboard: collect pictures and videos, arrange them on boards, follow people whose taste you like. Installable on phones and computers.

React, TypeScript and Vite on the front. Supabase handles the database, accounts and file storage. Vercel hosts it.

## What it does

- Masonry feed of the latest pins, plus a feed of people you follow
- Image and video pins, with resizing and video poster frames made in the browser before upload
- Public and private boards, saves, likes, comments, follows and notifications
- Search across titles, topics, descriptions and people
- Email and password accounts, with password reset
- Installable app with an offline shell and cached pictures
- Light and dark appearance, following the device

## Run it locally

```sh
npm install
cp .env.example .env.local   # fill in the two Supabase values
npm run dev
```

`npm run build` type-checks and builds to `dist/`.

## Database

The whole schema is in `supabase/migrations`. Apply it to a new Supabase project with `supabase db push`, or paste it into the SQL editor.

Every table has row level security. Like, save and comment counts and notifications are written by database triggers, and column-level grants stop clients from changing them directly.

| Storage bucket | Holds | Limit |
| --- | --- | --- |
| `media` | pin images, videos and thumbnails | 50 MB a file |
| `avatars` | profile photos | 2 MB a file |

Both buckets serve files by public URL. A private pin is hidden from everyone else in the app, but someone who has the exact address of its file could still open that file.

## Supabase settings to check

In **Authentication > URL Configuration**, set the Site URL to the live address and add `https://YOUR-DOMAIN/**` to the redirect URLs. Confirmation and password reset emails depend on it.

Supabase's built-in email service is meant for testing: it is heavily rate limited and may only deliver to members of your Supabase organization. Before inviting people, add your own sender under **Authentication > Emails > SMTP Settings**.
