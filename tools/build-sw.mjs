// Mengisi daftar berkas dan versi di sw.js. Versi berubah hanya bila isi berkas berubah.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root));
const list = (dir, test) => readdirSync(new URL(dir, root)).filter(test).map((f) => dir.replace("./", "") + f);

function hashOf(files, seed = "") {
  const hash = createHash("sha256").update(seed);
  for (const f of files) hash.update(f).update(read(f));
  return hash.digest("hex").slice(0, 12);
}

const fields = (version, assets, prefix = "") => [
  [new RegExp(`^const ${prefix}VERSION = .*$`, "m"), `const ${prefix}VERSION = "${version}";`],
  [new RegExp(`^const ${prefix}ASSETS = \\[[^\\]]*\\];$`, "m"), `const ${prefix}ASSETS = [\n${assets.map((a) => `  "${a}",`).join("\n")}\n];`],
];

export function render() {
  const app = [
    "favicon.ico",
    "index.html",
    "manifest.webmanifest",
    ...list("./", (f) => f.endsWith(".js") && f !== "sw.js"),
    ...list("icons/", (f) => f.endsWith(".png")),
  ].sort();
  const data = list("quran/", (f) => !f.endsWith("LICENSE.txt")).sort();
  let source = read("sw.js").toString();
  const apply = (rules) => rules.forEach(([from, to]) => (source = source.replace(from, () => to)));
  apply(fields("", []));
  apply(fields(hashOf(data), data, "DATA_"));
  apply(fields(hashOf(app, source), ["./", ...app.filter((f) => f !== "index.html")]));
  return source;
}

if (process.argv[1]?.endsWith("build-sw.mjs")) {
  writeFileSync(new URL("sw.js", root), render());
  console.log("sw.js diperbarui");
}
