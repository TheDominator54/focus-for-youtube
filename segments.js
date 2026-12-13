const categories = ["sponsor", "selfpromo", "hook", "intro", "interaction", "outro", "preview"];

async function segmentsFor(id) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(id));
  const prefix = Array.from(new Uint8Array(digest).slice(0, 3), byte => byte.toString(16).padStart(2, "0")).join("").slice(0, 5);
  const url = new URL("https://sponsor.ajay.app/api/skipSegments/" + prefix);
  url.searchParams.set("categories", JSON.stringify(categories));
  url.searchParams.set("actionTypes", '["skip"]');
  const response = await fetch(url, {credentials: "omit", signal: AbortSignal.timeout(8000)});
  if (!response.ok) return [];
  const matches = (await response.json()).find(entry => entry.videoID === id);
  return (matches?.segments ?? [])
    .filter(entry => categories.includes(entry.category) && entry.actionType === "skip")
    .map(({segment, category}) => ({range: segment, category}))
    .filter(({range}) => Array.isArray(range) && range.length === 2 && range.every(Number.isFinite)
      && range[0] >= 0 && range[1] > range[0])
    .sort((a, b) => a.range[0] - b.range[0]);
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.origin !== "https://www.youtube.com" || !/^[\w-]{11}$/.test(message?.videoId ?? "")) return;
  segmentsFor(message.videoId).then(respond, () => respond([]));
  return true;
});

// Chrome invalidates content scripts after an extension update, but leaves
// their DOM in open tabs. Only install scripts where no listener responds.
const connecting = new Set();
async function connectTab(tabId) {
  if (connecting.has(tabId)) return;
  connecting.add(tabId);
  const target = {tabId};
  try {
    const connected = await chrome.tabs.sendMessage(tabId, {type: "refreshFocusSettings"}, {frameId: 0})
      .catch(() => false);
    if (connected) return;

    const [probe] = await chrome.scripting.executeScript({
      target, func: () => ({
        loaded: typeof observeFocusSettings === "function",
        existing: !!document.getElementById("focus-navigation")
      })
    });
    if (!probe || probe.result.loaded) return;
    const documentTarget = {tabId, documentIds: [probe.documentId]};
    for (const script of chrome.runtime.getManifest().content_scripts) {
      // The main-world playback listeners survive an extension reload.
      if (script.world === "MAIN" && probe.result.existing) continue;
      if (script.css) await chrome.scripting.insertCSS({target: documentTarget, files: script.css});
      await chrome.scripting.executeScript({
        target: documentTarget, files: script.js, world: script.world || "ISOLATED"
      });
    }
  } finally {
    connecting.delete(tabId);
  }
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message.type !== "connectFocusTabs" || sender.url !== chrome.runtime.getURL("settings.html")) return;
  chrome.tabs.query({url: "https://www.youtube.com/*", discarded: false})
    .then(tabs => Promise.allSettled(tabs.map(tab => connectTab(tab.id))))
    .then(() => respond(true));
  return true;
});
