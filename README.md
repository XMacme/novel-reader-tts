# Novel Reader 📖

A premium, dark-mode web application that scrapes novel chapters from NovelBin and provides a seamless reading experience with built-in Text-to-Speech (TTS).

## Features
- **Cloudflare Bypass**: Uses Puppeteer with the Stealth plugin to fetch chapters without getting blocked.
- **Batch Loading**: Automatically fetches 10 chapters in parallel for continuous reading.
- **4000+ Chapters**: Fetches the complete chapter archive (not just the first page).
- **Image Proxy**: Bypasses CORS issues to reliably load novel cover images.
- **Native TTS Integration**: Uses the browser's Web Speech API (Microsoft Edge recommended for ultra-realistic Neural voices).
- **Sentence Highlighting**: Visually tracks reading progress sentence by sentence during TTS playback.
- **Auto-Advance**: Seamlessly transitions to the next chapter when TTS finishes reading.
- **Cross-Platform**: Works on Windows, Linux, and **Android (Termux)**.

---

## Installation — Desktop (Windows / Linux)

1. Clone the repository:
   ```bash
   git clone https://github.com/YOUR_USERNAME/novel-reader-tts.git
   cd novel-reader-tts
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the server:
   ```bash
   node server.js
   ```
4. Open **Microsoft Edge** and go to `http://localhost:3000`.

---

## Installation — Android (Termux)

1. Install **Termux** from [F-Droid](https://f-droid.org/en/packages/com.termux/) (the Play Store version is outdated).

2. Open Termux and clone the repository:
   ```bash
   pkg install git -y
   git clone https://github.com/YOUR_USERNAME/novel-reader-tts.git
   cd novel-reader-tts
   ```

3. Run the setup script (installs Node.js + Chromium + dependencies):
   ```bash
   bash setup-termux.sh
   ```

4. Start the server:
   ```bash
   node server.js
   ```

5. Open your phone's browser (Chrome, Edge, etc.) and go to:
   ```
   http://localhost:3000
   ```

### Termux Tips
- **First launch** takes a few extra seconds as Chromium initializes.
- **Memory**: Chromium uses ~200MB RAM. Close other apps if your phone has limited RAM.
- To run the server in the **background** so you can close Termux:
  ```bash
  nohup node server.js &
  ```
- To **stop** a background server:
  ```bash
  pkill -f "node server.js"
  ```

---

## Usage
1. Search for any novel (e.g., "Supreme Magus").
2. Select the novel and choose your starting chapter number.
3. Click **Load 10 Chapters**.
4. Click the 🔊 speaker icon (top-right) to open the TTS panel.
5. Hit Play and enjoy hands-free reading!
6. Use **Next 10 Chapters** to continue reading.

## Tech Stack
- **Backend**: Node.js, Express
- **Scraping**: Puppeteer / Puppeteer-core, puppeteer-extra-plugin-stealth, Cheerio
- **Frontend**: HTML5, CSS3 (Glassmorphism design), Vanilla JavaScript
