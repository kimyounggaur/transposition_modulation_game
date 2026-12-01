import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { createHash } from "node:crypto";

export const root = fileURLToPath(new URL("../", import.meta.url));
export const read = (path) => readFileSync(join(root, path), "utf8");
export const sha256 = (input) => createHash("sha256").update(input).digest("hex");
const sections = ["theory", "flow", "seeds", "scenes", "store", "state", "view", "assets", "screens", "audio", "viewer", "run", "tests", "product-tests", "boot"];
const withoutFinalLF = (s) => s.replace(/\n+$/, "");

export function compose({ overrides = {}, reference = false } = {}) {
  const files = reference ? referenceFiles() : Object.fromEntries(
    ["shell.html", "style.css", "product.css", "remaster.css", ...sections.map((s) => s + ".js")]
      .map((path) => [path, read("src/" + path)])
  );
  Object.assign(files, overrides);
  const scripts = reference ? ["theory", "flow", "seeds", "state", "view", "audio", "run", "tests", "boot"] : sections;
  const js = scripts.map((section) => withoutFinalLF(files[section + ".js"])).join("\n\n");
  const css = [files["style.css"], files["product.css"], files["remaster.css"]].filter(Boolean).map(withoutFinalLF).join("\n\n");
  const shell = files["shell.html"];
  if (shell.split("/*STYLE*/").length !== 2 || shell.split("/*SCRIPT*/").length !== 2) throw new Error("shell needs one CSS and one JS placeholder");
  return withoutFinalLF(shell.replace("/*STYLE*/", () => css).replace("/*SCRIPT*/", () => js)) + "\n";
}

let original;
export function referenceFiles() {
  if (!original) {
    original = Object.fromEntries([...read("docs/design.md").matchAll(/^### C\.\d+ `src\/([^`]+)`\n\n`{3}[^\n]*\n([\s\S]*?)^`{3}$/gm)].map(([, file, body]) => [file, body]));
    if (Object.keys(original).length !== 11) throw new Error("Appendix C must contain eleven source sections");
  }
  return { ...original };
}

export function engine(overrides = {}) {
  const src = (file) => overrides[file] ?? read("src/" + file);
  const js = [src("theory.js"), src("flow.js"), src("seeds.js"),
    "const SETS = [SPIKE, SPIKE2, ...ROOMS]; const ALL = SETS.map(s => s.jobs.map(buildModel));",
    src("tests.js"),
    "({ALL,SETS,F,buildModel,runTests,scaleOf,keyName,tonicPc,noteName,noteAt,midiOf,roleOf,signOf,moveOf,moveNotes,sigPos,sigOf,staffPos,ledgersOf,writeNote,readNote,stepsOf,diffRows,parseMel,hz,fitFrames,spell,inFrame,inStaff,dstep,roleText})"
  ].join("\n\n");
  return runInNewContext(js, {}, { filename: "kmn-core.js", timeout: 10000 });
}
