# Novel Reader 📖

A premium, dark-mode web application that scrapes novel chapters from NovelBin and provides a seamless reading experience with built-in Text-to-Speech (TTS).

## Features
- **Cloudflare Bypass**: Uses Puppeteer with the Stealth plugin to fetch chapters without getting blocked.
- **Batch Loading**: Automatically fetches 10 chapters in parallel for continuous reading.
- **Image Proxy**: Bypasses CORS issues to reliably load novel cover images.
- **Native TTS Integration**: Uses the browser's Web Speech API (highly recommended to use Microsoft Edge for ultra-realistic Neural voices).
- **Sentence Highlighting**: Visually tracks reading progress sentence by sentence during TTS playback.
- **Auto-Advance**: Seamlessly transitions to the next chapter when TTS finishes reading.

## Installation

1. Clone the repository.
2. Navigate to the project directory.
3. Install the dependencies:
   ```bash
   npm install
   ```

## Usage

1. Start the server:
   ```bash
   npm start
   ```
2. Open your web browser (Microsoft Edge recommended) and go to:
   ```
   http://localhost:3000
   ```
3. Search for a novel, select your starting chapter, and click **Load 10 Chapters**.
4. Use the TTS panel in the top right to start hands-free reading.

## Tech Stack
- **Backend**: Node.js, Express
- **Scraping**: Puppeteer, puppeteer-extra-plugin-stealth, Cheerio
- **Frontend**: HTML5, CSS3 (Glassmorphism design), Vanilla JavaScript
