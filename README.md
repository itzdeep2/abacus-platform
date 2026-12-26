# Abacus Club — Cloudflare starter

A pastel mental-maths practice platform starter for `abacus.hackclubindia.com`.

## Included

- Student registration and login (passwords hashed with PBKDF2; HttpOnly session cookie)
- Flash and Prodigy practice setup
- Addition, subtraction, multiplication, division and mixed addition/subtraction
- Digit length, same/random digit lengths, terms per sum, question count and negative-answer setting
- Paper mode with printable answer key
- Temporary QR pairing and a mobile answer pad
- Student practice history
- Admin dashboard, student list, practice summaries and printable parent/guardian report
- Admin password change

## Important MVP notes

This is a starter implementation, not a completed audited school information system. Before using it with real students:
1. Test every operation and timing mode on the devices you will use.
2. Add rate limiting / Turnstile to registration and login.
3. Add a verified admin bootstrap flow (see below); never make admin role selectable on public registration.
4. Review local child-data/privacy requirements with the school and parent/guardian. Keep student profiles minimal; do not collect phone numbers unless necessary and approved.
5. Add data export/deletion and retention controls before production use.
6. The QR answer pad currently provides a temporary session connection; the coach should supervise pairing and close sessions after use.

## 1. Create the D1 database

```bash
npm install
npx wrangler d1 create abacus-practice-db
```

Copy the returned database ID into `wrangler.jsonc`, replacing `REPLACE_WITH_D1_DATABASE_ID`.

Apply the schema:

```bash
npx wrangler d1 migrations apply abacus-practice-db --local
npx wrangler d1 migrations apply abacus-practice-db --remote
```

## 2. Run locally

```bash
npm run dev
```

Open the local URL printed by Wrangler.

## 3. Create the first admin safely

Public registration always creates a student. After you have registered your own account, promote it manually using the D1 console or CLI:

```sql
UPDATE users SET role = 'admin' WHERE email = 'YOUR_ADMIN_EMAIL';
```

Run this only against your own database and replace the email. Do not expose admin registration on the public site.

## 4. Deploy

```bash
npm run deploy
```

Then open **Workers & Pages → your Worker → Settings → Domains & Routes** and add the custom domain:

`abacus.hackclubindia.com`

The `hackclubindia.com` zone must be active in the same Cloudflare account. Cloudflare will create/route the required DNS record when you attach the custom domain. If you manage DNS separately, create the DNS record Cloudflare specifies for the Worker; do not guess the target.

## 5. Database backup and privacy

- Restrict admin accounts to trusted adults/coaches.
- Use a school-approved privacy notice and parent/guardian consent process where required.
- Avoid storing a child's personal phone number. Student email can be omitted in a future managed-account flow.
- Set a retention period and delete records when no longer needed.
- Do not send student reports to parent email automatically without a verified, approved recipient.

## Project layout

```text
abacus-platform/
├── migrations/0001_init.sql
├── public/
│   ├── app.js
│   ├── index.html
│   ├── phone.html
│   ├── phone.js
│   └── styles.css
├── src/worker.js
├── package.json
├── wrangler.jsonc
└── README.md
```

## Known next steps

- Add class/group management and bulk student invites
- Add teacher-created assignments and due dates
- Add skill-wise analytics (speed, accuracy, operation, digit level)
- Add streaks, badges and personal-best milestones
- Add parent/guardian report delivery with consent and verified contact details
- Add proper per-question phone answer acknowledgement and a session resume flow
- Add audit logs, rate limits, Turnstile and automated tests
