const PROTOCOL_VERSION = "1.3";
const SETTLE_MS = 300;

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "capture-current") run(msg.tab, () => captureCurrent(msg.tab));
  if (msg.type === "capture-sized") run(msg.tab, () => captureSized(msg.tab, msg.size));
});

async function run(tab, capture) {
  chrome.action.setBadgeText({ tabId: tab.id, text: "" });
  try {
    const dataUrl = await capture();
    await chrome.downloads.download({ url: dataUrl, filename: fileName(tab) });
  } catch (err) {
    console.error("Screenshot failed:", err);
    chrome.action.setBadgeText({ tabId: tab.id, text: "!" });
    chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: "#d00" });
  }
}

function captureCurrent(tab) {
  return chrome.tabs.captureVisibleTab(tab.windowId, { format: "png" });
}

async function captureSized(tab, { width, height, scale, mobile }) {
  const target = { tabId: tab.id };
  const send = (method, params) => chrome.debugger.sendCommand(target, method, params);

  await chrome.debugger.attach(target, PROTOCOL_VERSION);
  try {
    await send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: scale,
      mobile,
    });
    // Let the page re-layout for the new viewport before capturing.
    await send("Runtime.evaluate", {
      expression: `new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, ${SETTLE_MS}))))`,
      awaitPromise: true,
    });
    const { data } = await send("Page.captureScreenshot", { format: "png" });
    return `data:image/png;base64,${data}`;
  } finally {
    await send("Emulation.clearDeviceMetricsOverride").catch(() => {});
    await chrome.debugger.detach(target).catch(() => {});
  }
}

function fileName(tab) {
  let host = "page";
  try {
    host = new URL(tab.url).hostname || host;
  } catch {}
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  return `screenshot-${host}-${stamp}.png`;
}
