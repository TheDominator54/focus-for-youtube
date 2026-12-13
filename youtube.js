(() => {
  let videoId = null;
  let generation = 0;
  let settings;
  let segments = [];
  let requestedId;
  let theaterAttempt;

  function publishSegments() {
    const active = segments.filter(({category}) => settings[category] !== "off")
      .map(segment => ({...segment, markOnly: settings[segment.category] === "mark"}));
    document.dispatchEvent(new CustomEvent("focus-youtube-segments", {
      detail: {id: videoId, segments: active}
    }));
  }

  function loadSegments() {
    if (!settings || !videoId || requestedId === videoId ||
        Object.keys(focusCategories).every(key => settings[key] === "off")) return;
    requestedId = videoId;
    const request = ++generation;
    chrome.runtime.sendMessage({videoId}).then(result => {
      if (request !== generation || videoId !== activeId()) return;
      segments = result ?? [];
      publishSegments();
    }).catch(() => {});
  }

  let idlePlayer;
  let idleVideo;
  let idleTimer;
  let idleListeners;

  function configureIdleControls(player, video) {
    const delay = Number(settings?.controlsDelay) * 1000;
    const immediate = settings?.hideOnPlay;
    const target = videoId && video && (immediate || delay > 0) ? player : null;
    if (idlePlayer === target && (!target || idleVideo === video)) return;
    idleListeners?.abort();
    clearTimeout(idleTimer);
    idlePlayer?.removeAttribute("data-focus-idle");
    idlePlayer = target;
    idleVideo = target ? video : null;
    if (!target) return;

    idleListeners = new AbortController();
    const options = {capture: true, signal: idleListeners.signal};
    let starting = true;
    function reset(event) {
      if (event?.target === video && ["pause", "ended", "emptied"].includes(event.type)) starting = true;
      if (event?.type === "playing" && (event.target !== video || !starting)) return;
      clearTimeout(idleTimer);
      player.removeAttribute("data-focus-idle");
      if (video.paused || video.ended || event?.buttons || event?.type === "pointerdown") return;
      if (event?.type === "playing" || (!event && video.readyState >= 3)) {
        starting = false;
        if (immediate) {
          player.setAttribute("data-focus-idle", "start");
          return;
        }
      }
      if (!(delay > 0)) return;
      idleTimer = setTimeout(() => {
        if (!video.paused && !video.ended && player.isConnected) {
          player.setAttribute("data-focus-idle", "");
        }
      }, delay);
    }
    for (const type of ["pointermove", "pointerdown", "pointerup", "pointercancel", "pointerleave",
      "keydown", "focusin", "playing", "pause", "ended", "emptied"]) {
      player.addEventListener(type, reset, options);
    }
    reset();
  }

  function updatePlayer() {
    const watch = document.querySelector("ytd-watch-flexy:not([hidden])");
    const player = watch?.querySelector("#movie_player");
    const video = player?.querySelector("video");
    configureIdleControls(player, video);
    document.documentElement?.toggleAttribute("data-focus-playing", !!videoId && !!video && !video.paused && !video.ended);
    if (!videoId || !settings?.theater || !watch || theaterAttempt === videoId ||
        document.fullscreenElement || watch.hasAttribute("fullscreen")) return;
    const button = watch.querySelector("#movie_player .ytp-size-button");
    if (!button || !video?.readyState) return;
    theaterAttempt = videoId;
    if (!watch.hasAttribute("theater")) button.click();
  }

  // Stop the hover signals that start YouTube's inline player. Leave link
  // activation, keyboard navigation and context menus to the native anchors.
  const videoCard = ":is(ytd-browse, ytd-search) :is(ytd-rich-item-renderer, ytd-video-renderer, ytd-grid-video-renderer, yt-lockup-view-model)";
  function suppressCardHover(event) {
    if (event.target instanceof Element && event.target.closest(videoCard)) {
      event.stopImmediatePropagation();
    }
  }
  for (const type of ["pointerover", "pointerenter", "pointermove", "mouseover", "mouseenter", "mousemove"]) {
    window.addEventListener(type, suppressCardHover, {capture: true, passive: true});
  }

  const cardSelector = "ytd-rich-item-renderer, ytd-grid-video-renderer, ytd-video-renderer, yt-lockup-view-model";
  const progressHost = [
    "ytd-thumbnail-overlay-resume-playback-renderer",
    "yt-thumbnail-overlay-progress-bar-view-model",
    "yt-thumbnail-overlay-progress-bar-renderer",
    "yt-thumbnail-overlay-progress-bar",
    "[class*='thumbnail-overlay-progress-bar' i]",
    "[class*='ThumbnailOverlayProgressBar'][class$='Host']",
    ".ytThumbnailOverlayProgressBarHost",
    ".ytThumbnailOverlayProgressBarViewModelHost"
  ].join(", ");
  const progressFill = [
    "ytd-thumbnail-overlay-resume-playback-renderer #progress",
    "[class*='WatchedProgressBar']",
    ".yt-thumbnail-overlay-progress-bar-view-model__progress",
    ".yt-thumbnail-overlay-progress-bar-view-model__watched-progress-bar"
  ].join(", ");

  function watchedPercent(card) {
    const host = card.querySelector(progressHost);
    const fill = card.querySelector(progressFill) ||
      host?.querySelector("[style*='scaleX'], [style*='scale3d'], [style*='width'], [style*='inline-size']") ||
      host?.firstElementChild;
    const meter = host?.matches("[aria-valuenow]") ? host : host?.querySelector("[aria-valuenow]");
    if (meter) {
      const max = Number(meter.getAttribute("aria-valuemax") || 100);
      if (max > 0) return 100 * Number(meter.getAttribute("aria-valuenow")) / max;
    }
    if (!fill) return host ? null : 0;
    // A scaled fill may have a fixed 100% width even for partial progress.
    const scale = fill.style.transform.match(/scale(?:X|3d)?\(\s*([\d.]+)/);
    if (scale) return Number(scale[1]) * 100;
    const width = fill.style.width || fill.style.inlineSize;
    if (width.endsWith("%")) return parseFloat(width);
    if (width.endsWith("px") && host?.style.width.endsWith("px")) {
      const total = parseFloat(host.style.width);
      if (total > 0) return 100 * parseFloat(width) / total;
    }
    // Measure CSS-sized fills against their track, including after a card
    // is reused. A previously filtered card has no layout until unhidden.
    const track = fill.parentElement;
    if (track) {
      card.removeAttribute("data-focus-watched-card");
      card.removeAttribute("data-focus-partial-card");
      card.removeAttribute("data-focus-unknown-progress");
      const total = track.getBoundingClientRect().width;
      if (total) return 100 * fill.getBoundingClientRect().width / total;
    }
    return null;
  }

  function filterCard(card) {
    const percent = watchedPercent(card);
    card.toggleAttribute("data-focus-unknown-progress", percent === null);
    card.toggleAttribute("data-focus-watched-card", percent >= 95);
    card.toggleAttribute("data-focus-partial-card", percent > 0 && percent < 95);
    const text = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
    let restricted = false;
    while (text.nextNode()) {
      if (/^members[\s-]+only$/i.test(text.currentNode.data.trim()) &&
          !text.currentNode.parentElement.closest("a, h3, #video-title, [role=heading], [hidden]")) {
        restricted = true;
        break;
      }
    }
    card.toggleAttribute("data-focus-members-only", restricted);
  }

  const cardObserver = new MutationObserver(records => {
    const cards = new Set();
    for (const record of records) {
      const target = record.target.nodeType === Node.TEXT_NODE ? record.target.parentElement : record.target;
      if (record.type === "attributes" && !target.matches(progressFill) &&
          !target.closest(progressHost)) continue;
      const card = target?.closest?.(cardSelector);
      if (card) cards.add(card.closest("ytd-rich-item-renderer") || card);
      for (const node of record.addedNodes) {
        if (!(node instanceof Element)) continue;
        if (node.matches(cardSelector)) cards.add(node);
        for (const child of node.querySelectorAll(cardSelector)) cards.add(child);
      }
    }
    for (const card of cards) {
      if (card.closest("ytd-browse, ytd-search")) filterCard(card.closest("ytd-rich-item-renderer") || card);
    }
  });

  cardObserver.observe(document, {subtree: true, childList: true, characterData: true,
    attributes: true, attributeFilter: ["style", "class", "aria-valuenow", "aria-valuemax"]});
  document.querySelectorAll(videoCard).forEach(card => {
    if (!card.parentElement.closest(cardSelector)) filterCard(card);
  });

  function activeId() {
    return location.pathname === "/watch" ? new URLSearchParams(location.search).get("v") : null;
  }

  function disableUpNext() {
    const toggle = document.querySelector('ytd-watch-flexy:not([hidden]) #movie_player .ytp-autonav-toggle-button[aria-checked="true"]');
    toggle?.click();
  }

  function navigate() {
    const path = location.pathname;
    document.documentElement?.toggleAttribute("data-focus-watch", path === "/watch");
    document.documentElement?.toggleAttribute("data-focus-library", ["/feed/playlists", "/feed/you", "/playlist"].includes(path));
    if (path.startsWith("/shorts/")) {
      location.replace("/");
      return;
    }
    // Bare channel URLs should land on the channel's video grid.
    if (/^\/(?:@[^/]+|(?:channel|c|user)\/[^/]+)\/?$/.test(path)) {
      location.replace(path.replace(/\/$/, "") + "/videos" + location.search + location.hash);
      return;
    }
    const id = activeId();
    if (id !== videoId) {
      configureIdleControls(null, null);
      videoId = id;
      theaterAttempt = requestedId = null;
      generation++;
      segments = [];
      if (settings) publishSegments();
      loadSegments();
    }
    updatePlayer();
    if (id) disableUpNext();
  }

  observeFocusSettings(next => {
    if (!next.theater) theaterAttempt = null;
    const changed = !settings || Object.keys(focusCategories).some(key => next[key] !== settings[key]);
    if (settings?.controlsDelay !== next.controlsDelay || settings?.hideOnPlay !== next.hideOnPlay) configureIdleControls(null, null);
    settings = next;
    updatePlayer();
    if (changed) {
      publishSegments();
      loadSegments();
    }
  });
  for (const event of ["pause", "ended", "play", "loadeddata"]) {
    document.addEventListener(event, updatePlayer, true);
  }
  document.addEventListener("yt-navigate-finish", navigate);
  window.addEventListener("pageshow", navigate);
  window.addEventListener("popstate", navigate);
  for (const event of ["playing", "loadedmetadata"]) {
    document.addEventListener(event, ({target}) => {
      if (!(target instanceof HTMLVideoElement)) return;
      navigate();
    }, true);
  }
  navigate();
})();
