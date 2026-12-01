// The modeled collection uses the same room and circle-of-fifths order as the lesson data.
const Art = (() => {
  const roomNames = ["같은 노래", "키 맞춤", "악기 손님", "악보로 옮기기", "표의 번역", "곡 안에서", "가까운 조", "후렴의 키 올림"];
  const keyIds = ["d_flat", "a_flat", "e_flat", "b_flat", "f", "c", "g", "d", "a", "e", "b"];
  const keyNames = ["D♭장조", "A♭장조", "E♭장조", "B♭장조", "F장조", "C장조", "G장조", "D장조", "A장조", "E장조", "B장조"];
  const entries = [
    ...roomNames.map((name, i) => ({ id: "guest_" + String(i).padStart(2, "0"), label: i + "단 " + name + (name.endsWith("손님") ? "" : " 손님"), group: "손님" })),
    ...roomNames.map((name, i) => ({ id: "door_" + String(i).padStart(2, "0"), label: i + "단 " + name + " 입구", group: "출입문" })),
    ...[["stage_diorama", "노래방 무대"], ["stage_mic", "유선 마이크"], ["stage_monitor", "음높이 모니터"], ["stage_speaker", "무대 스피커"]]
      .map(([id, label]) => ({ id, label, group: "무대" })),
    ...[["inst_kalimba", "17키 칼림바"], ["inst_handbells", "8음 핸드벨"], ["prop_remote", "키 조절 리모컨"], ["prop_scorestand", "조옮김 악보대"]]
      .map(([id, label]) => ({ id, label, group: "수업 도구" })),
    ...keyIds.map((id, i) => ({ id: "card_" + id, label: keyNames[i] + " 키 카드", group: "키 카드" })),
    { id: "reward_stamp", label: "방 마감 도장", group: "키 카드" }
  ].map(Object.freeze);
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const esc = (value) => String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character]));
  function image(id, className = "", alt = "", priority = false) {
    const reverse = /^card_[a-z_]+_back$/.test(id) ? byId.get(id.slice(0, -5)) : null;
    const entry = byId.get(id) || reverse;
    if (!entry) return "";
    const fallback = alt || entry.label + (reverse ? " 뒷면" : "");
    return '<span class="km-art ' + esc(className) + '" data-art="' + id + '">' +
      '<img class="km-render" src="assets/images/' + id + '.webp" width="1024" height="1024" alt="' + esc(alt) +
      '" decoding="async" loading="' + (priority ? "eager" : "lazy") + '"' + (priority ? ' fetchpriority="high"' : "") + ' draggable="false">' +
      '<span class="km-art-fallback" hidden>' + esc(fallback) + '</span></span>';
  }
  // Keep meaningful labels available if an image is unavailable or the page was copied alone.
  document.addEventListener("error", (event) => {
    const image = event.target;
    if (!(image instanceof HTMLImageElement) || !image.parentElement?.matches(".km-art[data-art]")) return;
    image.hidden = true;
    image.parentElement.classList.add("km-art-unavailable");
    const fallback = image.parentElement.querySelector(".km-art-fallback");
    if (fallback) fallback.hidden = false;
  }, true);
  return Object.freeze({
    entries: Object.freeze(entries), image,
    key: (k) => "card_" + (keyIds[k + 5] || "c"),
    label: (id) => byId.get(id)?.label || "노래방 모델",
    has: (id) => byId.has(id)
  });
})();
