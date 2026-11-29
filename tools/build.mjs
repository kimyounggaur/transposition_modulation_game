import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { compose, engine, root, sha256 } from "./lib.mjs";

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
writeFileSync(path, html);
const bytes = Buffer.byteLength(html);
console.log(JSON.stringify({ file: path, bytes, lines: html.split("\n").length, sha256: digest }));
if (!reference && bytes > 250000) throw new Error("250 KB budget exceeded");
