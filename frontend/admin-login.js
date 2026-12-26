const API = "http://localhost:5000/api";
const form = document.getElementById("adminLoginForm");
const passwordInput = document.getElementById("adminPassword");
const toggleBtn = document.getElementById("togglePasswordBtn");
const feedback = document.getElementById("loginFeedback");
const submitBtn = form.querySelector('button[type="submit"]');

toggleBtn.addEventListener("click", () => {
  const show = passwordInput.type === "password";
  passwordInput.type = show ? "text" : "password";
  toggleBtn.textContent = show ? "Hide" : "Show";
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  feedback.hidden = true;
  submitBtn.disabled = true;

  try {
    const res = await fetch(API + "/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: document.getElementById("adminEmail").value.trim(),
        password: passwordInput.value,
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.data?.token) throw new Error(json.message || "Login failed");

    // admin.js reads the token under this exact name
    localStorage.setItem("adminToken", json.data.token);
    window.location.href = "admin-dashboard.html";
  } catch (err) {
    feedback.textContent =
      err instanceof TypeError ? "Cannot reach the server. Is it running on port 5000?" : err.message;
    feedback.className = "form-feedback error";
    feedback.hidden = false;
    submitBtn.disabled = false;
  }
});
