// Background Service Worker for Element Exporter extension
chrome.runtime.onInstalled.addListener(() => {
  console.log('Element Exporter extension installed.');
});

// Coordinate background communication if needed in the future
// (e.g. storage syncing, cross-tab tasks)
