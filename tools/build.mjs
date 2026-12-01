import { mkdirSync, writeFileSync, cpSync, readFileSync, rmSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { gunzipSync } from "node:zlib";
import { compose, engine, root, sha256 } from "./lib.mjs";

function restoreAssets(output) {
  const source = join(root, "assets");
  const manifest = JSON.parse(readFileSync(join(source, "manifest.json"), "utf8"));
  const models = manifest.assets.map((entry) => {
    const name = entry.id + ".glb.gz";
    const compressed = entry.id === "stage_diorama"
      ? Buffer.concat([1, 2, 3].map((part) => readFileSync(join(source, "model-sources", name + ".part" + part))))
      : readFileSync(join(source, "model-sources", name));
    const bytes = gunzipSync(compressed);
    if (bytes.length !== entry.modelBytes || sha256(bytes) !== entry.sourceModelSha256) {
      throw new Error(entry.id + " model source does not match the asset manifest");
    }
    return { file: entry.model, bytes };
  });
  const viewer = gunzipSync(readFileSync(join(source, "vendor", "model-viewer.min.js.gz")));
  const destination = join(output, "assets");
  // The compressed source files stay in Git. Only browser-ready assets enter the deployment.
  rmSync(destination, { recursive: true, force: true });
  cpSync(source, destination, {
    recursive: true,
    filter: (path) => {
      const name = relative(source, path).split(sep).join("/");
      return !["models", "model-sources"].includes(name.split("/")[0]) &&
        !name.endsWith(".gz") && name !== "vendor/model-viewer.min.js";
    }
  });
  mkdirSync(join(destination, "models"), { recursive: true });
  for (const model of models) writeFileSync(join(destination, model.file), model.bytes);
  mkdirSync(join(destination, "vendor"), { recursive: true });
  writeFileSync(join(destination, "vendor", "model-viewer.min.js"), viewer);
}

const reference = process.argv.includes("--reference");
const html = compose({ reference });
const digest = sha256(html);
if (reference && digest !== "9f655836223b56e2e3ed3ead9ce36f92b860bb9bb631376a9f638b6577a92799") throw new Error("Appendix C reference hash differs");
if (!reference) {
  const { ALL, F } = engine();
  for (const m of ALL.flat()) {
    const reasons = F.check(m);
    if (reasons.length) throw new Error(m.id + " " + reasons.join("; "));
  }
}
const output = join(root, reference ? "out-reference" : "out");
const path = join(output, "index.html");
mkdirSync(output, {recursive:true});
if (!reference) restoreAssets(output);
writeFileSync(path, html);
const bytes = Buffer.byteLength(html);
console.log(JSON.stringify({ file: path, bytes, lines: html.split("\n").length, sha256: digest }));
if (!reference && bytes > 250000) throw new Error("250 KB budget exceeded");
