(() => {
  const nav = document.createElement("nav");
  nav.id = "focus-navigation";
  nav.setAttribute("aria-label", "YouTube");
  const menu = document.createElement("button");
  menu.textContent = "☰";
  menu.setAttribute("aria-label", "Sidebar menu");
  menu.setAttribute("popovertarget", "focus-sidebar");
  const sidebar = document.createElement("div");
  sidebar.id = "focus-sidebar";
  sidebar.popover = "auto";

  sidebar.setAttribute("aria-label", "Subscribed channels");

  function guideChannels() {
    const channels = new Map();
    for (const section of document.querySelectorAll("ytd-guide-section-renderer")) {
      if (!section.querySelector('a[href="/feed/channels"], a[href="/feed/subscriptions"], ytd-guide-collapsible-entry-renderer, ytd-guide-collapsible-section-entry-renderer')) continue;
      for (const entry of section.querySelectorAll("ytd-guide-entry-renderer a[href]")) {
        const {origin, pathname} = new URL(entry.href);
        if (origin !== location.origin || !/^\/(?:@[^/]+|channel\/[^/]+)\/?$/.test(pathname)) continue;
        const name = entry.querySelector("#title, .title")?.textContent.trim() || entry.title;
        if (name) channels.set(pathname, name);
      }
    }
    return channels;
  }

  // On watch pages YouTube may not populate the hidden guide.
  async function subscriptionFeed(signal) {
    const response = await fetch("/feed/channels", {signal});
    if (!response.ok) throw new Error("Subscription feed unavailable");
    const html = await response.text();
    const data = html.match(/var ytInitialData\s*=\s*(\{.*?\});\s*<\/script>/s);
    if (!data) throw new Error("Missing subscription data");
    const tabs = JSON.parse(data[1]).contents?.twoColumnBrowseResultsRenderer?.tabs;
    const content = tabs?.find(tab => tab.tabRenderer?.selected)?.tabRenderer.content;
    const channels = new Map();
    function collect(item) {
      if (!item || typeof item !== "object") return;
      const channel = item.channelRenderer;
      if (channel) {
        const name = channel.title?.simpleText || channel.title?.runs?.[0]?.text;
        if (name && channel.channelId) channels.set("/channel/" + channel.channelId, name);
        return;
      }
      Object.values(item).forEach(collect);
    }
    collect(content);
    return channels;
  }

  let request;
  sidebar.addEventListener("toggle", async event => {
    request?.abort();
    if (event.newState !== "open") return;
    const {signal} = request = new AbortController();
    sidebar.textContent = "Loading subscriptions…";
    let channels = guideChannels();
    if (!channels.size) {
      try {
        channels = await subscriptionFeed(signal);
      } catch {
        if (signal.aborted) return;
        channels = guideChannels();
        if (!channels.size) {
          sidebar.textContent = "Couldn’t load subscriptions.";
          return;
        }
      }
    }
    sidebar.textContent = channels.size ? "" : "No subscribed channels found.";
    for (const [path, name] of channels) {
      const anchor = document.createElement("a");
      anchor.href = path;
      anchor.textContent = name;
      anchor.title = name;
      sidebar.append(anchor);
    }
  });

  // Reconnecting an existing tab must not redirect its current page.
  let initial = document.readyState === "loading" && !document.getElementById("focus-navigation");
  document.getElementById("focus-navigation")?.remove();
  let mountObserver;
  function updatePage(state) {
    const root = document.documentElement;
    if (!root) {
      document.addEventListener("DOMContentLoaded", () => updatePage(state), {once: true});
      return;
    }
    if (initial) {
      initial = false;
      if (location.pathname === "/" && !location.search && !location.hash &&
          state.landing !== "home" && Object.hasOwn(focusLinks, state.landing)) {
        location.replace(focusLinks[state.landing][1]);
        return;
      }
      if (location.pathname === "/" && location.search === "?focus-home") {
        history.replaceState(history.state, "", "/");
      }
    }
    for (const key of ["autoHide", "hidePlaying", "voice", "profile", "ask", "watched",
      "partial", "live", "upcoming", "members", "duration", "stats", "endscreen", "comments", "related"]) {
      root.toggleAttribute("data-focus-" + key.toLowerCase(), state[key]);
    }
    root.style.setProperty("--focus-columns", state.columns);
    mountObserver?.disconnect();
    document.documentElement.toggleAttribute("data-focus-search", state.search);
    const anchors = [];
    for (const [key, [name, path]] of Object.entries(focusLinks)) {
      if (state.hideAll || !state[key]) continue;
      const anchor = document.createElement("a");
      anchor.href = key === "home" && state.landing !== "home" ? "/?focus-home" : path;
      anchor.textContent = name;
      anchors.push(anchor);
    }
    const showSidebar = state.sidebar && !state.hideAll;
    document.documentElement.toggleAttribute("data-focus-header", state.search || showSidebar || anchors.length > 0);
    nav.replaceChildren(...anchors);
    if (showSidebar) nav.prepend(menu, sidebar);
    function mount() {
      const start = document.querySelector("ytd-masthead #start");
      if (start) start.prepend(nav);
      return !!start;
    }
    if (!mount()) {
      mountObserver = new MutationObserver(() => {
        if (mount()) mountObserver.disconnect();
      });
      mountObserver.observe(document, {childList: true, subtree: true});
    }
  }

  // Listen before youtube.js suppresses pointer events over video cards.
  function trackHeader(event) {
    const root = document.documentElement;
    if (event.clientY <= 32) root.toggleAttribute("data-focus-reveal", true);
    else if (event.clientY > 64) root.removeAttribute("data-focus-reveal");
  }
  window.addEventListener("pointermove", trackHeader, {capture: true, passive: true});
  document.addEventListener("pointerleave", () => document.documentElement.removeAttribute("data-focus-reveal"));
  observeFocusSettings(updatePage);
})();
