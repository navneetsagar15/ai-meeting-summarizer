// Set this to your deployed backend URL when you deploy.
// For local dev: point to http://localhost:8080
const API_BASE = localStorage.getItem("API_BASE") || "https://ai-meeting-summarizer-backend-0qrp.onrender.com"; // || "http://localhost:8080";

const el = (id) => document.getElementById(id);
const genBtn = el("generateBtn");
const sendBtn = el("sendBtn");
const genStatus = el("genStatus");
const emailStatus = el("emailStatus");
const shareRow = el("shareRow");
const shareLink = el("shareLink");

document.querySelectorAll(".chips button").forEach(b => {
  b.addEventListener("click", () => {
    document.getElementById("prompt").value = b.getAttribute("data-prompt");
  });
});

genBtn.addEventListener("click", async () => {
  genStatus.textContent = "Generating...";
  const prompt = el("prompt").value.trim();
  const file = el("file").files[0];
  const rawText = el("rawText").value.trim();

  try {
    let resp;
    if (file) {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("prompt", prompt);
      if (rawText) fd.append("text", rawText); // optional, combine
      resp = await fetch(`${API_BASE}/api/summarize`, { method: "POST", body: fd });
    } else {
      resp = await fetch(`${API_BASE}/api/summarize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, text: rawText })
      });
    }

    if (!resp.ok) {
      const err = await resp.json().catch(() => ({}));
      throw new Error(err.error || `HTTP ${resp.status}`);
    }
    const data = await resp.json();
    el("summary").value = data.summary || "";
    if (data.link) {
      shareLink.value = data.link;
      shareRow.classList.remove("hidden");
    }
    genStatus.textContent = "Done.";
    setTimeout(() => (genStatus.textContent = ""), 1500);
  } catch (e) {
    console.error(e);
    genStatus.textContent = `Error: ${e.message}`;
  }
});

sendBtn.addEventListener("click", async () => {
  emailStatus.textContent = "Sending...";
  const recipients = el("recipients").value.trim();
  const subject = el("subject").value.trim() || "Meeting Summary";
  const summary = el("summary").value;

  try {
    const html = summary.startsWith("<") ? summary : summary.replace(/\n/g, "<br/>");
    const resp = await fetch(`${API_BASE}/api/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to: recipients, subject, html })
    });
    if (!resp.ok) {
      const err = await resp.json().catch(() => ({}));
      throw new Error(err.error || `HTTP ${resp.status}`);
    }
    emailStatus.textContent = "Email sent.";
    setTimeout(() => (emailStatus.textContent = ""), 1500);
  } catch (e) {
    console.error(e);
    emailStatus.textContent = `Error: ${e.message}`;
  }
});
