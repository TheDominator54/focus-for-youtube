const controls = {};
// Older versions store these preferences as true when visible.
// Invert only at the popup boundary so saved settings keep their meaning.
const visibilityKeys = new Set(["search", "voice", "profile", "ask", "sidebar", ...Object.keys(focusLinks)]);
function toggleValue(key, value) {
  return visibilityKeys.has(key) ? !value : value;
}
const notes = {
  autoHide: "Move the pointer to the top to reveal",
  sidebar: "Subscribed channels only",
  watched: "At least 95% watched",
  partial: "Below 95%. Enable both to hide all videos with progress.",
  landing: "When opening youtube.com"
};
for (const [title, group] of Object.entries(focusGroups)) {
  const section = document.createElement("details");
  section.open = title === "Navigation & search";
  const summary = document.createElement("summary");
  summary.textContent = title;
  section.append(summary);
  for (const [key, [name, value, options]] of Object.entries(group)) {
    const label = document.createElement("label");
    const text = document.createElement("span");
    text.textContent = name;
    if (notes[key]) {
      const note = document.createElement("small");
      note.textContent = notes[key];
      text.append(note);
    }
    const input = document.createElement(options ? "select" : "input");
    controls[key] = input;
    input.id = key;
    if (options) {
      for (const [id, title] of Object.entries(options)) input.add(new Option(title, id));
    } else if (typeof value === "number") {
      input.type = "range";
      input.min = 3;
      input.max = 10;
      const count = document.createElement("b");
      input.oninput = () => { count.textContent = input.value; };
      text.append(" · ", count);
    } else {
      input.type = "checkbox";
      input.role = "switch";
    }
    input.onchange = () => chrome.storage.local.set({
      [key]: input.type === "checkbox" ? toggleValue(key, input.checked) : options ? input.value : input.valueAsNumber
    });
    label.append(text, input);
    section.append(label);
  }
  document.querySelector("main").append(section);
}
observeFocusSettings(state => {
  for (const [key, input] of Object.entries(controls)) {
    if (input.type === "checkbox") input.checked = toggleValue(key, state[key]);
    else input.value = state[key];
    input.oninput?.();
    input.disabled = (state.hideAll && (key in focusLinks || key === "sidebar")) ||
      (key === "voice" && !state.search);
  }
});

const reset = document.querySelector("#reset");
reset.addEventListener("click", async () => {
  reset.disabled = true;
  try {
    await chrome.storage.local.set(focusDefaults);
    reset.textContent = "Defaults restored";
  } catch {
    reset.textContent = "Reset failed. Try again";
  } finally {
    setTimeout(() => {
      reset.textContent = "Reset to defaults";
      reset.disabled = false;
    }, 1500);
  }
});

// The worker can finish reconnecting tabs even if the popup closes immediately.
chrome.runtime.sendMessage({type: "connectFocusTabs"});
