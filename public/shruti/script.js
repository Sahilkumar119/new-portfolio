(() => {
"use strict";
const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));
const defaults = window.SCRAPBOOK_CONTENT;
const clean = (s, max = 8000) => String(s ?? "").trim().slice(0, max);
// Studio runs only on this machine (localhost, 127.0.0.1, ::1, file://). Any hosted domain gets the plain book.
const LOCAL = ["localhost","127.0.0.1","[::1]",""].includes(location.hostname) || location.hostname.endsWith(".localhost");
let book = structuredClone(defaults);
let limit = 12;
let selected = -1;
let lastRandom = "";
let toastTimer;
let lastTrigger;
const story = $("#story-dialog");
const catalog = () => book.photos;
const text = (el, value) => { el.textContent = value; };
function notify(msg) {
  const el = $("#toast"); text(el, msg); el.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 4700);
}
function image(photo, eager = false) {
  const img = document.createElement("img");
  img.src = photo.image;
  img.alt = photo.alt || photo.title || "Scrapbook photo";
  img.decoding = "async";
  if (!eager) img.loading = "lazy";
  return img;
}
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("little-book-v2", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("state", {keyPath:"id"});
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function load() {
  try {
    const db = await openDB();
    const row = await new Promise((ok, no) => { const q = db.transaction("state").objectStore("state").get("book"); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
    db.close(); return row?.data || null;
  } catch { return null; }
}
async function persist() {
  try {
    const db = await openDB();
    await new Promise((ok, no) => { const tx = db.transaction("state", "readwrite"); tx.objectStore("state").put({id:"book", data:book}); tx.oncomplete = ok; tx.onerror = () => no(tx.error); tx.onabort = () => no(tx.error); });
    db.close(); return true;
  } catch { return false; }
}
async function clearSaved() { try { const db = await openDB(); await new Promise((ok) => { const tx = db.transaction("state","readwrite"); tx.objectStore("state").delete("book"); tx.oncomplete = ok; tx.onerror = ok; }); db.close(); } catch {} }
let saveTimer;
function queueSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => { const ok = await persist(); api.onsave?.(ok); }, 500);
}
const valid = ["cover", "memories", "messages", "album"];
function route() {
  const hash = location.hash.slice(1).toLowerCase();
  return valid.includes(hash) ? hash : "cover";
}
function renderRoute(focus = true) {
  const name = route();
  $$(".page[data-page]").forEach((el) => { el.hidden = el.dataset.page !== name; });
  $$("#site-nav [data-link]").forEach((a) => {
    if (a.dataset.link === name) a.setAttribute("aria-current","page"); else a.removeAttribute("aria-current");
  });
  $("#site-nav").hidden = $("#site-footer").hidden = name === "cover";
  document.title = name === "cover" ? "A Little Book of Us" : name[0].toUpperCase() + name.slice(1) + " · A Little Book of Us";
  window.scrollTo({top:0,behavior:"instant"});
  if (name === "cover") {
    $("#unwrap").disabled = false;
    $("#gift").classList.remove("unwrapped");
  }
  if (focus) $("#"+name+"-title").focus({preventScroll:true});
}
window.addEventListener("hashchange", () => renderRoute());
$("#unwrap").addEventListener("click", () => {
  const skip = matchMedia("(prefers-reduced-motion: reduce)").matches;
  $("#unwrap").disabled = true;
  $("#gift").classList.add("unwrapped");
  if (skip) location.hash = "memories";
  else setTimeout(() => { if (route() === "cover") location.hash = "memories"; }, 420);
});
function makePrint(photo, featured) {
  const btn = document.createElement("button");
  btn.type = "button"; btn.className = "print" + (featured ? " featured" : "");
  btn.setAttribute("aria-label", "Open photo: "+photo.title);
  const wrap = document.createElement("div"); wrap.className = "photo"; wrap.append(image(photo, featured));
  const caption = document.createElement("span"); caption.className = "caption"; text(caption, photo.title);
  btn.append(wrap, caption);
  btn.addEventListener("click", () => showPhoto(photo.id, btn));
  return btn;
}
function renderFeatured() {
  $$("#collage .print").forEach((el) => el.remove());
  (book.featured || []).slice(0,3).forEach((id) => {
    const photo = catalog().find((x) => x.id === id);
    if (photo) $("#collage").append(makePrint(photo, true));
  });
}
function renderAlbum() {
  const all = catalog();
  $("#album-grid").replaceChildren(...all.slice(0,limit).map((p) => makePrint(p,false)));
  text($("#album-count"), all.length+" "+(all.length===1?"print":"prints"));
  $("#more").hidden = all.length <= limit;
}
$("#more").addEventListener("click", () => {
  const start = limit;
  limit += 12;
  renderAlbum();
  $("#album-grid").children[start]?.focus();
});
function dialogOpen(from) {
  if (!story.open) { lastTrigger = from || document.activeElement; story.showModal(); }
}
function showPhoto(id, from) {
  const all = catalog();
  const i = all.findIndex((p) => p.id === id);
  if (i < 0) return;
  selected = i;
  const p = all[i];
  const target = $("#story-photo"); target.hidden = false; target.replaceChildren(image(p,true));
  text($("#story-title"), p.title);
  text($("#story-body"), p.story || "A photo added to the album.");
  text($("#story-kicker"), "Print "+(i+1)+" of "+all.length);
  $("#story-controls").hidden = all.length < 2;
  dialogOpen(from);
}
function showNote(n, from) {
  selected = -1;
  $("#story-photo").hidden = true; $("#story-photo").replaceChildren();
  $("#story-controls").hidden = true;
  text($("#story-kicker"), "A note in the margins");
  text($("#story-title"), n.title);
  text($("#story-body"), n.body);
  dialogOpen(from);
}
function step(by) {
  const all = catalog();
  if (selected >= 0 && all.length > 1) showPhoto(all[(selected+by+all.length)%all.length].id);
}
$("#prev-photo").addEventListener("click", () => step(-1));
$("#next-photo").addEventListener("click", () => step(1));
story.addEventListener("keydown", (e) => {
  if (selected < 0) return;
  if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); step(e.key==="ArrowRight"?1:-1); }
});
story.addEventListener("close", () => { selected = -1; lastTrigger?.focus({preventScroll:true}); });
$("#inside-joke").addEventListener("click", (e) => showNote(book.joke, e.currentTarget));
$("#random").addEventListener("click", (e) => {
  const all = catalog();
  const options = all.filter((p) => p.id !== lastRandom);
  if (!all.length) return;
  const pool = options.length ? options : all;
  const p = pool[Math.floor(Math.random()*pool.length)];
  lastRandom = p.id;
  showPhoto(p.id,e.currentTarget);
});
document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => story.close()));
story.addEventListener("click", (e) => { if (e.target===story) story.close(); });
function renderMessages() {
  const notes = book.messages || [];
  $("#note-stack").replaceChildren(...notes.map((n) => {
    const d = document.createElement("details"); d.className = "note-fold";
    const sum = document.createElement("summary"); text(sum,n.title);
    const body = document.createElement("div"); body.className = "note-body";
    String(n.body).split(/\n\s*\n/).filter(Boolean).forEach((para) => { const p = document.createElement("p"); text(p,para.trim()); body.append(p); });
    // Long notes scroll inside the paper. Make that area reachable by keyboard.
    d.addEventListener("toggle", () => {
      if (d.open && body.scrollHeight > body.clientHeight + 1) { body.tabIndex = 0; body.setAttribute("role","region"); body.setAttribute("aria-label", n.title); }
      else { body.removeAttribute("tabindex"); body.removeAttribute("role"); body.removeAttribute("aria-label"); }
    });
    d.append(sum,body); return d;
  }));
  text($("#dedication"),book.dedication);
  text($("#subtitle"),book.subtitle);
  text($("#letter-greeting"),book.letter.greeting);
  text($("#letter-signature"),book.letter.signature);
  $("#cover-photo").replaceChildren(image({image:book.coverPhoto,alt:""},true));
  $("#edit").hidden = $("#add-photos").hidden = !LOCAL;
  $("#letter-body").replaceChildren(...String(book.letter.body).split(/\n\s*\n/).filter(Boolean).map((line) => {
    const p = document.createElement("p"); text(p,line); return p;
  }));
}
$("#letter-toggle").addEventListener("click", (e) => {
  const b = e.currentTarget, letter = $("#last-letter"), opening = letter.hidden;
  letter.hidden = !opening;
  b.setAttribute("aria-expanded",String(opening));
  text(b.lastElementChild, opening?"Fold the letter":"One last note");
  if (opening) letter.scrollIntoView({block:"nearest",behavior:"auto"});
});
function compress(file) {
  return new Promise((resolve,reject) => {
    const img = new Image(), source = URL.createObjectURL(file);
    const done = () => URL.revokeObjectURL(source);
    img.onload = () => {
      try {
        const ratio = Math.min(1,1400/Math.max(img.naturalWidth,img.naturalHeight));
        const canvas = document.createElement("canvas"); canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio)); canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));
        canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);
        const data=canvas.toDataURL("image/webp",.82);
        if (data==="data:,") throw Error("No image data");
        resolve(data);
      } catch (e) { reject(e); } finally { done(); }
    };
    img.onerror = () => { done(); reject(Error("Photo format not supported")); };
    img.src = source;
  });
}
function renderAll() { renderMessages(); renderFeatured(); renderAlbum(); }
const api = window.BookApp = {
  get: () => book, local: LOCAL, defaults, clean, notify,
  update() { renderAll(); queueSave(); },
  async reset() { clearTimeout(saveTimer); book = structuredClone(defaults); await clearSaved(); renderAll(); },
  exportJs() { return "window.SCRAPBOOK_CONTENT = " + JSON.stringify(book, null, 2) + ";\n"; },
  compress
};
renderAll(); renderRoute(false);
if (LOCAL) load().then((saved) => { if (saved) { book = {...structuredClone(defaults), ...saved}; renderAll(); } });
})();
