const app = document.getElementById("phone-app");
let code = new URLSearchParams(location.search).get("code") || "";
let total = 0, current = 1, value = "";

function renderCodeEntry(err = "") {
  app.innerHTML = `
    <form class="auth-card" id="code-form" style="width:100%">
      <div class="eyebrow">ABACUS CLUB · PHONE KEYPAD</div>
      <h1>Enter session code</h1>
      <p class="muted">Type the 6-digit code shown on the main screen.</p>
      <div class="field">
        <input id="code-input" type="tel" inputmode="numeric" maxlength="6" required placeholder="e.g. 482910" value="${code}" style="font-size:28px;text-align:center;letter-spacing:6px">
      </div>
      <p class="muted" style="color:#c0392b">${err}</p>
      <button class="btn btn-primary full">Connect →</button>
    </form>`;
  document.getElementById("code-form").onsubmit = e => {
    e.preventDefault();
    code = document.getElementById("code-input").value.trim();
    connect();
  };
}

async function connect() {
  if (!code) return renderCodeEntry();
  app.innerHTML = `<div class="auth-card" style="text-align:center"><h2>Connecting…</h2></div>`;
  try {
    const r = await fetch("/api/phone/" + encodeURIComponent(code) + "?connect=1");
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return renderCodeEntry(d.error || "Invalid or expired code.");
    total = d.total;
    current = (d.answerVersion || 0) + 1;
    renderPad();
  } catch {
    renderCodeEntry("Connection failed. Check internet and try again.");
  }
}

function renderPad(msg = "") {
  if (current > total) {
    app.innerHTML = `<div class="auth-card" style="text-align:center"><div class="eyebrow">ALL DONE ✨</div><h1>Great job!</h1><p class="muted">Check the main screen for your results.</p><button class="btn btn-soft full" onclick="location.href='/phone'">Join another session</button></div>`;
    return;
  }
  app.innerHTML = `
    <div class="auth-card" style="width:100%;text-align:center">
      <div class="eyebrow">QUESTION ${current} OF ${total}</div>
      <p class="muted" style="margin:4px 0 12px">Watch the main screen, then type your answer.</p>
      <div id="ans-display" style="font-size:36px;font-weight:800;min-height:54px;padding:10px;border-radius:14px;background:#f4f3fb;margin-bottom:14px">${value || "—"}</div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">
        ${["1","2","3","4","5","6","7","8","9","−","0","⌫"].map(k => `<button type="button" class="btn btn-soft" style="font-size:24px;padding:16px" data-key="${k}">${k}</button>`).join("")}
      </div>
      <p id="pad-msg" class="muted" style="min-height:20px;margin:10px 0">${msg}</p>
      <button id="send-btn" class="btn btn-primary full" style="font-size:18px;padding:14px">Send Answer ✓</button>
    </div>`;
  app.querySelectorAll("[data-key]").forEach(btn => {
    btn.onclick = () => {
      const k = btn.dataset.key;
      if (k === "⌫") value = value.slice(0, -1);
      else if (k === "−") value = value.startsWith("-") ? value.slice(1) : "-" + value;
      else if (value.length < 12) value += k;
      document.getElementById("ans-display").textContent = value || "—";
    };
  });
  document.getElementById("send-btn").onclick = sendAnswer;
}

async function sendAnswer() {
  if (!value.trim()) return;
  const btn = document.getElementById("send-btn");
  btn.disabled = true;
  btn.textContent = "Sending…";
  try {
    const r = await fetch("/api/phone/" + encodeURIComponent(code), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ answer: value.trim() })
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { renderPad(d.error || "Could not send."); return; }
    value = "";
    current++;
    renderPad("Sent ✓ Ready for next question");
  } catch {
    renderPad("Network error. Tap Send again.");
  }
}

code ? connect() : renderCodeEntry();
