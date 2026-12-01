// Asset and normal-screen integration checks for the 3D remaster.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { gunzipSync } from "node:zlib";
import test from "node:test";
import { runInNewContext, Script } from "node:vm";
import { root } from "./lib.mjs";

const source = (name) => readFileSync(join(root, "src", name + ".js"), "utf8");
const assetRoot = join(root, "assets");
const outputRoot = join(root, "out");
const manifest = JSON.parse(readFileSync(join(assetRoot, "manifest.json"), "utf8"));
const keys = ["d_flat", "a_flat", "e_flat", "b_flat", "f", "c", "g", "d", "a", "e", "b"];
const modelIds = [
  ...Array.from({ length: 8 }, (_, i) => "guest_" + String(i).padStart(2, "0")),
  ...Array.from({ length: 8 }, (_, i) => "door_" + String(i).padStart(2, "0")),
  "stage_diorama", "stage_mic", "stage_monitor", "stage_speaker",
  "inst_kalimba", "inst_handbells", "prop_remote", "prop_scorestand",
  ...keys.map((key) => "card_" + key), "reward_stamp"
];
const imageIds = modelIds.concat(keys.map((key) => "card_" + key + "_back"));
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const filesUnder = (directory) => readdirSync(directory).flatMap((name) => {
  const path = join(directory, name);
  return statSync(path).isDirectory() ? filesUnder(path) : [path];
});
const asPlain = (value) => JSON.parse(JSON.stringify(value));
const isBrowserSourceAsset = (path) => {
  const name = relative(assetRoot, path).split(sep).join("/");
  return !["models", "model-sources"].includes(name.split("/")[0]) &&
    !name.endsWith(".gz") && name !== "vendor/model-viewer.min.js";
};
function restoredModel(id) {
  const source = join(assetRoot, "model-sources", id + ".glb.gz");
  const bytes = id === "stage_diorama"
    ? Buffer.concat([1, 2, 3].map((part) => readFileSync(source + ".part" + part)))
    : readFileSync(source);
  return gunzipSync(bytes);
}

function interfaceContext() {
  const document = { addEventListener() {} };
  const definition = ["theory", "flow", "seeds", "store", "assets"].map(source).join("\n");
  return runInNewContext(definition + `
    const App = {
      save: Store.fresh(), room: 0, result: null, marks: {}, sound: "none",
      howtoAt: 0, tests: [], confirmReset: false
    };
    ` + source("screens") + "\n;({ Art, Lobby, App, Store, keyName, ROOMS });",
  { document }, { timeout: 10000 });
}

function validateReferences(markup, label) {
  for (const [, location] of markup.matchAll(/(?:src|poster|href)="(assets\/[^\"]+)"/g)) {
    assert.ok(existsSync(join(outputRoot, location)), label + " missing " + location);
  }
}

test("compressed sources restore 36 standalone GLBs and the deployment includes 47 WebPs", () => {
  assert.deepEqual(manifest.assets.map((entry) => entry.id).sort(), modelIds.slice().sort());
  const models = readdirSync(join(outputRoot, "assets/models")).filter((name) => name.endsWith(".glb"));
  assert.deepEqual(models.sort(), modelIds.map((id) => id + ".glb").sort());
  const images = readdirSync(join(assetRoot, "images")).filter((name) => name.endsWith(".webp"));
  assert.deepEqual(images.sort(), imageIds.map((id) => id + ".webp").sort());
  for (const id of modelIds) {
    const bytes = restoredModel(id);
    const record = manifest.assets.find((entry) => entry.id === id);
    assert.equal(bytes.length, record.modelBytes, id + " source byte length");
    assert.equal(digest(bytes), record.sourceModelSha256, id + " source digest");
    assert.equal(digest(readFileSync(join(outputRoot, "assets/models", id + ".glb"))), record.sourceModelSha256, id + " deployed model digest");
    assert.equal(bytes.toString("ascii", 0, 4), "glTF", id);
    assert.equal(bytes.readUInt32LE(4), 2, id);
    assert.equal(bytes.readUInt32LE(8), bytes.length, id + " truncated GLB");
    assert.equal(bytes.readUInt32LE(16), 0x4e4f534a, id + " JSON chunk");
    const jsonLength = bytes.readUInt32LE(12);
    const gltf = JSON.parse(bytes.toString("utf8", 20, 20 + jsonLength));
    assert.ok(gltf.meshes.length > 0 && gltf.materials.length > 0, id + " geometry/materials");
    assert.equal(gltf.buffers.length, 1, id);
    assert.equal(gltf.buffers[0].uri, undefined, id + " external buffer");
    assert.equal(bytes.readUInt32LE(24 + jsonLength), 0x004e4942, id + " BIN chunk");
    const binaryLength = bytes.readUInt32LE(20 + jsonLength);
    assert.ok(binaryLength >= gltf.buffers[0].byteLength && binaryLength - gltf.buffers[0].byteLength <= 3, id);
    assert.equal(bytes.length, 28 + jsonLength + binaryLength, id);
    for (const view of gltf.bufferViews) {
      assert.equal(view.buffer, 0, id);
      assert.ok((view.byteOffset || 0) + view.byteLength <= gltf.buffers[0].byteLength, id + " buffer range");
    }
    for (const image of gltf.images || []) assert.equal(image.uri, undefined, id + " external texture");
  }
  for (const id of imageIds) {
    const bytes = readFileSync(join(assetRoot, "images", id + ".webp"));
    assert.equal(bytes.toString("ascii", 0, 4), "RIFF", id);
    assert.equal(bytes.toString("ascii", 8, 12), "WEBP", id);
    assert.equal(bytes.readUInt32LE(4) + 8, bytes.length, id + " truncated image");
    assert.ok(bytes.length > 1024, id + " empty image");
  }
});

test("the deployment includes browser-ready assets and the restored local viewer", () => {
  const paths = filesUnder(assetRoot).filter(isBrowserSourceAsset);
  const viewer = gunzipSync(readFileSync(join(assetRoot, "vendor/model-viewer.min.js.gz")));
  assert.equal(digest(readFileSync(join(outputRoot, "assets/vendor/model-viewer.min.js"))), digest(viewer));
  const deployed = filesUnder(join(outputRoot, "assets"));
  assert.ok(!deployed.some((path) => /(?:\.gz(?:\.part\d+)?$|model-sources)/.test(path)), "compressed sources stay outside deployment");
  for (const path of paths) {
    const expected = join(outputRoot, "assets", relative(assetRoot, path));
    assert.ok(existsSync(expected), "deployment copy missing " + expected);
    assert.equal(digest(readFileSync(expected)), digest(readFileSync(path)), expected);
  }
  const html = readFileSync(join(outputRoot, "index.html"), "utf8");
  const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)];
  assert.ok(scripts.length > 0, "inline product script");
  for (const [, code] of scripts) new Script(code, { filename: "out/index.html" });
  assert.doesNotMatch(html, /<(?:script|link)[^>]+(?:src|href)=["']https?:/i, "self-host scripts/styles");
  validateReferences(html.replace(/<script(?:\s[^>]*)?>[\s\S]*?<\/script>/g, ""), "HTML");
});

test("asset catalog and all 11 key cards follow the lesson circle of fifths", () => {
  const { Art, keyName } = interfaceContext();
  assert.deepEqual(asPlain(Art.entries).map((entry) => entry.id).sort(), modelIds.slice().sort());
  for (let k = -5; k <= 5; k++) {
    const id = "card_" + keys[k + 5];
    assert.equal(Art.key(k), id, "key " + k);
    assert.ok(Art.label(id).includes(keyName(k)), id + " name");
  }
  for (const entry of Art.entries) {
    const markup = Art.image(entry.id, "", entry.label);
    validateReferences(markup, entry.id);
    assert.match(markup, /<img[^>]+alt="[^"]+"/, entry.id + " descriptive fallback");
    assert.match(markup, /decoding="async"/, entry.id);
  }
  assert.equal(Art.image("../../invalid"), "", "unlisted paths are not rendered");
});

test("normal title, map, completed rooms, and owned-card records resolve their artwork", () => {
  const { Lobby, App, ROOMS } = interfaceContext();
  const title = Lobby.title();
  validateReferences(title, "title");
  assert.ok(title.includes("stage_diorama"), "title uses the modeled stage");
  assert.ok(title.includes('data-action="start"'), "normal start entry point");
  const fresh = Lobby.map();
  validateReferences(fresh, "fresh map");
  for (let room = 0; room < 8; room++) {
    assert.ok(fresh.includes("door_" + String(room).padStart(2, "0")), "room door " + room);
    App.save.rooms[ROOMS[room].id] = { done: true, stamp: true, best: ROOMS[room].jobs.length, plays: 1 };
    App.room = room;
    App.result = { count: ROOMS[room].jobs.length, stamp: true, newCards: [], topCause: "" };
    const result = Lobby.result();
    validateReferences(result, "result " + room);
    assert.ok(result.includes("guest_" + String(room).padStart(2, "0")), "room guest " + room);
    assert.ok(result.includes("reward_stamp"), "completed stamp " + room);
  }
  App.save.cards = [];
  assert.ok(!Lobby.book().includes('src="assets/images/card_'), "unearned cards remain concealed");
  App.save.cards = Array.from({ length: 11 }, (_, i) => i - 5);
  const book = Lobby.book();
  validateReferences(book, "card book");
  for (const key of keys) assert.ok(book.includes("card_" + key), key + " collectible");
});


test("a checkout without local GLB or viewer JS copies builds from compressed sources", () => {
  const directory = mkdtempSync(join(tmpdir(), "kmn-remaster-build-"));
  try {
    for (const name of ["src", "tools"]) cpSync(join(root, name), join(directory, name), { recursive: true });
    cpSync(assetRoot, join(directory, "assets"), {
      recursive: true,
      filter: (path) => {
        const name = relative(assetRoot, path).split(sep).join("/");
        return name.split("/")[0] !== "models" && name !== "vendor/model-viewer.min.js";
      }
    });
    assert.ok(!existsSync(join(directory, "assets/models")));
    assert.ok(!existsSync(join(directory, "assets/vendor/model-viewer.min.js")));
    execFileSync(process.execPath, [join(directory, "tools/build.mjs")], { cwd: directory, stdio: "pipe" });
    for (const entry of manifest.assets) {
      assert.equal(digest(readFileSync(join(directory, "out/assets", entry.model))), entry.sourceModelSha256, entry.id);
    }
    const viewer = gunzipSync(readFileSync(join(directory, "assets/vendor/model-viewer.min.js.gz")));
    assert.equal(digest(readFileSync(join(directory, "out/assets/vendor/model-viewer.min.js"))), digest(viewer));
  } finally { rmSync(directory, { recursive: true, force: true }); }
});
