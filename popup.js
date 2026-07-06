document.addEventListener('DOMContentLoaded', () => {
  const inspectBtn = document.getElementById('inspect-btn');
  const statusBar = document.getElementById('status-bar');
  const statusText = document.getElementById('status-text');

  // Options
  const optOuter = document.getElementById('opt-outer');
  const optClean = document.getElementById('opt-clean');
  const optComments = document.getElementById('opt-comments');

  // Load saved configurations
  chrome.storage.local.get(['optOuter', 'optClean', 'optComments'], (res) => {
    if (res.optOuter !== undefined) optOuter.checked = res.optOuter;
    if (res.optClean !== undefined) optClean.checked = res.optClean;
    if (res.optComments !== undefined) optComments.checked = res.optComments;
  });

  // Save configurations on change
  const saveOptions = () => {
    chrome.storage.local.set({
      optOuter: optOuter.checked,
      optClean: optClean.checked,
      optComments: optComments.checked
    });
  };

  optOuter.addEventListener('change', saveOptions);
  optClean.addEventListener('change', saveOptions);
  optComments.addEventListener('change', saveOptions);

  inspectBtn.addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab) return;

    // Check if the page is a restricted Chrome page
    if (!tab.url || tab.url.startsWith('chrome://') || tab.url.startsWith('chrome-extension://') || tab.url.startsWith('devtools://') || tab.url.startsWith('view-source:')) {
      statusBar.classList.remove('hidden');
      statusText.textContent = 'Cannot run on this page';
      return;
    }

    statusBar.classList.remove('hidden');
    statusText.textContent = 'Activating...';

    const sendInspectMessage = async () => {
      await chrome.tabs.sendMessage(tab.id, {
        action: 'start-inspection',
        options: {
          outer: optOuter.checked,
          clean: optClean.checked,
          comments: optComments.checked
        }
      });
    };

    try {
      // First try sending the message
      await sendInspectMessage();
      window.close();
    } catch (err) {
      // If content script isn't loaded (e.g. page was open before extension install), inject it dynamically
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ['content.js']
        });
        // Try sending the message again after dynamic injection
        await sendInspectMessage();
        window.close();
      } catch (injectErr) {
        statusText.textContent = 'Reload page and try again';
        console.error('Failed to inject/communicate:', injectErr);
      }
    }
  });
});
