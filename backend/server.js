// 1. Libraries: express = web server, cors = decides which websites may call us,
//    supabase-js = talks to our database.
import express from "express";
import cors from "cors";
import { createClient } from "@supabase/supabase-js";

// 2. Settings come from the environment, never from the code, because some are secret.
const { SUPABASE_URL, SUPABASE_SECRET_KEY, BREVO_API_KEY, SENDER_EMAIL, FRONTEND_URL } = process.env;
const PORT = process.env.PORT || 3000; // Render chooses PORT; on your computer it is 3000

const supabase = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY);
const app = express();

// 3. Middleware: runs on every request before our own code.
app.use(cors({ origin: FRONTEND_URL })); // let browsers call us from our own page only
app.use(express.json()); // turn the JSON text we receive into a JavaScript object

// 4. A simple page to check that the server is alive.
app.get("/", (req, res) => res.send("Backend is running"));

// 5. The form is sent here.
app.post("/signup", async (req, res) => {
  // 5a. Check the input. The browser checks too, but anyone can skip the browser.
  const name = String(req.body?.name ?? "").trim();
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const emailLooksValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;

  if (!name || name.length > 80 || !emailLooksValid) {
    return res.status(400).json({ message: "Please enter a valid name and email." });
  }

  // 5b. Save to the database.
  const { error } = await supabase.from("signups").insert({ name, email });

  if (error?.code === "23505") {
    // 23505 is PostgreSQL's code for "this value must be unique".
    return res.status(409).json({ message: "This email has already signed up." });
  }
  if (error) {
    console.error("Database error:", error);
    return res.status(500).json({ message: "Something went wrong. Please try again." });
  }

  // 5c. Send the email. If that fails, remove the row so the person can try again.
  try {
    await sendThankYou(name, email);
  } catch (emailError) {
    console.error("Email error:", emailError);
    await supabase.from("signups").delete().eq("email", email);
    return res.status(502).json({ message: "We couldn't send the email. Please try again." });
  }

  // 5d. Everything worked.
  res.status(201).json({ message: `Thank you, ${name}! Check your inbox.` });
});

// 6. Ask Brevo to send the email, using an ordinary HTTPS request.
async function sendThankYou(name, email) {
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": BREVO_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      sender: { name: "Thank You Form", email: SENDER_EMAIL },
      to: [{ name, email }],
      subject: "Thank you!",
      textContent: `Hi ${name},\n\nThank you for filling in our form!`,
    }),
  });

  if (!response.ok) {
    throw new Error(`Brevo replied ${response.status}: ${await response.text()}`);
  }
}

// 7. Start listening for requests.
app.listen(PORT, () => console.log(`Listening on port ${PORT}`));
