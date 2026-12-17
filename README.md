# Note Taker

Keep private notes behind a user account: sign up, sign in, then add, edit and delete your own notes.

Originally the third assignment for WMU's Spring 2018 CS5560 MEAN stack class. It's an Express app with
server-rendered EJS views, MongoDB through Mongoose, and Passport for signing in.

Live demo: https://notetaker.barnesbrothers.net. It's public: anyone can sign up, and every night all accounts
and notes are erased and the demo account comes back with its sample notes.

The original 2018 code (Express 4, Mongoose 5, Bootstrap 4) is on the `legacy-express4` branch.

## Run it

With Docker (includes MongoDB):

```bash
cp .env.example .env              # then set SESSION_SECRET (openssl rand -hex 32)
docker compose up -d --build      # http://127.0.0.1:8020, demo login: demo / DEMO_PASSWORD
docker compose exec app npm run reset   # reset the demo data now
docker compose run --rm test      # the test suite
```

Without Docker, with Node 26+ and MongoDB running locally:

```bash
npm install
npm run dev        # http://localhost:3000 (MONGODB_URI defaults to mongodb://127.0.0.1:27017/notetaker)
npm test           # uses the notetaker-test database
```

## Layout

| Path | What it is |
|---|---|
| `server.js` | Connects to MongoDB, creates the demo user if missing, starts the app. |
| `config/` | Express (sessions in MongoDB, request limits), Mongoose, Passport, settings per `NODE_ENV`. |
| `app/models/` | `User` (PBKDF2-SHA512 password hashes) and `Note`. |
| `app/controllers/`, `app/routes/` | Sign up/in/out, and the notes pages. Every note query is limited to the signed-in user. |
| `app/views/` | EJS pages (Bootstrap 5.3; follows the browser's light/dark setting). |
| `scripts/reset.js` | The demo data and the reset; `scripts/scheduler.js` runs the reset nightly. |
| `test/` | Tests over HTTP against a real MongoDB (`node --test`). |

## 2026 update

- Node 26 LTS, Express 5, Mongoose 9 (async/await instead of callbacks), Passport 0.7, EJS 7, Bootstrap 5.3
  with dark mode. The app ran only on Node 6 (`pbkdf2Sync` without a digest). Removed the unused Facebook login,
  body-parser, method-override, connect-flash and jQuery.
- Security fixes: a signed-in user could edit or delete anyone's note by its id; updates saved every submitted
  field, so a note could be moved to another user; page data was kept in accidental global variables, so under
  load one user could be shown another user's notes.
- Hardened for a public demo: password hashing with 210,000 iterations and a constant-time compare; the same
  message for a wrong username or password; sessions in MongoDB with secure, SameSite cookies and a new session
  id at sign-in; sign out by POST; request limits on sign-in and sign-up; size limits on notes (100 per user);
  email optional.
- Demo user and nightly reset, tests, Dockerfile and Compose file (app, MongoDB 8, scheduler).
