// 1. Which backend should we talk to?
// After deploying to Render, replace the first address with your own.
const LIVE_API = "https://form-testing-repo.onrender.com";
const LOCAL_API = "http://localhost:3000";
const API = location.hostname === "localhost" ? LOCAL_API : LIVE_API;

// 2. Find the parts of the page we need.
const form = document.getElementById("signup-form");
const button = form.querySelector("button");
const message = document.getElementById("message");

// 3. Run this function every time the form is submitted.
form.addEventListener("submit", async (event) => {
  event.preventDefault(); // stop the browser from reloading the page

  button.disabled = true; // prevent double clicks
  message.textContent = "Sending... the first try can take about a minute.";

  try {
    // 4. Send the name and email to the backend as JSON.
    const response = await fetch(`${API}/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.elements.name.value,
        email: form.elements.email.value,
      }),
    });

    // 5. Show the backend's reply, whether it worked or not.
    const result = await response.json();
    message.textContent = result.message;
    if (response.ok) form.reset();
  } catch {
    // We land here if the backend could not be reached at all.
    message.textContent = "Could not reach the server. Please try again.";
  } finally {
    button.disabled = false;
  }
});
