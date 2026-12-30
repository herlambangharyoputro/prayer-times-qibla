import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { render } from "./tools/build-sw.mjs";

test("sw.js sesuai dengan isi berkas (jalankan npm run build:sw bila gagal)", () => {
  assert.equal(readFileSync(new URL("./sw.js", import.meta.url), "utf8"), render());
});
test("ikon di manifest tersedia", () => {
  const manifest = JSON.parse(readFileSync(new URL("./manifest.webmanifest", import.meta.url)));
  for (const { src } of manifest.icons) assert.ok(existsSync(new URL(src, import.meta.url)), src);
});
