// eLECTRA lab guide: the documentation on the left, the lab application
// in the pane on the right. Lesson steps get a Copy button; students run
// the payloads in the app. The right pane points at the Rust
// electra-lite server (default http://127.0.0.1:8090/, ?app=URL points
// it elsewhere), so this page needs no VM to be useful.
//
// "Update documents" posts to this page's own server (server.mjs), which
// pulls the doc files from GitHub and reloads the page with them.
(() => {
  const $ = (s) => document.querySelector(s);
  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ------------------------------------------------------------- progress
  const KEY = "electra-guide-progress";
  const progress = new Set(JSON.parse(localStorage.getItem(KEY) || "[]"));
  const saveProgress = () => localStorage.setItem(KEY, JSON.stringify([...progress]));
  const totalSteps = window.LESSONS.reduce((n, l) => n + l.steps.length, 0);

  // --------------------------------------------------------------- lesson
  let current = Number(localStorage.getItem("electra-guide-lesson") || 0);
  if (!(current >= 0 && current < window.LESSONS.length)) current = 0;

  function renderNav() {
    const nav = $("#lesson-nav");
    const short = {
      recon: "Recon", "xss-reflected": "Reflected XSS", "sqli-auth": "SQLi: auth bypass",
      idor: "IDOR", "upload-rce": "Upload → RCE", "sqli-verbose": "SQLi: extraction",
      "sqli-blind": "SQLi: blind", sqlmap: "sqlmap", hashes: "Hash cracking",
      "stored-xss": "Stored XSS", "filter-bypass": "Filter bypass", "write-sqli": "SQLi: writes",
      traversal: "Path traversal", cmdi: "Command injection", csrf: "CSRF", remediation: "Remediation",
    };
    nav.innerHTML = window.LESSONS
      .map(
        (l, i) =>
          `<button class="chip${i === current ? " active" : ""}${lessonDone(l) ? " done" : ""}" data-i="${i}"${i === current ? ' aria-current="true"' : ""}>${l.n}. ${esc(short[l.id] || l.topic)}</button>`
      )
      .join("");
    nav.querySelectorAll(".chip").forEach((b) =>
      b.addEventListener("click", () => {
        current = Number(b.dataset.i);
        renderAll();
      })
    );
  }

  const lessonDone = (l) => l.steps.every((_, j) => progress.has(`${l.id}:${j}`));

  function renderLesson() {
    const l = window.LESSONS[current];
    const body = $("#lesson");
    body.innerHTML = `
      <p class="eyebrow">Lesson ${l.n} · ${esc(l.topic)} · ${esc(l.level)}</p>
      <h1>${esc(l.title)}</h1>
      <p class="objective"><b>Objective.</b> ${esc(l.objective)}</p>
      ${
        Array.isArray(l.intro) && l.intro.length
          ? `<div class="intro">${l.intro.map((p) => `<p>${esc(p)}</p>`).join("")}</div>`
          : ""
      }
      <ol class="steps">
        ${l.steps
          .map((s, j) => {
            const id = `${l.id}:${j}`;
            const code = s.run || s.cmd;
            const lang = s.lang || (s.run ? "lab request" : "vm command");
            return `
            <li>
              <button class="step-num${progress.has(id) ? " done" : ""}" data-id="${id}"
                      aria-pressed="${progress.has(id)}" aria-label="Mark step ${j + 1} done">${progress.has(id) ? "✓" : j + 1}</button>
              <p class="step-text">${esc(s.text)}</p>
              ${s.where ? `<p class="where">In ${esc(s.where)}</p>` : ""}
              ${
                code
                  ? `<div class="code">
                       <div class="code-head">
                         <span class="lang">${lang}</span>
                         <button class="copy" data-copy="${j}" aria-label="Copy the payload for step ${j + 1}">Copy</button>
                       </div>
                       <pre tabindex="0">${esc(code)}</pre>
                     </div>`
                  : ""
              }
              ${s.expect ? `<p class="expect"><span class="expect-label">Expected:</span> ${esc(s.expect)}</p>` : ""}
              ${s.why ? `<p class="why"><span class="why-label">What it means:</span> ${esc(s.why)}</p>` : ""}
            </li>`;
          })
          .join("")}
      </ol>
      ${
        l.hints && l.hints.length
          ? `<details class="hint"><summary>Hints</summary><ul>${l.hints
              .map((h) => `<li>${esc(h)}</li>`)
              .join("")}</ul></details>`
          : ""
      }`;

    body.querySelectorAll(".step-num").forEach((b) =>
      b.addEventListener("click", () => {
        const id = b.dataset.id;
        if (progress.has(id)) {
          progress.delete(id);
          b.classList.remove("done");
          b.textContent = String([...b.closest("li").parentElement.children].indexOf(b.closest("li")) + 1);
        } else {
          progress.add(id);
          b.classList.add("done");
          b.textContent = "✓";
        }
        b.setAttribute("aria-pressed", String(progress.has(id)));
        saveProgress();
        renderNav();
        renderProgress();
      })
    );
    body.querySelectorAll(".copy").forEach((b) =>
      b.addEventListener("click", () => {
        const s = l.steps[Number(b.dataset.copy)];
        navigator.clipboard?.writeText(s.run || s.cmd);
        b.textContent = "Copied";
        $("#announce").textContent = "Payload copied to the clipboard";
        setTimeout(() => (b.textContent = "Copy"), 900);
      })
    );
  }

  function renderProgress() {
    const done = window.LESSONS.reduce(
      (n, l) => n + l.steps.filter((_, j) => progress.has(`${l.id}:${j}`)).length,
      0
    );
    $("#progress").textContent = `${done} / ${totalSteps} steps`;
  }

  function renderAll() {
    localStorage.setItem("electra-guide-lesson", String(current));
    renderNav();
    renderLesson();
    renderProgress();
    $("#lesson-count").textContent = `Lesson ${window.LESSONS[current].n} of ${window.LESSONS.length}`;
  }

  $("#prev").addEventListener("click", () => {
    if (current > 0) {
      current--;
      renderAll();
    }
  });
  $("#next").addEventListener("click", () => {
    if (current < window.LESSONS.length - 1) {
      current++;
      renderAll();
    }
  });

  // ------------------------------------------------------------- divider
  const divider = $("#divider");
  const pane = $("#guide-pane");
  const setWidth = (pct) => {
    const w = Math.min(72, Math.max(22, pct));
    pane.style.width = `${w}%`;
    divider.setAttribute("aria-valuenow", String(Math.round(w)));
  };
  divider.addEventListener("pointerdown", (e) => {
    divider.classList.add("dragging");
    divider.setPointerCapture(e.pointerId);
    const move = (ev) => setWidth((ev.clientX / innerWidth) * 100);
    const up = () => {
      divider.classList.remove("dragging");
      divider.removeEventListener("pointermove", move);
      divider.removeEventListener("pointerup", up);
    };
    divider.addEventListener("pointermove", move);
    divider.addEventListener("pointerup", up);
  });
  // WAI-ARIA window splitter: keyboard adjustable
  divider.addEventListener("keydown", (e) => {
    const cur = (pane.getBoundingClientRect().width / innerWidth) * 100;
    if (e.key === "ArrowLeft") setWidth(cur - 2);
    else if (e.key === "ArrowRight") setWidth(cur + 2);
    else if (e.key === "Home") setWidth(22);
    else if (e.key === "End") setWidth(72);
    else return;
    e.preventDefault();
  });

  // ------------------------------------------------------- the lab machine
  // The right pane is the eLECTRA application itself, served by the Rust
  // electra-lite server (default :8090; ?app=URL points it elsewhere).
  const APP_DEFAULT = "http://127.0.0.1:8090/";
  $("#vm-frame").src = new URLSearchParams(location.search).get("app") || APP_DEFAULT;

  // ---------------------------------------------------- update documents
  // POST /update-documents: the server pulls the doc files from GitHub,
  // then this page reloads with the new ones.
  const updateBtn = $("#update-docs");
  updateBtn.addEventListener("click", async () => {
    updateBtn.disabled = true;
    updateBtn.textContent = "Updating…";
    $("#announce").textContent = "Updating the documents from GitHub";
    try {
      const r = await fetch("/update-documents", { method: "POST" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
      $("#announce").textContent = d.message;
      updateBtn.textContent = "Updated";
      setTimeout(() => location.reload(), 500);
    } catch (e) {
      updateBtn.disabled = false;
      updateBtn.textContent = "Update documents";
      $("#announce").textContent = `Update failed: ${e.message}`;
    }
  });

  // --------------------------------------------------------------- start
  renderAll();
})();
