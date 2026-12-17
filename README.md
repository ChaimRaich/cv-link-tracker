# CV Tracker

A small Next.js app that tells you whether anyone clicked the links inside your CV, grouped by the day you sent it.

A PDF cannot report that it was opened. What can be measured is a click on a link inside it. This app swaps the web links in your CV for redirect links, records each click, and sends the visitor on to the real address.

## How it works

- **Private page** `/s/<STATUS_SECRET>`: upload your original CV once, then download a dated copy each day you send it. The same page lists the activity per send date.
- **Redirect** `/r/<date>-<tag>/<link>`: records the click and redirects. Destinations are a fixed list in `lib/links.ts`, so the app cannot be used to redirect anywhere else. The tag is a short signature, so made-up dates are not recorded.
- **The PDF**: only the link targets change. Text, fonts and layout are byte-identical, phone and email links are left alone, and nothing active is embedded.
- **Visits, not clicks**: clicks on the same CV version less than a minute apart count as one visit. A visit is marked as an automated scan when several links open at once, the same link opens again and again, or the client identifies as a bot. Mail and security systems scan links on their own, so even a visit that looks human is not proof that a person clicked.
- **Privacy**: no IP addresses or device details are stored. A click is saved as a file name holding the send date, the link, the time and the human/automated guess. Pages are closed to search engines.

## Setup

1. Edit `lib/links.ts` so it lists the links in your own CV.
2. Deploy to Vercel and add a private Blob store to the project.
3. Set `STATUS_SECRET` (a long random string) and `PUBLIC_BASE_URL` (the address the links should use).
4. Open `/s/<STATUS_SECRET>`, upload your CV, and download the copy to send.

Add `?test` to a redirect link to record a click that is hidden from the normal view; `?tests=1` on the private page shows those.

Storage is Vercel Blob only. There is no database and no login: the secret in the address is the password.
