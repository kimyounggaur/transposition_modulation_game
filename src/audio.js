// ═══ 6. AUDIO ═══ 모든 소리는 오디오 클록에 한 번에 예약하고 묶음으로 취소한다. 타이머로 음을 잇지 않는다.
// 음높이가 있는 소리는 무대의 음뿐이다. 효과음은 잡음이다.
const Sound = (() => {
  let ac = null, out = null, noise = null, live = [], token = 0, tell = () => {};
  const state = () => (!ac ? "none" : ac.state === "running" ? "on" : "off");
  function make() {
    if (ac) return ac;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    let context;
    try {
      context = new AC();
      out = context.createGain();
      out.gain.value = 0.9;
      out.connect(context.destination);
      noise = context.createBuffer(1, Math.floor(context.sampleRate * 0.25), context.sampleRate);
    } catch {
      if (context && context.state !== "closed") {
        try { context.close().catch(() => {}); } catch {}
      }
      return null;
    }
    ac = context;
    const d = noise.getChannelData(0);
    let x = 22222;
    for (let i = 0; i < d.length; i++) { x = (x * 16807) % 2147483647; d[i] = (x / 2147483647) * 2 - 1; }
    ac.onstatechange = () => {
      if (ac !== context) return;
      if (ac.state !== "running") stop();
      if (ac.state === "closed") ac = null;
      tell(state());
    };
    return ac;
  }
  async function wake(then) {
    const c = make();
    if (!c) { tell("none"); return; }
    if (c.state !== "running") {
      try { await c.resume(); } catch { tell(state()); return; }
    }
    if (ac !== c) return;
    tell(state());
    if (then && c.state === "running") then();
  }
  function cancelLive() {
    if (!ac) return;
    const now = ac.currentTime;
    live.forEach((v) => { try { v.g.gain.cancelScheduledValues(now); v.g.gain.setValueAtTime(0, now); v.src.stop(now + 0.02); } catch (e) {} });
    live = [];
  }
  function stop() {
    ++token;                          // resume()를 기다리는 동안의 예약도 무효화한다
    cancelLive();
  }
  function tone(at, dur, m) {
    const g = ac.createGain(), o1 = ac.createOscillator(), o2 = ac.createOscillator(), g2 = ac.createGain(), end = at + dur;
    o1.type = "triangle"; o1.frequency.value = hz(m);
    o2.type = "sine"; o2.frequency.value = hz(m + 12); g2.gain.value = 0.2;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(0.26, at + 0.012);
    g.gain.setValueAtTime(0.26, Math.max(at + 0.012, end - 0.07));
    g.gain.linearRampToValueAtTime(0, end);
    o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(out);
    o1.start(at); o2.start(at); o1.stop(end + 0.02); o2.stop(end + 0.02);
    live.push({ g, src: o1 }, { g, src: o2 });
  }
  function burst(at, dur, freq, gain) {
    const src = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noise;
    bp.type = "bandpass"; bp.frequency.value = freq; bp.Q.value = 1.2;
    g.gain.setValueAtTime(gain, at);
    g.gain.linearRampToValueAtTime(0, at + dur);
    src.connect(bp); bp.connect(g); g.connect(out);
    src.start(at); src.stop(at + dur + 0.02);
    live.push({ g, src });
  }
  // 신호(ok, no, fix, tick)와 음의 차례를 한 묶음으로 예약한다. 앞의 묶음은 취소한다
  function run(cue, list) {
    const my = ++token;
    cancelLive();
    wake(() => {
      if (my !== token) return;
      const t0 = ac.currentTime + 0.04;
      let lead = 0;
      if (cue === "ok") { burst(t0, 0.04, 2600, 0.5); burst(t0 + 0.09, 0.05, 3400, 0.5); lead = 0.3; }
      if (cue === "no") { burst(t0, 0.1, 420, 0.6); lead = 0.2; }
      if (cue === "fix") { burst(t0, 0.06, 900, 0.5); lead = 0.2; }
      if (cue === "tick") burst(t0, 0.03, 1500, 0.25);
      list.forEach((x) => tone(t0 + lead + x.t, x.dur, x.m));
    });
  }
  return { run, stop, state, unlock: () => wake(null), onState: (fn) => { tell = fn; } };
})();
