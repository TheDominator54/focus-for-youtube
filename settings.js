const focusLinks = {
  home: ["Home", "/"],
  subscriptions: ["Subscriptions", "/feed/subscriptions"],
  history: ["History", "/feed/history"],
  later: ["Watch Later", "/playlist?list=WL"],
  playlists: ["Playlists", "/feed/playlists"]
};
const focusCategories = {
  sponsor: "Sponsors", selfpromo: "Self-promotion", intro: "Intros", outro: "Outros",
  interaction: "Interaction reminders", preview: "Previews", hook: "Hooks"
};
const focusGroups = {
  "Navigation & search": {
    landing: ["Default landing page", "home", Object.fromEntries(
      ["home", "subscriptions", "history", "later"].map(key => [key, focusLinks[key][0]]))],
    autoHide: ["Auto-hide header", false],
    hidePlaying: ["Hide header during playback", true],
    hideAll: ["Hide all navigation", false],
    search: ["Hide search bar", true],
    voice: ["Hide voice search", true],
    profile: ["Hide profile button", true],
    ask: ["Hide Ask YouTube", false],
    ...Object.fromEntries(Object.entries(focusLinks).map(([key, [label]]) => [key, [`Hide ${label}`, true]])),
    sidebar: ["Hide sidebar menu", true]
  },
  "Feed & layout": {
    columns: ["Videos per row", 6],
    watched: ["Hide watched videos", true],
    partial: ["Hide partially watched videos", false],
    live: ["Hide live streams", true],
    upcoming: ["Hide upcoming videos", true],
    members: ["Hide members-only videos", true],
    duration: ["Hide video duration", false],
    stats: ["Hide view counts and upload dates", false]
  },
  Player: {
    hideOnPlay: ["Hide cursor and controls when playback starts", false],
    controlsDelay: ["Hide cursor and controls after", "native", {
      native: "YouTube default", "0.25": "0.25 seconds", "0.5": "0.5 seconds",
      "1.0": "1 second", "1.5": "1.5 seconds", "2.0": "2 seconds"
    }],
    theater: ["Auto-enter theater mode", true],
    endscreen: ["Hide end-screen recommendations", false],
    comments: ["Hide comments", false],
    related: ["Hide related videos", false]
  },
  SponsorBlock: Object.fromEntries(Object.entries(focusCategories).map(([key, name]) =>
    [key, [name, "skip", {skip: "Auto-skip", mark: "Mark only", off: "Off"}]]))
};
const focusDefaults = Object.fromEntries(Object.values(focusGroups).flatMap(group =>
  Object.entries(group).map(([key, [, value]]) => [key, value])));

const focusRefreshers = [];
if (location.protocol === "https:") {
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (message.type !== "refreshFocusSettings") return;
    respond(true);
    for (const refresh of focusRefreshers) refresh();
  });
}

function observeFocusSettings(render) {
  const refresh = () => chrome.storage.local.get(focusDefaults).then(render);
  focusRefreshers.push(refresh);
  chrome.storage.local.onChanged.addListener(refresh);
  window.addEventListener("pageshow", event => { if (event.persisted) refresh(); });
  refresh();
}
