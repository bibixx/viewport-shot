const PROTOCOL_VERSION = "1.3";
const SETTLE_MS = 300;
const LOAD_TIMEOUT_MS = 15000;
// Safari on iOS 26 reports a frozen "iPhone OS 18_6" in its user agent.
const IPHONE_USER_AGENT =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";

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
    if (mobile) {
      await send("Emulation.setUserAgentOverride", {
        userAgent: IPHONE_USER_AGENT,
        platform: "iPhone",
      });
      await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
      // Sites pick their mobile version from the user agent when the page loads,
      // so the page has to be reloaded with the overrides in place.
      await send("Page.enable");
      const loaded = waitForEvent(tab.id, "Page.loadEventFired", LOAD_TIMEOUT_MS);
      await send("Page.reload");
      await loaded;
    }
    // Let the page re-layout for the new viewport before capturing.
    await send("Runtime.evaluate", {
      expression: `new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, ${SETTLE_MS}))))`,
      awaitPromise: true,
    });
    const { data } = await send("Page.captureScreenshot", { format: "png" });
    return `data:image/png;base64,${data}`;
  } finally {
    // Detaching drops every override; the reload brings back the desktop version of the page.
    await chrome.debugger.detach(target).catch(() => {});
    if (mobile) await chrome.tabs.reload(tab.id).catch(() => {});
  }
}

// Resolves on the event or after the timeout, so a page that never finishes
// loading still gets captured.
function waitForEvent(tabId, method, timeout) {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      chrome.debugger.onEvent.removeListener(listener);
      resolve();
    };
    const listener = (source, eventMethod) => {
      if (source.tabId === tabId && eventMethod === method) done();
    };
    const timer = setTimeout(done, timeout);
    chrome.debugger.onEvent.addListener(listener);
  });
}

function fileName(tab) {
  let host = "page";
  try {
    host = new URL(tab.url).hostname || host;
  } catch {}
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  return `screenshot-${host}-${stamp}.png`;
}
