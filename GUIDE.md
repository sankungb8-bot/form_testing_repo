# Thank-you form: understand it, then deploy it

## The big picture

```
Browser ──loads the page──> Firebase Hosting   (frontend/)
   │
   └──sends name + email──> Render             (backend/server.js)
                              ├──saves a row──> Supabase  (database/schema.sql)
                              └──sends email──> Brevo ──> the person's inbox
```

Why not go straight from the browser to Supabase and Brevo? Anyone can read
the code in a web page, so a secret key there would be stolen. The backend
exists to keep the keys private and to check the input.

| Job | Service | Free-plan limit to know |
|---|---|---|
| Show the page | Firebase Hosting | Generous for a small static page |
| Run the backend | Render | Sleeps after 15 idle minutes; waking takes about a minute |
| Store the data | Supabase | Pauses after 1 week without activity; resume it in the dashboard |
| Send the email | Brevo | 300 emails a day, with "Sent with Brevo" added |

## Part 1: Understand the code (about 40 min)

Open each file next to this guide. Read them in this order, which follows one
submission through the system.

### `frontend/index.html`: what you see
- `<form id="signup-form">`: the `id` is how JavaScript finds the form.
- `type="email"` and `required`: the browser does a first check for free.
- `<p id="message">`: empty at first. JavaScript writes the result here.

`style.css` only changes how it looks. Skim it.

### `frontend/app.js`: what happens on "Send"
1. **`API`** is the backend's address: your computer while testing, Render once live.
2. **`getElementById`** picks up the form and message from the page.
3. **`addEventListener("submit", ...)`** means "run this when the form is sent".
   `preventDefault()` stops the browser's normal page reload.
4. **`fetch`** sends an HTTP request. `POST` means "here is some data", and
   `JSON.stringify` turns a JavaScript object into text that can travel.
   **`await`** means "wait for the reply before continuing".
5. **`response.ok`** is true when the status is 200 to 299.

`catch` runs if the server can't be reached. `finally` runs either way.

### `backend/server.js`: the brain
1. **Imports** load three libraries, which are listed in `package.json`.
2. **`process.env`** reads *environment variables*: settings kept outside the
   code. Locally they come from `.env`; on Render you type them into the
   dashboard. Same code, different settings.
3. **Middleware** runs on every request. `cors` tells browsers that only your
   page may call this server. `express.json()` reads the incoming JSON.
4. **`app.get("/")`** is a health check you can open in a browser.
5. **`app.post("/signup")`** handles the form. `req` is the request, `res` the reply.
   - 5a: check the input again, because people can bypass the browser.
   - 5b: insert the row. A repeated email is refused, which also stops
     someone using your form to flood one person's inbox.
   - 5c: send the email. If it fails, delete the row so a retry is possible.
   - 5d: reply with success.
6. **`sendThankYou`** calls Brevo with the same `fetch` you saw in the browser.
   We don't use Gmail/SMTP because Render's free plan blocks the SMTP ports.
7. **`app.listen`** starts the server.

| Status | Meaning here |
|---|---|
| 201 | Saved and emailed |
| 400 | Bad input |
| 409 | Email already used |
| 500 | Our database step failed |
| 502 | The email service failed |

### `database/schema.sql`: the table
Each line has a comment. The key idea is **row level security**: it is on with
no rules, so the public can't touch the table. Only the backend's secret key can.

### The other files
- `package.json`: the libraries and the `npm start` command.
- `package-lock.json`: exact library versions. Generated; don't read it.
- `.env.example`: shows which settings are needed, without real values.
- `.gitignore`: files that must never reach GitHub, most importantly `.env`.
- `firebase.json`: tells Firebase to publish the `frontend` folder.

## Part 2: Create the services (about 25 min)

You need [Node.js](https://nodejs.org) (22.9 or newer), Git and a GitHub account.

**Supabase**
1. Create a project at supabase.com.
2. Open **SQL Editor**, paste all of `database/schema.sql`, and run it.
3. Copy the **Project URL** and a **secret key** (`sb_secret_...`) from the
   project's API settings.

**Brevo**
1. Create an account at brevo.com.
2. Under **Senders**, add your email address and confirm it.
3. Under **SMTP & API**, create an **API key** (`xkeysib-...`), not an SMTP key.

Never paste either key into chat, GitHub, or anything in `frontend/`.

## Part 3: Run it on your computer (about 15 min)

In `backend/`, copy `.env.example` to `.env` and fill it in. Then:

```bash
npm install
```

```bash
npm start
```

In a second terminal, from the project's top folder:

```bash
npx serve frontend -l 5500
```

Open http://localhost:5500 and send yourself an email. Then look at Supabase's
**Table Editor**: your row is there. Get this working before deploying.

## Part 4: Deploy (about 40 min)

The order matters: the page needs the backend's address first.

**1. Put the code on GitHub.** Create an empty repository on github.com. From
the top folder:

```bash
git init -b main
```

```bash
git add .
```

```bash
git status
```

Check that `.env` is **not** in that list. Then:

```bash
git commit -m "Thank-you form"
```

```bash
git remote add origin https://github.com/YOUR-NAME/YOUR-REPO.git
```

```bash
git push -u origin main
```

**2. Create the Firebase project** at console.firebase.google.com and note its
project ID. Your page will live at `https://PROJECT-ID.web.app`.

**3. Deploy the backend on Render.** Choose **New > Web Service** and pick your repo.

| Setting | Value |
|---|---|
| Root directory | `backend` |
| Build command | `npm install` |
| Start command | `npm start` |
| Instance type | Free |

Add the five variables from your `.env`, but set `FRONTEND_URL` to
`https://PROJECT-ID.web.app`, with no `/` at the end. Once deployed, open the
Render address. You should see "Backend is running".

**4. Connect the page to it.** In `frontend/app.js`, set `LIVE_API` to your
Render address, with no `/` at the end.

**5. Deploy the page.** From the top folder:

```bash
npx firebase-tools login
```

```bash
npx firebase-tools use --add
```

```bash
npx firebase-tools deploy --only hosting
```

**6. Save that change to GitHub.**

```bash
git add .
```

```bash
git commit -m "Connect page to live backend"
```

```bash
git push
```

Open `https://PROJECT-ID.web.app` and submit the form with a *different* email.

**From now on:** pushing to GitHub redeploys the backend automatically. The page
changes only when you run the Firebase deploy command.

## If something breaks

| What you see | Likely cause |
|---|---|
| First request is very slow | Render was asleep. Normal on the free plan |
| "Could not reach the server" | Wrong `LIVE_API`, or `FRONTEND_URL` doesn't exactly match your page's address (browser console shows a CORS error) |
| "supabaseUrl is required" in the log | A setting is missing from `.env` or Render |
| "Something went wrong" | Read "Database error" in the Render logs: wrong key, SQL not run, or project paused |
| "We couldn't send the email" | Read "Email error" in the logs: wrong key, unconfirmed sender, or Brevo restricting the server's IP address |
| Success, but no email | Check spam, then Brevo's transactional logs |

## Check that you understood it

1. Why is the Brevo key in the backend and not in `app.js`?
2. Why is the input checked twice?
3. What happens to the database row if the email fails?
4. Which part redeploys when you push to GitHub, and which doesn't?
