import { test, before, beforeEach } from "node:test";
import assert from "node:assert/strict";

// 1. Fake settings, so the tests never need real keys.
process.env.SUPABASE_URL = "https://fake.supabase.co";
process.env.SUPABASE_SECRET_KEY = "fake";
process.env.BREVO_API_KEY = "fake";
process.env.SENDER_EMAIL = "sender@example.com";
process.env.FRONTEND_URL = "http://localhost:5500";
process.env.PORT = "3999";

// 2. Pretend to be Supabase and Brevo, so nothing real is saved or sent.
let savedEmails; // our pretend database table
let brevoWorks; // set to false to pretend Brevo is broken
const realFetch = globalThis.fetch;

function reply(status, body) {
  return new Response(body && JSON.stringify(body), { status });
}

globalThis.fetch = async (url, options) => {
  if (String(url).includes("api.brevo.com")) {
    return brevoWorks ? reply(201, { messageId: "1" }) : reply(401, { code: "unauthorized" });
  }
  if (options.method === "DELETE") {
    savedEmails.clear();
    return reply(204, null);
  }
  const { email } = JSON.parse(options.body);
  if (savedEmails.has(email)) return reply(409, { code: "23505" });
  savedEmails.add(email);
  return reply(201, null);
};

// 3. Start the real server once, and reset the pretend services before each test.
before(() => import("./server.js"));
beforeEach(() => {
  savedEmails = new Set();
  brevoWorks = true;
});

// Sends the form, just like app.js does, and returns the status number.
async function submit(name, email) {
  const response = await realFetch("http://localhost:3999/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email }),
  });
  return response.status;
}

// 4. The tests.
test("a good form is saved", async () => {
  assert.equal(await submit("Aina", "aina@example.com"), 201);
  assert.ok(savedEmails.has("aina@example.com"));
});

test("an empty name is refused", async () => {
  assert.equal(await submit("", "aina@example.com"), 400);
});

test("a bad email is refused", async () => {
  assert.equal(await submit("Aina", "not-an-email"), 400);
});

test("the same email can't sign up twice", async () => {
  await submit("Aina", "aina@example.com");
  assert.equal(await submit("Aina", "aina@example.com"), 409);
});

test("if the email fails, the row is removed", async () => {
  brevoWorks = false;
  assert.equal(await submit("Aina", "aina@example.com"), 502);
  assert.equal(savedEmails.size, 0);
});
