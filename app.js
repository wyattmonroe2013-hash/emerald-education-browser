const PROXY_WISP = "wss://proxy.education.monroecorp.org/wisp/";
const SEARCH_URL = "https://www.google.com/search?q=";

const $ = (id) => document.getElementById(id);
const state = {
  controller: null,
  ready: false,
  tabs: [],
  activeTabId: 1,
  nextTabId: 2,
  toastTimer: null,
  keepalive: null
};

function setStatus(message, mode = "online") {
  $("statusLabel").textContent = message;
  $("statusDot").style.background = mode === "error" ? "#e06b64" : mode === "loading" ? "#e6b85c" : "#70d7a9";
  $("statusDot").style.boxShadow = mode === "error" ? "0 0 0 4px #e06b641c" : mode === "loading" ? "0 0 0 4px #e6b85c1c" : "0 0 0 4px #70d7a91c";
}

function notify(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
}

function normalizeInput(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw)) return raw;
  if (/^[\w-]+(\.[\w-]+)+([:/?#].*)?$/i.test(raw) && !/\s/.test(raw)) return "https://" + raw;
  return SEARCH_URL + encodeURIComponent(raw);
}

function withTimeout(promise, milliseconds, message) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(message)), milliseconds);
    })
  ]).finally(() => clearTimeout(timer));
}

function loadScript(src) {
  return withTimeout(new Promise((resolve, reject) => {
    const existing = [...document.scripts].find(script => script.src === new URL(src, location.href).href);
    if (existing?.dataset.loaded === "true") return resolve();
    if (existing) {
      existing.addEventListener("load", resolve, { once: true });
      existing.addEventListener("error", () => reject(new Error(`Failed to load ${src}`)), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.onload = () => { script.dataset.loaded = "true"; resolve(); };
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(script);
  }), 15000, `Timed out loading ${src}. Check that the deployed file exists and is accessible.`);
}

async function waitForServiceWorkerControl(registration) {
  if (navigator.serviceWorker.controller) return navigator.serviceWorker.controller;
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("The browser service worker did not take control. Reload the page and try again.")), 12000);
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      clearTimeout(timeout);
      resolve();
    }, { once: true });
  });
  return navigator.serviceWorker.controller || registration.active;
}

async function initializeBrowser() {
  if (!("serviceWorker" in navigator)) throw new Error("This browser does not support service workers. Use a current version of Chrome, Edge, Firefox, or Safari.");

  setStatus("Checking browser service…", "loading");

  const healthResponse = await withTimeout(
    fetch("/health", { cache: "no-store" }),
    10000,
    "The Cloudflare Worker health check timed out."
  );
  if (!healthResponse.ok) {
    throw new Error(`The Cloudflare Worker health check returned HTTP ${healthResponse.status}. Confirm the Worker deployment and custom domain.`);
  }
  const health = await healthResponse.json();
  if (health?.ok !== true || health?.service !== "WMC Research Browser") {
    throw new Error("The browser frontend is not connected to the expected WMC Research Browser Worker.");
  }

  setStatus("Loading browser engine…", "loading");

  const registration = await navigator.serviceWorker.register("/sw.js", {
    scope: "/",
    updateViaCache: "none"
  });
  await withTimeout(navigator.serviceWorker.ready, 15000, "The service worker did not become ready. Confirm that /sw.js and the /controller/ assets are deployed at the site root, then clear this site’s cached data and reload.");
  const serviceworker = await waitForServiceWorkerControl(registration);
  if (!serviceworker) throw new Error("The Scramjet service worker did not become active.");

  await loadScript("/scram/scramjet.js");
  await loadScript("/controller/controller.api.js");
  await loadScript("/utils/scramjet-utils.js");

  const LibcurlClient = (await import("/libcurl/index.mjs")).default;
  const transport = new LibcurlClient({ wisp: PROXY_WISP });
  const api = window.$scramjetController;
  if (!api?.Controller) throw new Error("Scramjet Controller did not load.");

  state.controller = new api.Controller({
    serviceworker,
    transport,
    config: {
      scramjetPath: "/scram/scramjet.js",
      wasmPath: "/scram/scramjet.wasm",
      injectPath: "/controller/controller.inject.js"
    }
  });

  await withTimeout(state.controller.wait(), 20000, "Scramjet did not finish initializing. Check the deployed Scramjet assets and the browser console for the first network or JavaScript error.");
  state.ready = true;
  setStatus("Browser engine ready");
  state.keepalive = setInterval(() => {
    navigator.serviceWorker.controller?.postMessage("keepalive");
  }, 15000);

  state.tabs.forEach(tab => createScramFrame(tab));
  renderActiveTab();
}

function createScramFrame(tab) {
  if (tab.frame || !state.controller) return;
  const frame = state.controller.createFrame();
  frame.element.classList.add("scram-frame");
  frame.element.title = "WMC Research Browser tab";
  $("webviewHost").appendChild(frame.element);
  tab.frame = frame;
}

function activeTab() {
  return state.tabs.find(tab => tab.id === state.activeTabId);
}

function createTab() {
  const id = state.nextTabId++;
  const tab = { id, title: "New Tab", currentUrl: "", history: [], historyIndex: -1, frame: null };
  state.tabs.push(tab);
  const button = document.createElement("button");
  button.className = "tab";
  button.type = "button";
  button.dataset.tab = String(id);
  button.innerHTML = '<span class="tab-favicon">W</span><span class="tab-title">New Tab</span><span class="tab-close" title="Close tab" role="button" aria-label="Close tab">×</span>';
  $("tabStrip").insertBefore(button, $("newTab"));
  button.addEventListener("click", (event) => {
    if (event.target.classList.contains("tab-close")) {
      event.stopPropagation();
      closeTab(id);
      return;
    }
    switchTab(id);
  });
  if (state.ready) createScramFrame(tab);
  switchTab(id);
}

function closeTab(id) {
  if (state.tabs.length === 1) {
    const only = state.tabs[0];
    only.currentUrl = "";
    only.history = [];
    only.historyIndex = -1;
    if (only.frame) only.frame.element.style.display = "none";
    switchTab(only.id);
    return;
  }
  const index = state.tabs.findIndex(tab => tab.id === id);
  const tab = state.tabs[index];
  if (tab?.frame?.element) tab.frame.element.remove();
  state.tabs = state.tabs.filter(item => item.id !== id);
  document.querySelector(`.tab[data-tab="${id}"]`)?.remove();
  if (state.activeTabId === id) {
    const next = state.tabs[Math.max(0, index - 1)] || state.tabs[0];
    switchTab(next.id);
  }
}

function switchTab(id) {
  state.activeTabId = id;
  document.querySelectorAll(".tab").forEach(el => el.classList.toggle("active", Number(el.dataset.tab) === id));
  renderActiveTab();
}

function renderActiveTab() {
  const tab = activeTab();
  if (!tab) return;
  document.querySelectorAll(".scram-frame").forEach(frame => frame.style.display = "none");
  if (tab.frame) tab.frame.element.style.display = tab.currentUrl ? "block" : "none";
  $("addressInput").value = tab.currentUrl;
  $("startPage").classList.toggle("hidden", Boolean(tab.currentUrl));
  $("webviewWrap").classList.toggle("hidden", !tab.currentUrl);
  $("backButton").disabled = tab.historyIndex <= 0;
  $("forwardButton").disabled = tab.historyIndex < 0 || tab.historyIndex >= tab.history.length - 1;
  const title = document.querySelector(`.tab[data-tab="${tab.id}"] .tab-title`);
  if (title) title.textContent = tab.title;
}

function navigate(value, addHistory = true) {
  const tab = activeTab();
  const target = normalizeInput(value);
  if (!tab || !target) return;
  if (!state.ready) {
    notify("The browser engine is still connecting. Please wait a moment.");
    return;
  }
  createScramFrame(tab);
  tab.currentUrl = target;
  try { tab.title = new URL(target).hostname.replace(/^www\./, "") || "Web page"; }
  catch { tab.title = "Web page"; }

  if (addHistory) {
    tab.history = tab.history.slice(0, tab.historyIndex + 1);
    tab.history.push(target);
    tab.historyIndex = tab.history.length - 1;
  }

  $("loadingBar").style.width = "35%";
  $("frameNotice").style.display = "none";
  $("startPage").classList.add("hidden");
  $("webviewWrap").classList.remove("hidden");
  $("addressInput").value = target;
  renderActiveTab();

  try {
    tab.frame.go(target);
    setTimeout(() => { $("loadingBar").style.width = "100%"; setTimeout(() => $("loadingBar").style.width = "0", 350); }, 700);
  } catch (error) {
    $("frameNoticeText").textContent = error.message || "The page could not be opened.";
    $("frameNotice").style.display = "flex";
    $("loadingBar").style.width = "0";
    notify("Navigation failed.");
  }
}

function goHome() {
  const tab = activeTab();
  if (!tab) return;
  tab.currentUrl = "";
  tab.title = "New Tab";
  tab.history = [];
  tab.historyIndex = -1;
  if (tab.frame) tab.frame.element.style.display = "none";
  $("frameNotice").style.display = "none";
  renderActiveTab();
}

$("addressForm").addEventListener("submit", event => {
  event.preventDefault();
  navigate($("addressInput").value);
});
$("heroSearch").addEventListener("submit", event => {
  event.preventDefault();
  navigate($("heroInput").value);
});
document.querySelectorAll(".quick-link").forEach(button => {
  button.addEventListener("click", () => navigate(button.dataset.url));
});
$("backButton").addEventListener("click", () => {
  const tab = activeTab();
  if (tab && tab.historyIndex > 0) {
    tab.historyIndex--;
    tab.currentUrl = tab.history[tab.historyIndex];
    tab.frame.go(tab.currentUrl);
    renderActiveTab();
  }
});
$("forwardButton").addEventListener("click", () => {
  const tab = activeTab();
  if (tab && tab.historyIndex < tab.history.length - 1) {
    tab.historyIndex++;
    tab.currentUrl = tab.history[tab.historyIndex];
    tab.frame.go(tab.currentUrl);
    renderActiveTab();
  }
});
$("reloadButton").addEventListener("click", () => {
  const tab = activeTab();
  if (tab?.currentUrl && tab.frame) tab.frame.go(tab.currentUrl);
  else notify("You're already on the home page.");
});
$("homeButton").addEventListener("click", goHome);
$("newTab").addEventListener("click", createTab);
$("bookmarkButton").addEventListener("click", () => {
  const tab = activeTab();
  if (!tab?.currentUrl) return notify("Enter a page address before bookmarking.");
  try {
    const saved = JSON.parse(localStorage.getItem("emeraldBookmarks") || "[]");
    if (!saved.includes(tab.currentUrl)) saved.push(tab.currentUrl);
    localStorage.setItem("emeraldBookmarks", JSON.stringify(saved));
    notify("Bookmark saved on this device.");
  } catch { notify("Bookmarks are unavailable in this browser."); }
});
$("menuButton").addEventListener("click", () => {
  try {
    const saved = JSON.parse(localStorage.getItem("emeraldBookmarks") || "[]");
    if (!saved.length) return notify("No bookmarks saved yet.");
    const choice = prompt("Saved bookmarks:\n\n" + saved.map((url, i) => `${i + 1}. ${url}`).join("\n") + "\n\nEnter a bookmark number to open it:");
    const index = Number(choice) - 1;
    if (Number.isInteger(index) && saved[index]) navigate(saved[index]);
  } catch { notify("Bookmarks are unavailable."); }
});
$("aboutButton").addEventListener("click", () => $("aboutDialog").showModal());
$("closeAbout").addEventListener("click", () => $("aboutDialog").close());
$("aboutOk").addEventListener("click", () => $("aboutDialog").close());
$("retryButton").addEventListener("click", () => location.reload());

const firstTabButton = document.querySelector('.tab[data-tab="1"]');
firstTabButton.addEventListener("click", event => {
  if (event.target.classList.contains("tab-close")) {
    closeTab(1);
    return;
  }
  switchTab(1);
});
state.tabs.push({ id: 1, title: "New Tab", currentUrl: "", history: [], historyIndex: -1, frame: null });

initializeBrowser().catch(error => {
  console.error("WMC Research Browser initialization failed:", error);
  state.ready = false;
  setStatus("Browser connection unavailable", "error");
  $("frameNoticeText").textContent = error.message || "The Scramjet engine could not start. Check the deployment assets and Wisp service.";
  $("frameNotice").style.display = "flex";
  $("webviewWrap").classList.remove("hidden");
  $("startPage").classList.add("hidden");
});
