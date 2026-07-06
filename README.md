# Element Exporter

**Element Exporter** is a lightweight, professional Chrome Extension (Manifest V3) designed to help developers, designers, and creators extract clean, styled HTML components from any webpage with a single click.

## Features

- **Visual Element Selector**: Interactive inspector to hover and select any DOM node on the active page.
- **Computed Inline CSS**: Automatically retrieves all resolved CSS rules from parent stylesheets and injects them as inline styles.
- **Customizable Export Settings**:
  - **Outer HTML**: Choose whether to export the container wrapper or only its inner contents.
  - **Clean Classes & IDs**: Option to clean up cluttering class lists and IDs after CSS is inlined.
  - **Include Comments**: Keep or strip out HTML comments.
- **Privacy-focused**: Runs entirely locally in your browser.

## Installation for Development

1. Clone or download this repository.
2. Open Google Chrome and navigate to `chrome://extensions/`.
3. Enable **Developer mode** (toggle in the top-right corner).
4. Click **Load unpacked** and select the folder containing these files.

## Tech Stack
- **Manifest V3** API
- **JavaScript (Vanilla)**
- **CSS**
