(function() {
  if (window.elementExporterInitialized) {
    console.log('[Element Exporter] Content script already initialized.');
    return;
  }
  window.elementExporterInitialized = true;
  console.log('[Element Exporter] Content script loaded and initializing...');

  let active = false;
  let hoveredElement = null;
  let options = {};

  // Overlay container elements
  let highlightOverlay = null;
  let exportModal = null;

  // Track key styles to default compare against or extract
  const styleProps = [
    'position', 'top', 'right', 'bottom', 'left', 'display', 'flex-direction',
    'justify-content', 'align-items', 'flex-wrap', 'flex-grow', 'flex-shrink', 'flex-basis',
    'width', 'height', 'min-width', 'max-width', 'min-height', 'max-height',
    'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
    'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
    'background-color', 'background-image', 'background-size', 'background-position', 'background-repeat',
    'border-top-width', 'border-top-style', 'border-top-color',
    'border-right-width', 'border-right-style', 'border-right-color',
    'border-bottom-width', 'border-bottom-style', 'border-bottom-color',
    'border-left-width', 'border-left-style', 'border-left-color',
    'border-radius', 'box-shadow', 'opacity', 'visibility', 'z-index',
    'color', 'font-family', 'font-size', 'font-weight', 'line-height',
    'text-align', 'text-transform', 'text-decoration', 'letter-spacing', 'word-spacing',
    'cursor', 'overflow', 'transition', 'transform', 'box-sizing'
  ];

  // Receive message from Popup
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    console.log('[Element Exporter] Message received:', request);
    if (request.action === 'start-inspection') {
      options = request.options || {};
      startInspection();
    }
  });

  function startInspection() {
    console.log('[Element Exporter] Starting inspection mode...');
    if (active) return;
    active = true;
    createHighlightOverlay();
    
    document.addEventListener('mouseover', onMouseOver, true);
    document.addEventListener('mouseout', onMouseOut, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKeyDown, true);
  }

  function stopInspection() {
    active = false;
    removeHighlightOverlay();
    
    document.removeEventListener('mouseover', onMouseOver, true);
    document.removeEventListener('mouseout', onMouseOut, true);
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('keydown', onKeyDown, true);
  }

  function createHighlightOverlay() {
    if (highlightOverlay) return;
    
    highlightOverlay = document.createElement('div');
    highlightOverlay.id = 'ee-highlight-overlay';
    Object.assign(highlightOverlay.style, {
      position: 'absolute',
      pointerEvents: 'none',
      border: '2px solid #3b82f6',
      backgroundColor: 'rgba(59, 130, 246, 0.15)',
      zIndex: '100000000',
      transition: 'all 0.1s ease',
      boxSizing: 'border-box'
    });
    
    document.body.appendChild(highlightOverlay);
  }

  function removeHighlightOverlay() {
    if (highlightOverlay) {
      highlightOverlay.remove();
      highlightOverlay = null;
    }
  }

  function onMouseOver(e) {
    if (!active) return;
    
    // Ignore extension injected overlays
    if (e.target.id && e.target.id.startsWith('ee-')) return;
    
    hoveredElement = e.target;
    updateHighlight(hoveredElement);
  }

  function onMouseOut(e) {
    if (!active) return;
    if (hoveredElement === e.target) {
      hoveredElement = null;
      if (highlightOverlay) {
        highlightOverlay.style.display = 'none';
      }
    }
  }

  function updateHighlight(el) {
    if (!highlightOverlay || !el) return;
    
    const rect = el.getBoundingClientRect();
    const scrollY = window.scrollY || window.pageYOffset;
    const scrollX = window.scrollX || window.pageXOffset;
    
    Object.assign(highlightOverlay.style, {
      display: 'block',
      top: `${rect.top + scrollY}px`,
      left: `${rect.left + scrollX}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`
    });
  }

  function onClick(e) {
    if (!active) return;
    
    // Ignore overlay clicks
    if (e.target.id && e.target.id.startsWith('ee-')) return;
    
    e.preventDefault();
    e.stopPropagation();
    
    const target = hoveredElement || e.target;
    stopInspection();
    
    showExportModal(target);
  }

  function onKeyDown(e) {
    if (e.key === 'Escape') {
      stopInspection();
    }
  }

  // Deep clone DOM element and inline computed CSS
  function compileElement(el) {
    // Helper to recursively inline styles
    const cloneNodeWithStyles = (node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        return node.cloneNode(true);
      }
      
      if (node.nodeType !== Node.ELEMENT_NODE) {
        return null;
      }
      
      // Ignore extension modal/overlay if selected by accident
      if (node.id && node.id.startsWith('ee-')) {
        return null;
      }

      const clone = node.cloneNode(false);
      const computed = window.getComputedStyle(node);
      const defaultStyles = getDefaultStyles(node.tagName);
      
      let inlineStyles = '';
      
      styleProps.forEach(prop => {
        const val = computed.getPropertyValue(prop);
        const def = defaultStyles[prop];
        
        // Inline the styles if they differ from standard default styles
        if (val && val !== def) {
          inlineStyles += `${prop}: ${val}; `;
        }
      });
      
      if (inlineStyles) {
        clone.setAttribute('style', inlineStyles.trim());
      }
      
      // Handle preferences options
      if (options.clean) {
        clone.removeAttribute('class');
        clone.removeAttribute('id');
      }

      // Clone children recursively
      node.childNodes.forEach(child => {
        const childClone = cloneNodeWithStyles(child);
        if (childClone) {
          clone.appendChild(childClone);
        }
      });
      
      return clone;
    };

    const resultNode = cloneNodeWithStyles(el);
    if (!resultNode) return '';

    let outputHTML = '';
    if (options.outer) {
      outputHTML = resultNode.outerHTML;
    } else {
      outputHTML = resultNode.innerHTML;
    }

    if (options.comments) {
      // Retain comments if desired
      return outputHTML;
    } else {
      // Strip comments
      return outputHTML.replace(/<!--[\s\S]*?-->/g, '');
    }
  }

  // Get native user agent styling default to minimize bloated stylesheets
  const defaultStylesCache = {};
  function getDefaultStyles(tagName) {
    if (defaultStylesCache[tagName]) return defaultStylesCache[tagName];
    
    const dummy = document.createElement(tagName);
    document.body.appendChild(dummy);
    const styles = window.getComputedStyle(dummy);
    const defaults = {};
    styleProps.forEach(prop => {
      defaults[prop] = styles.getPropertyValue(prop);
    });
    dummy.remove();
    
    defaultStylesCache[tagName] = defaults;
    return defaults;
  }

  function showExportModal(targetElement) {
    if (exportModal) exportModal.remove();

    const compiledHTML = compileElement(targetElement);

    exportModal = document.createElement('div');
    exportModal.id = 'ee-export-modal';
    
    // Inject modal styles
    const styles = document.createElement('style');
    styles.id = 'ee-modal-styles';
    styles.textContent = `
      #ee-export-modal {
        position: fixed;
        top: 0;
        left: 0;
        width: 100vw;
        height: 100vh;
        background-color: rgba(15, 23, 42, 0.8);
        backdrop-filter: blur(8px);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 100000001;
        font-family: system-ui, -apple-system, sans-serif;
        color: #f8fafc;
      }
      .ee-modal-content {
        background: #1e293b;
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 16px;
        width: 600px;
        max-width: 90vw;
        max-height: 80vh;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        box-shadow: 0 20px 25px -5px rgb(0 0 0 / 0.3);
      }
      .ee-modal-header {
        padding: 16px 20px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .ee-modal-header h3 {
        margin: 0;
        font-size: 1.1rem;
        font-weight: 600;
        background: linear-gradient(to right, #60a5fa, #a78bfa);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
      }
      .ee-modal-close {
        background: none;
        border: none;
        color: #94a3b8;
        font-size: 1.3rem;
        cursor: pointer;
      }
      .ee-modal-close:hover {
        color: #f8fafc;
      }
      .ee-modal-body {
        padding: 20px;
        flex-grow: 1;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .ee-preview-label {
        font-size: 0.8rem;
        text-transform: uppercase;
        color: #94a3b8;
        font-weight: 600;
      }
      .ee-code-box {
        background: #0f172a;
        border: 1px solid rgba(255, 255, 255, 0.05);
        border-radius: 8px;
        padding: 12px;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 0.85rem;
        color: #e2e8f0;
        white-space: pre-wrap;
        word-break: break-all;
        max-height: 300px;
        overflow-y: auto;
      }
      .ee-modal-footer {
        padding: 16px 20px;
        border-top: 1px solid rgba(255, 255, 255, 0.08);
        display: flex;
        justify-content: flex-end;
        gap: 12px;
      }
      .ee-btn {
        padding: 8px 16px;
        border-radius: 6px;
        font-size: 0.85rem;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.2s;
      }
      .ee-btn-secondary {
        background: transparent;
        border: 1px solid rgba(255, 255, 255, 0.15);
        color: #f8fafc;
      }
      .ee-btn-secondary:hover {
        background: rgba(255, 255, 255, 0.05);
      }
      .ee-btn-primary {
        background: #3b82f6;
        border: none;
        color: white;
      }
      .ee-btn-primary:hover {
        background: #60a5fa;
      }
    `;
    
    exportModal.appendChild(styles);

    // Modal Markup
    exportModal.innerHTML += `
      <div class="ee-modal-content">
        <div class="ee-modal-header">
          <h3>Element Compiled Successfully</h3>
          <button class="ee-modal-close" id="ee-close-modal">&times;</button>
        </div>
        <div class="ee-modal-body">
          <div class="ee-preview-label">Export Preview (HTML + Inline CSS)</div>
          <div class="ee-code-box" id="ee-code-content"></div>
        </div>
        <div class="ee-modal-footer">
          <button class="ee-btn ee-btn-secondary" id="ee-copy-btn">Copy to Clipboard</button>
          <button class="ee-btn ee-btn-primary" id="ee-download-btn">Download HTML</button>
        </div>
      </div>
    `;

    document.body.appendChild(exportModal);

    // Display formatted/escaped output
    const codeContentEl = document.getElementById('ee-code-content');
    codeContentEl.textContent = compiledHTML;

    // Events
    document.getElementById('ee-close-modal').onclick = () => {
      exportModal.remove();
    };

    document.getElementById('ee-copy-btn').onclick = async () => {
      try {
        await navigator.clipboard.writeText(compiledHTML);
        const btn = document.getElementById('ee-copy-btn');
        btn.textContent = 'Copied!';
        btn.style.backgroundColor = '#10b981';
        btn.style.color = 'white';
        setTimeout(() => {
          btn.textContent = 'Copy to Clipboard';
          btn.style.backgroundColor = 'transparent';
          btn.style.color = '#f8fafc';
        }, 2000);
      } catch (err) {
        alert('Failed to copy to clipboard.');
      }
    };

    document.getElementById('ee-download-btn').onclick = () => {
      const blob = new Blob([compiledHTML], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `exported-element-${Date.now()}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    };
  }

})();
