// Studio: add photos and messages from the page itself. No code edits needed.
(() => {
"use strict";
const app = window.BookApp;
if (!app || !app.local) return; // hosted site: no studio
const dlg = document.getElementById("studio");
const LIMITS = { photos: 60, messages: 40, featured: 3 };
let tab = "photos", renderTimer, statusEl, panels = {};

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, "");
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  el.append(...kids.flat().filter(Boolean));
  return el;
}
const book = () => app.get();
let tick = 0;
function changed(structural) {
  if (statusEl) statusEl.textContent = "Saving…";
  clearTimeout(renderTimer);
  renderTimer = setTimeout(() => app.update(), 200);
  if (structural) refresh();
}
app.onsave = (ok) => { if (statusEl) statusEl.textContent = ok ? "Saved on this device" : "Could not save here. Download content.js so nothing is lost."; };

function field(label, control, hint) {
  const id = "s-" + (++tick);
  control.id = id;
  return h("div", { class: "s-field" }, h("label", { for: id, text: label }), control, hint && h("small", { text: hint }));
}
function input(obj, key, max, props = {}) {
  return h("input", { value: obj[key] ?? "", maxlength: max, ...props, oninput: (e) => { obj[key] = app.clean(e.target.value, max); changed(); } });
}
function area(obj, key, max, rows = 4) {
  const t = h("textarea", { rows, maxlength: max, oninput: (e) => { obj[key] = e.target.value.slice(0, max); changed(); } });
  t.value = obj[key] ?? "";
  return t;
}
function iconBtn(label, glyph, fn, extra = {}) {
  return h("button", { type: "button", class: "s-icon", "aria-label": label, title: label, text: glyph, onclick: fn, ...extra });
}
function sure(label, fn) {
  let t;
  const b = h("button", { type: "button", class: "s-icon s-danger", "aria-label": label, title: label, text: "✕" });
  b.addEventListener("click", () => {
    if (b.dataset.armed) { clearTimeout(t); fn(); return; }
    b.dataset.armed = "1"; b.textContent = "Sure?"; b.classList.add("armed");
    t = setTimeout(() => { delete b.dataset.armed; b.textContent = "✕"; b.classList.remove("armed"); }, 3000);
  });
  return b;
}
function move(arr, i, by) {
  const j = i + by;
  if (j < 0 || j >= arr.length) return;
  [arr[i], arr[j]] = [arr[j], arr[i]];
  changed(true);
}

/* Photos */
function photoRow(p, i, all) {
  const b = book(), starred = b.featured.includes(p.id);
  const star = h("button", {
    type: "button", class: "s-star", "aria-pressed": String(starred),
    text: starred ? "★ On Memories page" : "☆ Show on Memories page",
    onclick: () => {
      if (starred) b.featured = b.featured.filter((x) => x !== p.id);
      else if (b.featured.length >= LIMITS.featured) { app.notify("The Memories page shows 3 photos. Unstar one first."); return; }
      else b.featured.push(p.id);
      changed(true);
    }
  });
  return h("li", { class: "s-row" },
    h("img", { class: "s-thumb", src: p.image, alt: "" }),
    h("div", { class: "s-main" },
      field("Caption", input(p, "title", 70)),
      field("Story (shown when opened)", area(p, "story", 600, 3)),
      star),
    h("div", { class: "s-tools" },
      iconBtn("Move earlier", "↑", () => move(all, i, -1), { disabled: i === 0 }),
      iconBtn("Move later", "↓", () => move(all, i, 1), { disabled: i === all.length - 1 }),
      sure("Delete photo", () => { all.splice(i, 1); b.featured = b.featured.filter((x) => x !== p.id); if (b.coverPhoto === p.image && all[0]) b.coverPhoto = all[0].image; changed(true); })));
}
async function addFiles(files) {
  const b = book();
  let ok = 0, skip = 0;
  statusEl.textContent = "Adding photos…";
  for (const f of files) {
    if (b.photos.length >= LIMITS.photos) { skip++; continue; }
    if (!/^image\/(jpeg|png|webp|gif|avif)$/i.test(f.type) || f.size > 25 * 1024 * 1024) { skip++; continue; }
    try {
      const data = await app.compress(f);
      const title = app.clean(f.name.replace(/\.[^.]+$/, "").replace(/[_-]/g, " "), 70) || "New photo";
      b.photos.push({ id: "p-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), image: data, alt: title, title, story: "" });
      ok++;
    } catch { skip++; }
  }
  app.notify(ok ? ok + (ok === 1 ? " photo added. Give it a caption below." : " photos added. Give them captions below.") + (skip ? " " + skip + " skipped." : "") : "Nothing added. Use JPEG, PNG or WebP under 25 MB.");
  changed(true);
}
function photosPanel() {
  const b = book();
  const pick = h("input", { type: "file", accept: "image/jpeg,image/png,image/webp,image/gif,image/avif", multiple: true, hidden: true, onchange: (e) => { const f = [...e.target.files]; e.target.value = ""; if (f.length) addFiles(f); } });
  const drop = h("label", { class: "s-drop", tabindex: "0" }, h("strong", { text: "Add photos" }), h("span", { text: "Drop files here or click to choose. Pick as many as you like." }), pick);
  drop.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick.click(); } });
  ["dragenter", "dragover"].forEach((n) => drop.addEventListener(n, (e) => { e.preventDefault(); drop.classList.add("over"); }));
  ["dragleave", "drop"].forEach((n) => drop.addEventListener(n, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
  drop.addEventListener("drop", (e) => { const f = [...e.dataTransfer.files]; if (f.length) addFiles(f); });
  return h("div", {},
    h("p", { class: "s-help", text: "Every photo shows in the Album. Star up to 3 to feature them on the Memories page." }),
    drop,
    h("p", { class: "s-count", text: b.photos.length + " of " + LIMITS.photos + " photos · " + b.featured.length + " of 3 starred" }),
    h("ol", { class: "s-list" }, b.photos.map((p, i) => photoRow(p, i, b.photos))));
}

/* Messages */
function messagesPanel() {
  const b = book();
  return h("div", {},
    h("p", { class: "s-help", text: "Each message opens as a folded note. A blank line starts a new paragraph. Long messages scroll." }),
    h("ol", { class: "s-list" }, b.messages.map((m, i) => h("li", { class: "s-row s-msg" },
      h("div", { class: "s-main" }, field("Title", input(m, "title", 85)), field("Message", area(m, "body", 12000, 7))),
      h("div", { class: "s-tools" },
        iconBtn("Move earlier", "↑", () => move(b.messages, i, -1), { disabled: i === 0 }),
        iconBtn("Move later", "↓", () => move(b.messages, i, 1), { disabled: i === b.messages.length - 1 }),
        sure("Delete message", () => { b.messages.splice(i, 1); changed(true); }))))),
    h("button", {
      type: "button", class: "paper-button", text: "+ Add a message",
      onclick: () => {
        if (b.messages.length >= LIMITS.messages) { app.notify("That is the maximum of " + LIMITS.messages + " messages."); return; }
        b.messages.push({ title: "A little note", body: "" });
        changed(true);
        const last = panels.messages.querySelectorAll(".s-msg input");
        last[last.length - 1]?.focus();
      }
    }));
}

/* Words */
function wordsPanel() {
  const b = book();
  const cover = h("select", { onchange: (e) => { b.coverPhoto = e.target.value; changed(); } },
    b.photos.map((p) => h("option", { value: p.image, text: p.title || "Untitled" })));
  if (!b.photos.some((p) => p.image === b.coverPhoto)) cover.prepend(h("option", { value: b.coverPhoto, text: "Current cover photo" }));
  cover.value = b.coverPhoto;
  return h("div", {},
    h("h3", { text: "Cover" }),
    field("Slip on the cover", input(b, "dedication", 54)),
    field("Line under the title", input(b, "subtitle", 70)),
    field("Photo tucked in the ribbon", cover),
    h("h3", { text: "“Remember this?” note" }),
    field("Title", input(b.joke, "title", 60)),
    field("Note", area(b.joke, "body", 800, 4)),
    h("h3", { text: "Final letter" }),
    field("Greeting", input(b.letter, "greeting", 80)),
    field("Letter", area(b.letter, "body", 12000, 8)),
    field("Signature", input(b.letter, "signature", 80)));
}

function refresh() {
  const y = dlg.querySelector(".s-body")?.scrollTop || 0;
  const build = { photos: photosPanel, messages: messagesPanel, words: wordsPanel };
  for (const k of Object.keys(build)) { panels[k].replaceChildren(build[k]()); panels[k].hidden = k !== tab; }
  dlg.querySelectorAll("[role=tab]").forEach((t) => { const on = t.dataset.tab === tab; t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1; });
  const body = dlg.querySelector(".s-body"); if (body) body.scrollTop = y;
}

function build() {
  statusEl = h("span", { class: "s-status", role: "status", text: "Changes save automatically on this device." });
  const tabs = h("div", { class: "s-tabs", role: "tablist" }, [["photos", "Photos"], ["messages", "Messages"], ["words", "Words"]].map(([k, label]) =>
    h("button", { type: "button", role: "tab", "data-tab": k, text: label, onclick: () => { tab = k; refresh(); } })));
  tabs.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const keys = ["photos", "messages", "words"];
    tab = keys[(keys.indexOf(tab) + (e.key === "ArrowRight" ? 1 : 2)) % 3]; refresh();
    tabs.querySelector("[aria-selected=true]").focus();
  });
  panels = { photos: h("section", { role: "tabpanel" }), messages: h("section", { role: "tabpanel" }), words: h("section", { role: "tabpanel" }) };
  let resetT;
  const reset = h("button", { type: "button", class: "paper-button", text: "Start over" });
  reset.addEventListener("click", async () => {
    if (!reset.dataset.armed) { reset.dataset.armed = "1"; reset.textContent = "Erase all my changes?"; resetT = setTimeout(() => { delete reset.dataset.armed; reset.textContent = "Start over"; }, 4000); return; }
    clearTimeout(resetT); delete reset.dataset.armed; reset.textContent = "Start over";
    await app.reset(); refresh(); statusEl.textContent = "Back to the sample book.";
  });
  const download = h("button", {
    type: "button", class: "paper-button main-button", text: "Download content.js",
    onclick: () => {
      const url = URL.createObjectURL(new Blob([app.exportJs()], { type: "text/javascript" }));
      const a = h("a", { href: url, download: "content.js" }); document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      app.notify("Saved content.js. Put it in the site folder in place of the old one. Photos are inside it.");
    }
  });
  dlg.replaceChildren(h("div", { class: "dialog-paper studio-paper" },
    h("button", { type: "button", class: "close-circle", "aria-label": "Close studio", text: "×", onclick: () => dlg.close() }),
    h("p", { class: "kicker", text: "Your own little book" }),
    h("h2", { text: "Studio" }),
    tabs,
    h("div", { class: "s-body" }, panels.photos, panels.messages, panels.words),
    h("div", { class: "s-foot" }, statusEl, h("div", { class: "s-actions" }, reset, download))));
}

function open(startTab) {
  if (!dlg.firstChild) build();
  if (startTab) tab = startTab;
  refresh();
  if (!dlg.open) dlg.showModal();
}
dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
dlg.addEventListener("close", () => { app.update(); });
document.getElementById("edit").addEventListener("click", () => open());
document.getElementById("add-photos").addEventListener("click", () => open("photos"));
})();
