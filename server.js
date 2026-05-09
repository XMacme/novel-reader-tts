const express = require('express');
const cors = require('cors');
const path = require('path');
const cheerio = require('cheerio');
const fs = require('fs');

// ─── Environment Detection ─────────────────────────────────────────────
const IS_TERMUX = process.env.PREFIX?.includes('com.termux') ||
                  fs.existsSync('/data/data/com.termux');

// ─── Puppeteer Setup (works on both Windows/Desktop and Termux) ────────
let puppeteer;
if (IS_TERMUX) {
  // On Termux, use puppeteer-core to avoid downloading x86 Chromium
  try {
    puppeteer = require('puppeteer-extra');
  } catch {
    puppeteer = require('puppeteer-core');
  }
} else {
  puppeteer = require('puppeteer-extra');
}

// Load stealth plugin if available
try {
  const StealthPlugin = require('puppeteer-extra-plugin-stealth');
  if (puppeteer.use) puppeteer.use(StealthPlugin());
} catch {
  console.log('⚠️  Stealth plugin not available, continuing without it');
}

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ─── Find Chromium executable on the system ────────────────────────────
function findChromiumPath() {
  const possiblePaths = IS_TERMUX
    ? [
        // Termux chromium paths
        process.env.PREFIX + '/bin/chromium-browser',
        process.env.PREFIX + '/bin/chromium',
        '/data/data/com.termux/files/usr/bin/chromium-browser',
        '/data/data/com.termux/files/usr/bin/chromium',
      ]
    : [
        // Windows / Desktop paths (puppeteer bundles its own, these are fallbacks)
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
        '/usr/bin/chromium-browser',
        '/usr/bin/chromium',
        '/usr/bin/google-chrome',
      ];

  for (const p of possiblePaths) {
    try {
      if (fs.existsSync(p)) return p;
    } catch { /* skip */ }
  }
  return null;
}

// ─── Persistent Browser Instance ───────────────────────────────────────
let browserInstance = null;

async function getBrowser() {
  if (!browserInstance || !browserInstance.connected) {
    console.log('🚀 Launching Puppeteer browser...');

    const launchArgs = [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-blink-features=AutomationControlled',
      '--disable-web-security',
      '--disable-features=IsolateOrigins,site-per-process',
    ];

    const launchOptions = {
      headless: 'new',
      args: launchArgs,
    };

    if (IS_TERMUX) {
      // Termux-specific: use system chromium + extra memory-saving flags
      const chromiumPath = findChromiumPath();
      if (!chromiumPath) {
        throw new Error(
          'Chromium not found! Install it with: pkg install chromium'
        );
      }
      launchOptions.executablePath = chromiumPath;
      launchArgs.push(
        '--disable-gpu',
        '--disable-dev-shm-usage',
        '--single-process',
        '--no-zygote',
        '--disable-accelerated-2d-canvas',
        '--disable-software-rasterizer',
        '--window-size=800,600'
      );
      console.log(`📱 Termux mode — using: ${chromiumPath}`);
    } else {
      launchArgs.push('--window-size=1920,1080');
    }

    browserInstance = await puppeteer.launch(launchOptions);
    console.log('✅ Browser launched successfully');
  }
  return browserInstance;
}

// ─── Helper: Fetch page HTML with Puppeteer ─────────────────────────────
async function fetchPageHTML(url, waitForSelector = null) {
  const browser = await getBrowser();
  const page = await browser.newPage();

  try {
    await page.setUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    );
    await page.setViewport({ width: 1920, height: 1080 });

    // Block images/css/fonts for speed
    await page.setRequestInterception(true);
    page.on('request', (req) => {
      const type = req.resourceType();
      if (['image', 'stylesheet', 'font', 'media'].includes(type)) {
        req.abort();
      } else {
        req.continue();
      }
    });

    console.log(`📄 Fetching: ${url}`);
    await page.goto(url, {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    });

    if (waitForSelector) {
      try {
        await page.waitForSelector(waitForSelector, { timeout: 10000 });
      } catch (e) {
        console.log(`⚠️ Selector ${waitForSelector} not found, continuing...`);
      }
    }

    // Small delay to let dynamic content load
    await new Promise((r) => setTimeout(r, 1500));

    const html = await page.content();
    return html;
  } finally {
    await page.close();
  }
}

// ─── API: Search novels ─────────────────────────────────────────────────
app.get('/api/search', async (req, res) => {
  try {
    const query = req.query.q;
    if (!query) {
      return res.status(400).json({ error: 'Query parameter "q" is required' });
    }

    const url = `https://novelbin.com/search?keyword=${encodeURIComponent(query)}`;
    const html = await fetchPageHTML(url, '.list-novel');

    const $ = cheerio.load(html);
    const results = [];

    $('.list-novel .row').each((i, el) => {
      const $el = $(el);
      const titleEl = $el.find('h3.novel-title a, .novel-title a');
      const title = titleEl.text().trim();
      const novelUrl = titleEl.attr('href') || '';
      const image = $el.find('img').attr('src') || '';
      const author = $el.find('.author').text().trim();
      const chapters = $el.find('.text-info, .chapter-text').text().trim();

      if (title && novelUrl) {
        results.push({
          title,
          url: novelUrl.startsWith('http') ? novelUrl : `https://novelbin.com${novelUrl}`,
          image: image.startsWith('http') ? image : `https://novelbin.com${image}`,
          author,
          chapters,
        });
      }
    });

    console.log(`🔍 Search "${query}": found ${results.length} results`);
    res.json({ results });
  } catch (err) {
    console.error('Search error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── API: Get novel info + chapter list ─────────────────────────────────
app.get('/api/novel', async (req, res) => {
  try {
    const novelUrl = req.query.url;
    if (!novelUrl) {
      return res.status(400).json({ error: 'Query parameter "url" is required' });
    }

    const browser = await getBrowser();
    const page = await browser.newPage();

    try {
      await page.setUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      );
      await page.setViewport({ width: 1920, height: 1080 });

      // Block heavy resources for speed
      await page.setRequestInterception(true);
      page.on('request', (req) => {
        const type = req.resourceType();
        if (['image', 'stylesheet', 'font', 'media'].includes(type)) {
          req.abort();
        } else {
          req.continue();
        }
      });

      console.log(`📄 Fetching novel: ${novelUrl}`);
      await page.goto(novelUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await new Promise((r) => setTimeout(r, 2000));

      // Extract novel info from the page
      const novelData = await page.evaluate(() => {
        const title = document.querySelector('h3.title')?.textContent?.trim() ||
                      document.querySelector('h1')?.textContent?.trim() || '';
        const image = document.querySelector('.book img, .books img')?.src || '';
        const author = document.querySelector('li a[href*="author"]')?.textContent?.trim() || '';
        
        const genreItems = [];
        document.querySelectorAll('li a[href*="genre"], li a[href*="category"]').forEach((a) => {
          const g = a.textContent.trim();
          if (g && !genreItems.includes(g)) genreItems.push(g);
        });
        
        const status = document.querySelector('li a[href*="status"]')?.textContent?.trim() || '';
        const description = document.querySelector('.desc-text, #editdescription')?.textContent?.trim()?.substring(0, 1000) || '';

        const novelId = document.querySelector('#rating')?.getAttribute('data-novel-id') || 
                        document.querySelector('[data-novel-id]')?.getAttribute('data-novel-id') ||
                        document.querySelector('#novel_id')?.value;

        return { title, image, author, genre: genreItems.join(', '), status, description, novelId, chapters: [] };
      });

      // Fetch ALL chapters from the archive API
      if (novelData.novelId) {
        try {
          const ajaxUrl = `https://novelbin.com/ajax/chapter-archive?novelId=${novelData.novelId}`;
          console.log(`fetching all chapters from archive: ${ajaxUrl}`);
          
          const archiveHtml = await page.evaluate(async (url) => {
            try {
              const res = await fetch(url);
              return await res.text();
            } catch (err) {
              return '';
            }
          }, ajaxUrl);
          
          if (archiveHtml) {
            const $ = cheerio.load(archiveHtml);
            const seen = new Set();
            $('ul.list-chapter li a, li a, .list-chapter a, a').each((i, el) => {
              const chTitle = $(el).text().trim() || $(el).attr('title') || '';
              const chUrl = $(el).attr('href') || '';
              
              if (chTitle && chUrl && chUrl.includes('chapter') && !seen.has(chUrl)) {
                seen.add(chUrl);
                novelData.chapters.push({ title: chTitle, url: chUrl });
              }
            });
          }
        } catch (e) {
          console.log('⚠️ Failed to fetch chapter archive, continuing with page chapters...');
        }
      }
      
      // Fallback: If we didn't get chapters from the API, try to get them from the DOM
      if (novelData.chapters.length === 0) {
        novelData.chapters = await page.evaluate(() => {
          const chapters = [];
          const seen = new Set();
          document.querySelectorAll('.list-chapter li a, #list-chapter li a, .row-content-chapter li a, ul.list-chapter a').forEach((a) => {
            const chTitle = a.textContent.trim();
            const chUrl = a.href || '';
            if (chTitle && chUrl && !seen.has(chUrl)) {
              seen.add(chUrl);
              chapters.push({ title: chTitle, url: chUrl });
            }
          });
          return chapters;
        });
      }

      console.log(`📚 Novel "${novelData.title}": ${novelData.chapters.length} chapters found`);
      res.json(novelData);
    } finally {
      await page.close();
    }
  } catch (err) {
    console.error('Novel info error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── API: Image proxy (bypass CORS for cover images) ────────────────────
app.get('/api/image-proxy', async (req, res) => {
  try {
    const imageUrl = req.query.url;
    if (!imageUrl) return res.status(400).send('Missing url');

    const https = require('https');
    const http = require('http');
    const client = imageUrl.startsWith('https') ? https : http;

    client.get(imageUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0 Safari/537.36' }
    }, (proxyRes) => {
      res.set('Content-Type', proxyRes.headers['content-type'] || 'image/jpeg');
      res.set('Cache-Control', 'public, max-age=86400');
      proxyRes.pipe(res);
    }).on('error', () => res.status(500).send('Failed to fetch image'));
  } catch (err) {
    res.status(500).send('Image proxy error');
  }
});

// ─── API: Fetch multiple chapters ───────────────────────────────────────
app.post('/api/chapters', async (req, res) => {
  try {
    const { urls } = req.body;
    if (!urls || !Array.isArray(urls) || urls.length === 0) {
      return res.status(400).json({ error: 'Body must contain "urls" array' });
    }

    // Limit to 10 chapters max
    const chapterUrls = urls.slice(0, 10);
    // Parallel loading to drastically speed up fetching
    const chapterPromises = chapterUrls.map(async (url, i) => {
      console.log(`📖 Loading chapter ${i + 1}/${chapterUrls.length}: ${url}`);
      try {
        const html = await fetchPageHTML(url, '#chr-content');
        const $ = cheerio.load(html);

        // Extract chapter title
        const title =
          $('.chr-title').text().trim() ||
          $('h2').first().text().trim() ||
          $('h1.chapter-title').text().trim() ||
          `Chapter ${i + 1}`;

        // Extract chapter content
        const contentEl = $('#chr-content');

        // Remove ads and scripts within content
        contentEl.find('script, .ads, .ad, iframe, ins, .adsbygoogle').remove();

        // Get the HTML content, preserving paragraph breaks
        let content = '';
        contentEl.find('p, div > br').each((_, el) => {
          const text = $(el).text().trim();
          if (text) {
            content += `<p>${text}</p>\n`;
          }
        });

        // Fallback: if no <p> tags, get raw text with line breaks
        if (!content) {
          const rawText = contentEl.text().trim();
          content = rawText
            .split(/\n\n+/)
            .filter((p) => p.trim())
            .map((p) => `<p>${p.trim()}</p>`)
            .join('\n');
        }

        // Get next/prev chapter info
        const nextChapter = $('#next_chap').attr('href') || '';
        const prevChapter = $('#prev_chap').attr('href') || '';

        return {
          title,
          content,
          url,
          nextChapter: nextChapter.startsWith('http')
            ? nextChapter
            : nextChapter
            ? `https://novelbin.com${nextChapter}`
            : '',
          prevChapter: prevChapter.startsWith('http')
            ? prevChapter
            : prevChapter
            ? `https://novelbin.com${prevChapter}`
            : '',
          success: true,
        };
      } catch (chErr) {
        console.error(`❌ Failed chapter ${url}:`, chErr.message);
        return {
          title: `Chapter ${i + 1} (Failed)`,
          content: `<p>Failed to load this chapter. Error: ${chErr.message}</p>`,
          url,
          success: false,
        };
      }
    });

    const chapters = await Promise.all(chapterPromises);

    console.log(
      `✅ Loaded ${chapters.filter((c) => c.success).length}/${chapterUrls.length} chapters`
    );
    res.json({ chapters });
  } catch (err) {
    console.error('Chapters error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── Fallback: serve index.html for SPA ─────────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ─── Start server ───────────────────────────────────────────────────────
app.listen(PORT, async () => {
  console.log(`\n╔══════════════════════════════════════════╗`);
  console.log(`║   📖 Novel Reader Server                 ║`);
  console.log(`║   http://localhost:${PORT}                  ║`);
  console.log(`║   Open in Microsoft Edge for best TTS    ║`);
  console.log(`╚══════════════════════════════════════════╝\n`);

  // Pre-launch browser
  try {
    await getBrowser();
  } catch (err) {
    console.error('Failed to launch browser:', err.message);
  }
});

// ─── Cleanup on exit ────────────────────────────────────────────────────
process.on('SIGINT', async () => {
  if (browserInstance) {
    await browserInstance.close();
  }
  process.exit();
});

process.on('SIGTERM', async () => {
  if (browserInstance) {
    await browserInstance.close();
  }
  process.exit();
});
