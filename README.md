# Viewport Shot

A small Chrome extension that saves a PNG of the current tab, either as it is shown or rendered at a set viewport size.

- **Capture visible area** saves what is on screen at the window's current size.
- **Presets** (iPhone 17 Pro, Full HD, MacBook Full Screen) capture at that size straight away.
- **Custom** captures at any width × height, at 1×, 2× or 3× pixel density.
- **Mobile** makes the capture look like a phone: the page's mobile viewport settings apply, the browser reports itself as iPhone Safari, and touch input is emulated (so `hover: none` and `pointer: coarse` match). The tab is reloaded before the capture, and again afterwards to restore the desktop version, so unsaved input on the page is lost.

Set sizes are rendered through Chrome's debugger API (the same mechanism as DevTools' device mode), so they can be larger than your screen. Chrome shows a "started debugging this browser" bar for a moment during those captures.

Open the popup with the toolbar icon or <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd>. Screenshots go to your Downloads folder.

## Install

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select this folder.

## Limitations

- Chrome's own pages (`chrome://`, the Web Store) can't be captured.
- Set-size capture doesn't work while DevTools is open on the tab.
