// Boots dist-single/Rotodynamics.html in jsdom (as a file:// page and as a
// served page) and checks that the app renders and calculates.
// Usage: node scripts/smoke-single.mjs [path-to-html]
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { JSDOM } from "jsdom";

const path = resolve(process.argv[2] ?? "dist-single/Rotodynamics.html");
const source = readFileSync(path, "utf-8");

// jsdom does not run <script type="module">; run the inlined bundle as a
// deferred classic script instead (what the browser does with modules).
const open = '<script type="module">';
const i = source.indexOf(open);
const j = source.indexOf("</script>", i);
if (i < 0 || j < 0) throw new Error("No inlined module script found");
if (/<(script|link)[^>]+(src|href)="(?!data:)[^"]+"/.test(source)) {
  throw new Error("The single file still references external files");
}
const code = source.slice(i + open.length, j);
const html = source.slice(0, i) + source.slice(j + "</script>".length);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function check(url) {
  const dom = new JSDOM(html, { url, runScripts: "dangerously", pretendToBeVisual: true });
  const errors = [];
  dom.window.addEventListener("error", (e) => errors.push(String(e.error ?? e.message)));
  const { document: d } = dom.window;
  const s = d.createElement("script");
  s.textContent = code;
  d.body.appendChild(s);
  await sleep(300);
  const h1 = d.querySelector("h1")?.textContent;
  const example = [...d.querySelectorAll("button")].find((b) => b.textContent === "Cargar ejemplo");
  example?.click();
  await sleep(200);
  const plots = d.querySelectorAll("svg[role=img]").length;
  dom.window.close();
  const ok = errors.length === 0 && h1 === "Conversión de vectores de vibración" && plots > 0;
  console.log(`${ok ? "OK  " : "FAIL"} ${url}  h1="${h1}" plots=${plots}${errors.length ? " errors=" + errors.join(" | ") : ""}`);
  return ok;
}

const results = [await check("file://" + path), await check("http://localhost/Rotodynamics.html")];
process.exit(results.every(Boolean) ? 0 : 1);
