// Passcode gate: decrypts content.enc in the browser, then starts the book. Nothing is sent anywhere.
(() => {
  const root = document.documentElement;
  root.classList.add("locked");
  const css = document.createElement("style");
  css.textContent = "html.locked body>*:not(#gate){display:none!important}#gate{min-height:100dvh;display:grid;place-items:center;padding:20px}#gate form{width:min(380px,100%);background:var(--paper) url(assets/paper.svg);border:1px solid var(--edge);border-radius:6px 12px 7px 13px;box-shadow:var(--shadow);padding:1.6rem 1.4rem;text-align:center}#gate h1{font:700 2rem/1.1 var(--script);margin:0 0 .3rem}#gate p{margin:.2rem 0 1rem;color:var(--quiet)}#gate input{box-sizing:border-box;width:100%;font:inherit;font-size:1.05rem;text-align:center;padding:.65rem;border:1px solid var(--edge);border-radius:6px;background:#fff;color:var(--ink)}#gate button{margin-top:.9rem;font:inherit;font-weight:600;padding:.6rem 1.3rem;border:1px solid #e2b69f;border-radius:5px 9px 6px 10px;background:#ffe3cf;color:var(--ink);cursor:pointer}#gate button:disabled{opacity:.6;cursor:wait}#gate [role=alert]{min-height:1.5em;margin:.6rem 0 0;color:#a0443a}";
  document.head.append(css);
  const gate = document.createElement("div");
  gate.id = "gate";
  gate.innerHTML = '<form><h1>A little book</h1><p>Type the passcode you were given.</p><input type="password" autocomplete="off" aria-label="Passcode" required><div><button>Open</button></div><p role="alert"></p></form>';
  document.body.prepend(gate);
  const form = gate.querySelector("form"), input = gate.querySelector("input"), btn = gate.querySelector("button"), msg = gate.querySelector("[role=alert]");
  input.focus();
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  async function decrypt(pass) {
    const r = await fetch("content.enc", { cache: "no-cache" });
    if (!r.ok) throw new Error("missing");
    const e = await r.json();
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: unb64(e.salt), iterations: e.iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(e.iv) }, key, unb64(e.data)));
  }
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    btn.disabled = true; msg.textContent = "";
    let js;
    try { js = await decrypt(input.value.trim()); }
    catch (err) { msg.textContent = err.message === "missing" ? "This page is not ready yet." : "That is not the right passcode."; btn.disabled = false; input.select(); return; }
    new Function(js)();
    gate.remove(); root.classList.remove("locked");
    for (const src of ["script.js", "studio.js"]) { const s = document.createElement("script"); s.src = src; s.async = false; document.body.append(s); }
  });
})();
