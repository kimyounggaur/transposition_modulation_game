import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { setImmediate as nextTurn } from "node:timers/promises";
import vm from "node:vm";

const source = await Promise.all(["theory", "flow", "seeds", "audio"].map(name =>
  readFile(new URL(`../src/${name}.js`, import.meta.url), "utf8")
));

function audioHarness(initial = "running") {
  const trace = { sources: [], contexts: [], states: [] };
  class Param {
    value = 0;
    events = [];
    setValueAtTime(value, at) { this.events.push(["set", value, at]); }
    linearRampToValueAtTime(value, at) { this.events.push(["ramp", value, at]); }
    cancelScheduledValues(at) { this.events.push(["cancel", at]); }
  }
  class Node {
    outputs = [];
    connect(node) { this.outputs.push(node); return node; }
  }
  class Source extends Node {
    frequency = new Param();
    starts = [];
    stops = [];
    constructor(kind) { super(); this.kind = kind; trace.sources.push(this); }
    start(at) { this.starts.push(at); }
    stop(at) { this.stops.push(at); }
  }
  class Context {
    state = initial;
    sampleRate = 48000;
    currentTime = 2;
    destination = new Node();
    constructor() {
      if (initial === "unavailable") throw new Error("device unavailable");
      trace.contexts.push(this);
    }
    createGain() { return Object.assign(new Node(), { gain: new Param() }); }
    createOscillator() { return new Source("tone"); }
    createBufferSource() { return new Source("noise"); }
    createBiquadFilter() {
      return Object.assign(new Node(), { frequency: new Param(), Q: new Param() });
    }
    createBuffer(_, samples) {
      const data = new Float32Array(samples);
      return { getChannelData: () => data };
    }
    resume() {
      if (!this.pending) this.pending = Promise.withResolvers();
      return this.pending.promise;
    }
    settle(run) {
      const pending = this.pending;
      this.pending = null;
      if (run) {
        this.state = "running";
        this.onstatechange?.();
        pending.resolve();
      } else {
        pending.reject(new Error("gesture required"));
      }
    }
    changeState(state) { this.state = state; this.onstatechange?.(); }
  }
  const box = vm.createContext({ window: initial === "missing" ? {} : { AudioContext: Context } });
  const api = vm.runInContext(source.join("\n") + `
    ;({sound: Sound, proof() {
      const model = buildModel(SPIKE.jobs[0]);
      const st = Object.assign(F.start(model), {s:2});
      return F.sched(model, st, "proof");
    }})`, box);
  api.sound.onState(state => trace.states.push(state));
  return { ...api, ...trace };
}

function closeTo(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-8, `expected ${expected}, got ${actual}`);
}
function preview(m) { return [{ t: 0, dur: 0.2, m }]; }

test("sp-1 proof schedules the two melodies, second harmonic and envelope on one clock", () => {
  const h = audioHarness();
  h.sound.run("ok", h.proof());
  const [cue1, cue2, ...tones] = h.sources;
  assert.deepEqual([cue1, cue2].map(s => s.outputs[0].frequency.value), [2600, 3400]);
  assert.deepEqual([cue1, cue2].map(s => s.outputs[0].type), ["bandpass", "bandpass"]);
  closeTo(cue1.starts[0], 2.04);
  closeTo(cue2.starts[0], 2.13);
  assert.equal(tones.length, 28);
  assert.deepEqual(tones.slice(0, 2).map(s => s.type), ["triangle", "sine"]);
  closeTo(tones[0].frequency.value, 261.6255653005986);
  closeTo(tones[1].frequency.value, 523.2511306011972);
  closeTo(tones[14].frequency.value, 293.6647679174076);
  closeTo(tones[0].starts[0], 2.34);
  closeTo(tones[2].starts[0], 2.34 + 0.34);
  closeTo(tones[14].starts[0], 2.34 + 8 * 0.34 + 0.4);
  const fundamental = tones[12], octave = tones[13];
  const envelope = fundamental.outputs[0].gain.events;
  const start = fundamental.starts[0];
  const end = start + 2 * 0.34 * 0.92;
  assert.deepEqual(envelope.map(([verb, value]) => [verb, value]),
    [["set", 0], ["ramp", 0.26], ["set", 0.26], ["ramp", 0]]);
  closeTo(envelope[1][2], start + 0.012);
  closeTo(envelope[2][2], end - 0.07);
  closeTo(envelope[3][2], end);
  closeTo(fundamental.stops[0], end + 0.02);
  closeTo(octave.outputs[0].gain.value, 0.2);
  closeTo(fundamental.outputs[0].outputs[0].gain.value, 0.9);
});

test("all interface cues are noise at the specified times and durations", () => {
  for (const [cue, expected] of [
    ["tick", [[1500, 0.03, 0]]], ["no", [[420, 0.1, 0]]],
    ["fix", [[900, 0.06, 0]]], ["ok", [[2600, 0.04, 0], [3400, 0.05, 0.09]]]
  ]) {
    const h = audioHarness();
    h.sound.run(cue, []);
    assert.equal(h.sources.length, expected.length);
    h.sources.forEach((s, i) => {
      const [frequency, duration, offset] = expected[i];
      assert.equal(s.kind, "noise");
      assert.equal(s.outputs[0].frequency.value, frequency);
      closeTo(s.starts[0], 2.04 + offset);
      closeTo(s.stops[0] - s.starts[0], duration + 0.02);
    });
  }
});

test("replacing or stopping a scheduled group cancels every source and silences its gain", () => {
  const h = audioHarness();
  h.sound.run("ok", h.proof());
  const old = [...h.sources], ctx = h.contexts[0];
  ctx.currentTime = 2.1;
  h.sound.run(null, preview(69));
  for (const s of old) closeTo(s.stops.at(-1), 2.12);
  const last = h.sources.slice(old.length);
  assert.deepEqual(last.map(s => s.frequency.value), [440, 880]);
  ctx.currentTime = 2.2;
  h.sound.stop();
  for (const s of last) closeTo(s.stops.at(-1), 2.22);
  assert.deepEqual(last[0].outputs[0].gain.events.at(-1), ["set", 0, 2.2]);
});

test("stop while resume is pending creates no source when audio wakes", async () => {
  const h = audioHarness("suspended");
  h.sound.run("ok", h.proof());
  assert.equal(h.sources.length, 0);
  h.sound.stop();
  h.contexts[0].settle(true);
  await nextTurn();
  assert.equal(h.sources.length, 0);
});

test("only the latest gesture plays after unlock, and interrupted groups do not replay", async () => {
  const h = audioHarness("suspended");
  h.sound.run("ok", h.proof());
  h.sound.unlock();
  h.sound.run(null, preview(69));
  const ctx = h.contexts[0];
  ctx.settle(true);
  await nextTurn();
  assert.deepEqual(h.sources.map(s => s.frequency.value), [440, 880]);
  ctx.changeState("suspended");
  assert.equal(h.sound.state(), "off");
  for (const s of h.sources) closeTo(s.stops.at(-1), ctx.currentTime + 0.02);
  h.sound.unlock();
  ctx.settle(true);
  await nextTurn();
  assert.equal(h.sound.state(), "on");
  assert.equal(h.sources.length, 2);
});

test("blocked first gesture and unavailable devices leave the game usable", async () => {
  for (const status of ["missing", "unavailable"]) {
    const h = audioHarness(status);
    h.sound.run(null, preview(69));
    await h.sound.unlock();
    assert.equal(h.states.at(-1), "none");
    assert.equal(h.sources.length, 0);
  }
  const h = audioHarness("suspended");
  h.sound.run(null, preview(48));
  h.contexts[0].settle(false);
  await nextTurn();
  assert.equal(h.sources.length, 0);
  assert.equal(h.states.at(-1), "off");
  h.sound.run(null, preview(69));
  h.contexts[0].settle(true);
  await nextTurn();
  assert.deepEqual(h.sources.map(s => s.frequency.value), [440, 880]);
});
