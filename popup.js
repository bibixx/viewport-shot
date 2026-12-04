const PRESETS = [
  { name: "iPhone 17 Pro", width: 402, height: 874, scale: 3, mobile: true },
  { name: "Full HD", width: 1920, height: 1080, scale: 1, mobile: false },
  { name: "MacBook Full Screen", width: 1757, height: 1064, scale: 2, mobile: false },
];
const DEFAULT_SIZE = PRESETS[2];

const $ = (id) => document.getElementById(id);
const form = $("sized");

function fill({ width, height, scale, mobile }) {
  $("width").value = width;
  $("height").value = height;
  $("mobile").checked = mobile;
  form.querySelector(`input[name=scale][value="${scale}"]`).checked = true;
}

function readForm() {
  return {
    width: Number($("width").value),
    height: Number($("height").value),
    scale: Number(form.querySelector("input[name=scale]:checked").value),
    mobile: $("mobile").checked,
  };
}

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

// The popup closes once the debugger infobar appears, so the capture runs in the
// service worker and the popup closes itself straight away.
async function send(message) {
  chrome.runtime.sendMessage({ ...message, tab: await activeTab() });
  window.close();
}

for (const preset of PRESETS) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "item";
  const name = document.createElement("span");
  name.textContent = preset.name;
  const meta = document.createElement("span");
  meta.className = "meta";
  meta.textContent = `${preset.width}×${preset.height} · ${preset.scale}×`;
  button.append(name, meta);
  button.addEventListener("click", () => captureSized(preset));
  $("presets").append(button);
}

chrome.storage.local.get("size").then(({ size }) => fill(size ?? DEFAULT_SIZE));

$("current").addEventListener("click", () => send({ type: "capture-current" }));

async function captureSized({ width, height, scale, mobile }) {
  const size = { width, height, scale, mobile };
  await chrome.storage.local.set({ size });
  send({ type: "capture-sized", size });
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  captureSized(readForm());
});

chrome.commands.getAll().then((commands) => {
  const shortcut = commands.find((c) => c.name === "_execute_action")?.shortcut;
  if (shortcut) {
    $("shortcut").textContent = shortcut;
    $("shortcut").hidden = false;
  }
});
