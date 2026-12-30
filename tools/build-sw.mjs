// Mengisi daftar berkas dan versi di sw.js. Versi berubah hanya bila isi berkas berubah.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root));

export function render() {
  const js = readdirSync(root).filter((f) => f.endsWith(".js") && f !== "sw.js");
  const icons = readdirSync(new URL("icons/", root)).filter((f) => f.endsWith(".png")).map((f) => `icons/${f}`);
  const files = ["index.html", "manifest.webmanifest", ...js, ...icons].sort();
  const source = read("sw.js").toString();
  const template = source.replace(/^const VERSION = .*$/m, "").replace(/^const ASSETS = \[[^\]]*\];$/m, "");
  const hash = createHash("sha256").update(template);
  for (const f of files) hash.update(f).update(read(f));
  const assets = ["./", ...files.filter((f) => f !== "index.html")];
  return source
    .replace(/^const VERSION = .*$/m, `const VERSION = "${hash.digest("hex").slice(0, 12)}";`)
    .replace(/^const ASSETS = \[[^\]]*\];$/m, `const ASSETS = [\n${assets.map((a) => `  "${a}",`).join("\n")}\n];`);
}

if (process.argv[1]?.endsWith("build-sw.mjs")) {
  writeFileSync(new URL("sw.js", root), render());
  console.log("sw.js diperbarui");
}
