// Locks the status page with a password for publishing (STATUS_PASSWORD).
// The whole page is encrypted at build time (PBKDF2-SHA256 + AES-GCM), so the
// published file holds only the ciphertext and a password form: without the
// password the content is not in the page at all. Decryption runs in the
// visitor's browser with the Web Crypto API.

import { webcrypto } from "node:crypto";

const { subtle } = webcrypto;
const ITERATIONS = 600_000;
export const MIN_LENGTH = 12;

const b64 = (bytes) => Buffer.from(bytes).toString("base64");

export async function encrypt(html, password) {
  const salt = webcrypto.getRandomValues(new Uint8Array(16));
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const base = await subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  const key = await subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: ITERATIONS, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt"],
  );
  const data = await subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(html));
  return { salt: b64(salt), iv: b64(iv), iterations: ITERATIONS, data: b64(new Uint8Array(data)) };
}

// Node-side decryption, used by the tests to prove the round trip.
export async function decrypt(payload, password) {
  const from = (s) => Uint8Array.from(Buffer.from(s, "base64"));
  const base = await subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  const key = await subtle.deriveKey(
    { name: "PBKDF2", salt: from(payload.salt), iterations: payload.iterations, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["decrypt"],
  );
  const html = await subtle.decrypt({ name: "AES-GCM", iv: from(payload.iv) }, key, from(payload.data));
  return new TextDecoder().decode(html);
}

export function lockedPage(payload) {
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="description" content="صفحة متابعة حالة المشروع، محمية برمز. أدخل الرمز لعرضها.">
<title>حالة المشروع: محمية برمز</title>
<style>
:root{--bg:#f6f7f9;--surface:#fff;--text:#1a1a1a;--muted:#555b66;--border:#c9ced6;--accent:#1f5fbf;--error:#a3221a;color-scheme:light dark}
@media (prefers-color-scheme:dark){:root{--bg:#121417;--surface:#1b1e23;--text:#ececec;--muted:#a9b0bb;--border:#454b55;--accent:#8ab4ff;--error:#ffb3ab}}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:system-ui,"Segoe UI",Tahoma,sans-serif;background:var(--bg);color:var(--text);line-height:1.7;min-block-size:100dvh;display:grid;place-items:center;padding:1.25rem}
main{inline-size:min(100%,24rem);background:var(--surface);border:1px solid var(--border);border-radius:.75rem;padding:1.5rem}
h1{font-size:1.25rem;margin-block-end:.25rem}
p{color:var(--muted);font-size:.95rem;margin-block-end:1rem}
label{display:block;font-weight:700;margin-block-end:.35rem}
input{inline-size:100%;font:inherit;padding:.6rem .75rem;border:1px solid var(--border);border-radius:.5rem;background:var(--bg);color:var(--text)}
button{margin-block-start:.9rem;inline-size:100%;min-block-size:44px;font:inherit;font-weight:700;color:#fff;background:#1f5fbf;border:0;border-radius:.5rem;cursor:pointer}
:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
#error{color:var(--error);font-weight:700;margin-block:.75rem 0;min-block-size:1.7em}
</style>
</head>
<body>
<main>
  <h1>حالة المشروع</h1>
  <p>هذه الصفحة محمية برمز. أدخله لعرضها.</p>
  <form id="unlock">
    <label for="password">الرمز</label>
    <input id="password" type="password" autocomplete="current-password" required>
    <button type="submit">اعرض الصفحة</button>
    <p id="error" role="alert"></p>
  </form>
  <noscript><p>تحتاج هذه الصفحة إلى تفعيل JavaScript لفك تشفيرها.</p></noscript>
</main>
<script>
const P = ${JSON.stringify(payload)};
const KEY = "status-password:" + location.pathname;
const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function unlock(password) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: bytes(P.salt), iterations: P.iterations, hash: "SHA-256" },
    base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  const html = new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(P.iv) }, key, bytes(P.data)));
  sessionStorage.setItem(KEY, password);
  document.open();
  document.write(html);
  document.close();
}
const form = document.getElementById("unlock");
const error = document.getElementById("error");
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  error.textContent = "";
  try {
    await unlock(document.getElementById("password").value);
  } catch {
    error.textContent = "الرمز غير صحيح.";
  }
});
const saved = sessionStorage.getItem(KEY);
if (saved) unlock(saved).catch(() => sessionStorage.removeItem(KEY));
</script>
</body>
</html>
`;
}
