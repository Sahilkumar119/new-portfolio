// Usage: PASSCODE='...' node scripts/encrypt-page.mjs <content.js> <out content.enc>
// Encrypts a Studio export with AES-GCM; key from PBKDF2-SHA256 (600k rounds). Pair: public/shruti/gate.js
import { readFileSync, writeFileSync } from "node:fs";
const [src, out] = process.argv.slice(2);
const pass = process.env.PASSCODE;
if (!src || !out || !pass) { console.error("usage: PASSCODE=... node encrypt-page.mjs content.js content.enc"); process.exit(1); }
const text = readFileSync(src, "utf8");
if (!/^\s*(\/\/[^\n]*\n\s*)*window\.SCRAPBOOK_CONTENT\s*=/.test(text)) { console.error("not a content.js file"); process.exit(1); }
const { subtle } = globalThis.crypto, iter = 600000;
const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
const base = await subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]);
const key = await subtle.deriveKey({ name: "PBKDF2", salt, iterations: iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
const data = new Uint8Array(await subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(text)));
const b64 = (u) => Buffer.from(u).toString("base64");
writeFileSync(out, JSON.stringify({ v: 1, iter, salt: b64(salt), iv: b64(iv), data: b64(data) }));
console.log("wrote", out, data.length, "bytes");
