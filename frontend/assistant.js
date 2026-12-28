const assistant = document.createElement("div");
assistant.className = "assistant";
assistant.innerHTML = `
  <section class="assistant-panel" id="assistantPanel" aria-label="Property assistant" hidden>
    <header class="assistant-head">
      <div>
        <strong>Property assistant</strong>
        <span>English, French or Arabic</span>
      </div>
      <button type="button" class="assistant-close" aria-label="Close"><i class="fa-solid fa-xmark"></i></button>
    </header>
    <div class="assistant-messages" id="assistantMessages" aria-live="polite">
      <p class="assistant-message">Tell me what you are looking for. For example: apartment for rent in Oran under 80000.</p>
    </div>
    <form class="assistant-form" id="assistantForm">
      <input type="text" id="assistantInput" maxlength="600" dir="auto" autocomplete="off" placeholder="Write your message" aria-label="Your message" required />
      <button type="submit" aria-label="Send"><i class="fa-solid fa-arrow-up"></i></button>
    </form>
  </section>
  <button type="button" class="assistant-toggle" id="assistantToggle" aria-label="Find a home" aria-expanded="false" aria-controls="assistantPanel">
    <i class="fa-solid fa-comments"></i> Find a home
  </button>
`;
document.body.appendChild(assistant);

const assistantPanel = document.getElementById("assistantPanel");
const assistantToggle = document.getElementById("assistantToggle");
const assistantMessages = document.getElementById("assistantMessages");
const assistantForm = document.getElementById("assistantForm");
const assistantInput = document.getElementById("assistantInput");

function toggleAssistant(isOpen) {
  assistantPanel.hidden = !isOpen;
  assistantToggle.hidden = isOpen;
  assistantToggle.setAttribute("aria-expanded", String(isOpen));
  if (isOpen) assistantInput.focus();
  else assistantToggle.focus();
}

function addAssistantMessage(text, isVisitor) {
  const message = document.createElement("p");
  message.className = "assistant-message" + (isVisitor ? " is-visitor" : "");
  message.dir = "auto";
  message.textContent = text;
  assistantMessages.appendChild(message);
  assistantMessages.scrollTop = assistantMessages.scrollHeight;
  return message;
}

function addAssistantResult(item) {
  const link = document.createElement("a");
  link.className = "assistant-result";
  link.href = "property-details.html?id=" + item.id;
  link.innerHTML = `
    ${item.image ? `<img src="${escapeHtml(item.image)}" alt="" />` : '<span class="assistant-photo"><i class="fa-solid fa-house"></i></span>'}
    <span>
      <strong>${escapeHtml(item.title)}</strong>
      <small>${escapeHtml(item.location)}</small>
      <b>${formatDetailPrice(item)}</b>
    </span>
  `;
  assistantMessages.appendChild(link);
}

assistantToggle.addEventListener("click", function () {
  toggleAssistant(true);
});
assistant.querySelector(".assistant-close").addEventListener("click", function () {
  toggleAssistant(false);
});
assistantPanel.addEventListener("keydown", function (event) {
  if (event.key === "Escape") toggleAssistant(false);
});

assistantForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  const text = assistantInput.value.trim();
  if (!text) return;

  const submitBtn = assistantForm.querySelector("button");
  addAssistantMessage(text, true);
  assistantInput.value = "";
  submitBtn.disabled = true;
  const answer = addAssistantMessage("Searching...", false);

  try {
    const response = await fetch(API_BASE + "/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.success) throw new Error(result.message);
    const found = result.data.results;
    if (found.length === 0) {
      answer.textContent = "I found nothing that matches. Try another city, type or price.";
    } else if (!result.data.exact) {
      answer.textContent = "No exact match. These are the closest:";
    } else {
      answer.textContent = found.length + (found.length === 1 ? " property matches" : " properties match") + " your search:";
    }
    found.forEach(addAssistantResult);
  } catch (error) {
    answer.textContent =
      error.message && error.message !== "Failed to fetch"
        ? error.message
        : "The assistant is not available right now. Please try again later.";
  } finally {
    submitBtn.disabled = false;
    assistantMessages.scrollTop = assistantMessages.scrollHeight;
  }
});
