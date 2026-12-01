// Model files load only after the learner opens the collection.
const ModelPreview = (() => {
  let dialog, model, picker, status, download, heading, returnFocus, returnIdentity;
  let modulePromise;
  let version = 0;
  let timeout;
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)") || { matches: false };

  function loadViewer() {
    if (customElements.get("model-viewer")) return Promise.resolve();
    if (modulePromise) return modulePromise;
    modulePromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.type = "module";
      script.src = new URL("assets/vendor/model-viewer.min.js", document.baseURI).href;
      script.onload = () => customElements.get("model-viewer") ? resolve() : reject(new Error("viewer unavailable"));
      script.onerror = () => reject(new Error("viewer unavailable"));
      document.head.appendChild(script);
    }).catch((error) => { modulePromise = null; throw error; });
    return modulePromise;
  }
  function supported() {
    try {
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("webgl2") || canvas.getContext("webgl");
      context?.getExtension("WEBGL_lose_context")?.loseContext();
      return !!context;
    } catch { return false; }
  }
  function install() {
    if (dialog) return;
    const style = document.createElement("style");
    style.textContent = `
.km-art { display:block; position:relative; min-width:0; }
.km-render { display:block; width:100%; height:100%; object-fit:contain; }
.km-art-fallback { display:grid; place-items:center; padding:12px; min-height:64px; color:#f5ead0; background:#273b40; border:1px solid #b7a16d; border-radius:10px; font-size:14px; }
.km-art-fallback[hidden],.km-render[hidden] { display:none; }
.km-model-dialog { width:min(860px,calc(100vw - 24px)); max-width:860px; height:min(780px,calc(100dvh - 24px)); max-height:calc(100dvh - 24px); padding:0; margin:auto; color:#fff2db; background:#172e32; border:1px solid #bfa56f; border-radius:22px; box-shadow:0 28px 100px #0009; overflow:hidden; }
.km-model-dialog::backdrop { background:#071519d9; backdrop-filter:blur(5px); }
.km-model-inner { height:100%; display:flex; flex-direction:column; }
.km-model-head { display:flex; align-items:center; justify-content:space-between; gap:14px; padding:16px 20px 10px; }
.km-model-head h2 { font-size:clamp(19px,4vw,26px); margin:0; letter-spacing:-.045em; }
.km-model-close { flex:none; min-width:48px; min-height:44px; padding:8px 14px; background:#273f43; border:1px solid #748880; border-radius:11px; font:inherit; color:inherit; cursor:pointer; }
.km-model-picker { display:flex; align-items:center; gap:12px; padding:0 20px 12px; font-size:14px; }
.km-model-picker label { flex:none; }
.km-model-picker select { min-width:0; width:100%; min-height:44px; padding:8px; color:#fff3dc; font:inherit; background:#213b40; border:1px solid #718c85; border-radius:10px; }
.km-model-viewport { flex:1; position:relative; min-height:100px; background:radial-gradient(ellipse at 50% 46%,#3a5d61,#1c373e 65%,#132b32); }
.km-model-viewport model-viewer[hidden] { display:none; }
.km-model-viewport model-viewer { display:block; width:100%; height:100%; min-height:120px; --poster-color:transparent; touch-action:none; }
.km-model-viewport > .km-art { position:absolute; inset:5%; pointer-events:none; }
.km-model-viewport > .km-art[hidden] { display:none; }
.km-model-foot { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:6px 16px; padding:12px 20px 17px; }
.km-model-status { margin:0; font-size:14px; line-height:1.5; color:#dce6d7; }
.km-model-download { color:#f6d48e; font-size:14px; text-underline-offset:4px; min-height:32px; display:inline-flex; align-items:center; }
.km-model-dialog :is(button,select,a):focus-visible { outline:3px solid #a2e2c0; outline-offset:3px; }
@media(max-width:420px) { .km-model-head { padding:12px; }.km-model-picker{padding:0 12px 10px;}.km-model-foot{padding:10px 12px 12px;}.km-model-dialog{border-radius:16px;} }
`;
    document.head.appendChild(style);
    dialog = document.createElement("dialog");
    dialog.className = "km-model-dialog";
    dialog.setAttribute("aria-labelledby", "km-model-heading");
    dialog.innerHTML = '<div class="km-model-inner"><header class="km-model-head"><h2 id="km-model-heading">입체로 보기</h2>' +
      '<button type="button" class="km-model-close">닫기</button></header><div class="km-model-picker"><label for="km-model-select">모델 선택</label><select id="km-model-select"></select></div>' +
      '<div class="km-model-viewport"></div><footer class="km-model-foot"><p class="km-model-status" role="status" aria-live="polite"></p>' +
      '<a class="km-model-download" download>GLB 파일 받기</a></footer></div>';
    document.body.appendChild(dialog);
    picker = dialog.querySelector("select");
    heading = dialog.querySelector("h2");
    status = dialog.querySelector(".km-model-status");
    download = dialog.querySelector("a");
    let group;
    for (const entry of Art.entries) {
      if (!group || group.label !== entry.group) { group = document.createElement("optgroup"); group.label = entry.group; picker.appendChild(group); }
      const option = document.createElement("option"); option.value = entry.id; option.textContent = entry.label; group.appendChild(option);
    }
    picker.addEventListener("change", () => show(picker.value));
    dialog.querySelector("button").addEventListener("click", close);
    dialog.addEventListener("click", (event) => { if (event.target === dialog) close(); });
    dialog.addEventListener("close", () => {
      version++;
      clearTimeout(timeout);
      if (model) { model.removeAttribute("auto-rotate"); model.pause?.(); }
      const activeScreen = document.getElementById("app")?.hidden ? document.getElementById("screen-view") : document.getElementById("app");
      const replacement = returnIdentity && Array.from(activeScreen?.querySelectorAll("[data-action]") || []).find((node) =>
        node.dataset.action === returnIdentity.action && node.dataset.model === returnIdentity.model);
      const focusTarget = returnFocus?.isConnected ? returnFocus : replacement || activeScreen?.querySelector("h1,h2,button,[tabindex]");
      if (focusTarget) {
        if (/^H[12]$/.test(focusTarget.tagName)) focusTarget.tabIndex = -1;
        focusTarget.focus({ preventScroll: true });
      }
    });
    // Native dialog contains focus. The game also checks isOpen() before its shortcuts.
    document.addEventListener("keydown", (event) => {
      if (!dialog.open) return;
      if (event.key === "Escape") { event.stopImmediatePropagation(); event.preventDefault(); close(); }
    }, true);
    reducedMotion.addEventListener?.("change", () => {
      if (model) model.toggleAttribute("auto-rotate", !reducedMotion.matches && dialog.open);
    });
  }
  async function show(id) {
    if (!Art.has(id)) return;
    const revision = ++version;
    clearTimeout(timeout);
    picker.value = id;
    heading.textContent = Art.label(id);
    download.href = "assets/models/" + id + ".glb";
    download.download = id + ".glb";
    const viewport = dialog.querySelector(".km-model-viewport");
    if (model) model.removeAttribute("auto-rotate");
    model = null;
    viewport.innerHTML = Art.image(id, "", Art.label(id), true);
    const poster = viewport.querySelector(".km-art");
    status.textContent = "입체 모델을 불러오고 있어요.";
    if (!supported()) {
      status.textContent = "이 기기에서는 렌더링 그림으로 볼 수 있어요. GLB 파일을 받아 3D 뷰어에서 열 수 있어요.";
      return;
    }
    try {
      await loadViewer();
      if (revision !== version || !dialog.open) return;
      model = document.createElement("model-viewer");
      model.setAttribute("alt", Art.label(id) + ". 드래그로 돌리고 두 손가락이나 휠로 확대할 수 있어요.");
      model.setAttribute("camera-controls", "");
      model.setAttribute("camera-orbit", "12deg 78deg auto");
      model.setAttribute("camera-target", "auto auto auto");
      model.setAttribute("environment-image", "neutral");
      model.setAttribute("shadow-intensity", "1");
      model.setAttribute("exposure", "1");
      model.setAttribute("interaction-prompt", "none");
      model.setAttribute("loading", "eager");
      model.setAttribute("touch-action", "none");
      model.toggleAttribute("auto-rotate", !reducedMotion.matches);
      model.addEventListener("load", () => {
        if (revision !== version) return;
        clearTimeout(timeout);
        poster.hidden = true;
        status.textContent = "드래그로 돌리고, 두 손가락이나 휠로 확대해요.";
      });
      model.addEventListener("error", () => {
        if (revision !== version) return;
        clearTimeout(timeout);
        model.hidden = true;
        poster.hidden = false;
        status.textContent = "입체 모델을 불러오지 못했어요. 아래에서 GLB 파일을 받을 수 있어요.";
      });
      model.src = download.href;
      viewport.prepend(model);
      timeout = setTimeout(() => {
        if (revision === version && !poster.hidden) status.textContent = "입체 모델을 불러오는 중이에요. 기다리거나 GLB 파일을 받아 볼 수 있어요.";
      }, 12000);
    } catch {
      if (revision === version) status.textContent = "입체 뷰어를 불러오지 못했어요. GLB 파일을 받아 3D 뷰어에서 열 수 있어요.";
    }
  }
  function open(id = "stage_diorama", opener = document.activeElement) {
    install();
    if (!dialog.open) {
      returnFocus = opener;
      returnIdentity = opener?.dataset?.action ? { action: opener.dataset.action, model: opener.dataset.model } : null;
      dialog.showModal();
    }
    show(Art.has(id) ? id : "stage_diorama");
  }
  function close() { if (dialog?.open) dialog.close(); }
  return Object.freeze({ open, close, isOpen: () => !!dialog?.open });
})();
