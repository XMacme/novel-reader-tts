// ═══════════════════════════════════════════════════════════════════════
// Novel Reader — Frontend Application
// ═══════════════════════════════════════════════════════════════════════

(function () {
  'use strict';

  // ─── State ──────────────────────────────────────────────────────────
  const state = {
    currentView: 'search',
    novelData: null,
    allChapters: [],
    batchStart: 0,
    batchSize: 10,
    loadedChapters: [],
    tts: {
      speaking: false,
      paused: false,
      currentChapterIdx: 0,
      currentSentenceIdx: 0,
      utterance: null,
      sentences: [],
    },
  };

  // ─── DOM References ─────────────────────────────────────────────────
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const dom = {
    loadingOverlay: $('#loading-overlay'),
    loadingText: $('#loading-text'),
    loadingProgress: $('#loading-progress'),
    navTitle: $('#nav-title'),
    btnHome: $('#btn-home'),
    btnTtsToggle: $('#btn-tts-toggle'),
    ttsPanel: $('#tts-panel'),
    ttsVoice: $('#tts-voice'),
    ttsSpeed: $('#tts-speed'),
    ttsSpeedLabel: $('#tts-speed-label'),
    ttsPitch: $('#tts-pitch'),
    ttsPitchLabel: $('#tts-pitch-label'),
    ttsPlay: $('#tts-play'),
    ttsPause: $('#tts-pause'),
    ttsStop: $('#tts-stop'),
    ttsPrevCh: $('#tts-prev-ch'),
    ttsNextCh: $('#tts-next-ch'),
    ttsAutoAdvance: $('#tts-auto-advance'),
    ttsNowReading: $('#tts-now-reading'),
    readingProgress: $('#reading-progress'),
    readingProgressFill: $('#reading-progress-fill'),
    viewSearch: $('#view-search'),
    viewNovel: $('#view-novel'),
    viewReader: $('#view-reader'),
    searchInput: $('#search-input'),
    searchBtn: $('#search-btn'),
    searchResults: $('#search-results'),
    novelCover: $('#novel-cover'),
    novelTitle: $('#novel-title'),
    novelAuthor: $('#novel-author'),
    novelGenre: $('#novel-genre'),
    novelStatus: $('#novel-status'),
    novelChapterCount: $('#novel-chapter-count'),
    novelDescription: $('#novel-description'),
    startChapter: $('#start-chapter'),
    btnStartReading: $('#btn-start-reading'),
    chapterList: $('#chapter-list'),
    btnPrevBatch: $('#btn-prev-batch'),
    btnNextBatch: $('#btn-next-batch'),
    btnPrevBatchBottom: $('#btn-prev-batch-bottom'),
    btnNextBatchBottom: $('#btn-next-batch-bottom'),
    btnBackToNovel: $('#btn-back-to-novel'),
    batchInfo: $('#batch-info'),
    chapterTocList: $('#chapter-toc-list'),
    chaptersContainer: $('#chapters-container'),
    toast: $('#toast'),
  };

  // ─── View Management ────────────────────────────────────────────────
  function showView(name) {
    state.currentView = name;
    [dom.viewSearch, dom.viewNovel, dom.viewReader].forEach((v) =>
      v.classList.remove('active')
    );

    // Hide TTS panel when leaving reader
    dom.ttsPanel.classList.add('hidden');
    dom.btnTtsToggle.classList.remove('active');

    if (name === 'search') {
      dom.viewSearch.classList.add('active');
      dom.navTitle.textContent = 'Novel Reader';
      dom.btnTtsToggle.classList.add('hidden');
      dom.readingProgress.classList.add('hidden');
      stopTTS();
    } else if (name === 'novel') {
      dom.viewNovel.classList.add('active');
      dom.navTitle.textContent = state.novelData?.title || 'Novel Info';
      dom.btnTtsToggle.classList.add('hidden');
      dom.readingProgress.classList.add('hidden');
      stopTTS();
    } else if (name === 'reader') {
      dom.viewReader.classList.add('active');
      dom.navTitle.textContent = state.novelData?.title || 'Reading';
      dom.btnTtsToggle.classList.remove('hidden');
      dom.readingProgress.classList.remove('hidden');
    }

    window.scrollTo(0, 0);
  }

  // ─── Toast Notifications ────────────────────────────────────────────
  function showToast(msg, isError = false) {
    dom.toast.textContent = msg;
    dom.toast.className = isError ? 'toast error' : 'toast';
    setTimeout(() => dom.toast.classList.add('hidden'), 3500);
  }

  // ─── Loading ────────────────────────────────────────────────────────
  function showLoading(text = 'Loading...') {
    dom.loadingText.textContent = text;
    dom.loadingProgress.style.width = '0%';
    dom.loadingOverlay.classList.remove('hidden');
  }
  function updateLoading(text, percent) {
    dom.loadingText.textContent = text;
    dom.loadingProgress.style.width = percent + '%';
  }
  function hideLoading() {
    dom.loadingOverlay.classList.add('hidden');
  }

  // ─── API Calls ──────────────────────────────────────────────────────
  async function apiSearch(query) {
    const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
    if (!res.ok) throw new Error('Search failed');
    return res.json();
  }

  async function apiNovel(url) {
    const res = await fetch(`/api/novel?url=${encodeURIComponent(url)}`);
    if (!res.ok) throw new Error('Failed to fetch novel info');
    return res.json();
  }

  async function apiChapters(urls) {
    const res = await fetch('/api/chapters', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ urls }),
    });
    if (!res.ok) throw new Error('Failed to fetch chapters');
    return res.json();
  }

  // ─── Search ─────────────────────────────────────────────────────────
  async function handleSearch() {
    const query = dom.searchInput.value.trim();
    if (!query) return;

    showLoading('Searching novels...');
    try {
      const data = await apiSearch(query);
      renderSearchResults(data.results || []);
    } catch (err) {
      showToast('Search failed: ' + err.message, true);
    } finally {
      hideLoading();
    }
  }

  function renderSearchResults(results) {
    if (results.length === 0) {
      dom.searchResults.innerHTML =
        '<p style="grid-column:1/-1;text-align:center;color:var(--text-dim);padding:40px;">No novels found. Try a different search term.</p>';
      return;
    }

    dom.searchResults.innerHTML = results
      .map(
        (novel) => `
      <div class="novel-card" data-url="${novel.url}">
        <img src="${novel.image}" alt="${novel.title}" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2280%22 height=%22110%22><rect fill=%22%231c2333%22 width=%2280%22 height=%22110%22/><text fill=%22%23555%22 x=%2240%22 y=%2260%22 text-anchor=%22middle%22 font-size=%2212%22>No Cover</text></svg>'" />
        <div class="novel-card-info">
          <h3>${novel.title}</h3>
          <p>${novel.author || 'Unknown Author'}</p>
          <p>${novel.chapters || ''}</p>
        </div>
      </div>
    `
      )
      .join('');

    // Attach click handlers
    dom.searchResults.querySelectorAll('.novel-card').forEach((card) => {
      card.addEventListener('click', () => loadNovel(card.dataset.url));
    });
  }

  // ─── Novel Info ─────────────────────────────────────────────────────
  async function loadNovel(url) {
    showLoading('Loading novel info...');
    try {
      const data = await apiNovel(url);
      state.novelData = data;
      state.allChapters = data.chapters || [];

      // Use image proxy to bypass CORS
      const coverUrl = data.image ? `/api/image-proxy?url=${encodeURIComponent(data.image)}` : '';
      dom.novelCover.src = coverUrl;
      dom.novelCover.onerror = () => {
        dom.novelCover.src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="180" height="260"><rect fill="#1c2333" width="180" height="260" rx="12"/><text fill="#555d66" x="90" y="130" text-anchor="middle" font-size="14" font-family="Inter,sans-serif">No Cover</text></svg>');
      };
      dom.novelTitle.textContent = data.title || 'Unknown';
      dom.novelAuthor.innerHTML = `<strong>Author:</strong> ${data.author || 'Unknown'}`;
      dom.novelGenre.innerHTML = `<strong>Genre:</strong> ${data.genre || 'N/A'}`;
      dom.novelStatus.innerHTML = `<strong>Status:</strong> ${data.status || 'N/A'}`;
      dom.novelChapterCount.innerHTML = `<strong>Chapters:</strong> ${state.allChapters.length}`;
      dom.novelDescription.textContent = data.description || '';
      dom.startChapter.max = state.allChapters.length;
      dom.startChapter.value = 1;

      renderChapterList();
      showView('novel');
    } catch (err) {
      showToast('Failed to load novel: ' + err.message, true);
    } finally {
      hideLoading();
    }
  }

  function renderChapterList() {
    dom.chapterList.innerHTML = state.allChapters
      .map(
        (ch, i) => `
      <div class="chapter-list-item" data-index="${i}">
        <span class="ch-num">${i + 1}.</span>
        <span>${ch.title}</span>
      </div>
    `
      )
      .join('');

    dom.chapterList.querySelectorAll('.chapter-list-item').forEach((item) => {
      item.addEventListener('click', () => {
        const idx = parseInt(item.dataset.index);
        dom.startChapter.value = idx + 1;
        loadBatch(idx);
      });
    });
  }

  // ─── Chapter Batch Loading ──────────────────────────────────────────
  async function loadBatch(startIndex) {
    if (startIndex < 0 || startIndex >= state.allChapters.length) return;

    state.batchStart = startIndex;
    const endIndex = Math.min(startIndex + state.batchSize, state.allChapters.length);
    const batchChapters = state.allChapters.slice(startIndex, endIndex);
    const urls = batchChapters.map((ch) => ch.url);

    showLoading(`Loading chapters ${startIndex + 1}-${endIndex}...`);

    // Progress simulation
    let progress = 0;
    const progressInterval = setInterval(() => {
      progress = Math.min(progress + (100 / urls.length / 5), 95);
      updateLoading(
        `Loading chapter ${Math.min(Math.floor(progress / (100 / urls.length)) + 1, urls.length)} of ${urls.length}...`,
        progress
      );
    }, 500);

    try {
      const data = await apiChapters(urls);
      state.loadedChapters = data.chapters || [];

      clearInterval(progressInterval);
      updateLoading('Rendering...', 100);

      renderReader();
      showView('reader');
      showToast(`Loaded ${state.loadedChapters.length} chapters`);
    } catch (err) {
      showToast('Failed to load chapters: ' + err.message, true);
    } finally {
      clearInterval(progressInterval);
      hideLoading();
    }
  }

  // ─── Reader Rendering ──────────────────────────────────────────────
  function renderReader() {
    const start = state.batchStart;
    const end = Math.min(start + state.loadedChapters.length, state.allChapters.length);
    const total = state.allChapters.length;

    // Batch info
    dom.batchInfo.textContent = `Chapters ${start + 1}–${end} of ${total}`;

    // Navigation buttons
    const hasPrev = start > 0;
    const hasNext = end < total;
    dom.btnPrevBatch.disabled = !hasPrev;
    dom.btnNextBatch.disabled = !hasNext;
    dom.btnPrevBatchBottom.disabled = !hasPrev;
    dom.btnNextBatchBottom.disabled = !hasNext;

    // TOC chips
    dom.chapterTocList.innerHTML = state.loadedChapters
      .map(
        (ch, i) =>
          `<span class="toc-chip" data-idx="${i}">${ch.title.length > 40 ? ch.title.substring(0, 37) + '...' : ch.title}</span>`
      )
      .join('');

    dom.chapterTocList.querySelectorAll('.toc-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const idx = parseInt(chip.dataset.idx);
        const block = document.getElementById(`chapter-${idx}`);
        if (block) block.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    // Chapter content
    dom.chaptersContainer.innerHTML = state.loadedChapters
      .map(
        (ch, i) => `
      <article class="chapter-block" id="chapter-${i}" data-chapter-idx="${i}">
        <h2 class="chapter-block-title">${ch.title}</h2>
        <div class="chapter-content" data-tts-chapter="${i}">
          ${ch.content || '<p>No content available.</p>'}
        </div>
      </article>
    `
      )
      .join('');

    // Setup scroll tracking
    setupScrollTracking();
  }

  function setupScrollTracking() {
    const updateProgress = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const percent = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
      dom.readingProgressFill.style.width = percent + '%';

      // Update active TOC chip
      const blocks = $$('.chapter-block');
      let activeIdx = 0;
      blocks.forEach((block, i) => {
        const rect = block.getBoundingClientRect();
        if (rect.top < window.innerHeight / 2) activeIdx = i;
      });
      dom.chapterTocList.querySelectorAll('.toc-chip').forEach((chip, i) => {
        chip.classList.toggle('active', i === activeIdx);
      });
    };

    window.addEventListener('scroll', updateProgress, { passive: true });
  }

  // ─── Text-to-Speech Engine ──────────────────────────────────────────
  function initTTS() {
    if (!('speechSynthesis' in window)) {
      showToast('Text-to-Speech not supported in this browser', true);
      return;
    }

    // Populate voices
    function loadVoices() {
      const voices = speechSynthesis.getVoices();
      if (voices.length === 0) return;

      dom.ttsVoice.innerHTML = '';

      // Group by language
      const groups = {};
      voices.forEach((v) => {
        const lang = v.lang.split('-')[0];
        const langName = new Intl.DisplayNames(['en'], { type: 'language' }).of(lang) || lang;
        if (!groups[langName]) groups[langName] = [];
        groups[langName].push(v);
      });

      // Sort: prioritize English Microsoft voices
      const sortedLangs = Object.keys(groups).sort((a, b) => {
        if (a === 'English') return -1;
        if (b === 'English') return 1;
        return a.localeCompare(b);
      });

      sortedLangs.forEach((lang) => {
        const optGroup = document.createElement('optgroup');
        optGroup.label = lang;
        groups[lang]
          .sort((a, b) => {
            // Prioritize Microsoft voices
            const aMs = a.name.includes('Microsoft') ? -1 : 0;
            const bMs = b.name.includes('Microsoft') ? -1 : 0;
            return aMs - bMs || a.name.localeCompare(b.name);
          })
          .forEach((v) => {
            const opt = document.createElement('option');
            opt.value = v.name;
            opt.textContent = `${v.name} (${v.lang})`;
            if (v.name.includes('Aria') || v.name.includes('Natural')) opt.selected = true;
            optGroup.appendChild(opt);
          });
        dom.ttsVoice.appendChild(optGroup);
      });
    }

    loadVoices();
    speechSynthesis.addEventListener('voiceschanged', loadVoices);

    // Speed control
    dom.ttsSpeed.addEventListener('input', () => {
      dom.ttsSpeedLabel.textContent = parseFloat(dom.ttsSpeed.value).toFixed(1) + 'x';
    });
    dom.ttsPitch.addEventListener('input', () => {
      dom.ttsPitchLabel.textContent = parseFloat(dom.ttsPitch.value).toFixed(1);
    });
  }

  function getSelectedVoice() {
    const voices = speechSynthesis.getVoices();
    const selectedName = dom.ttsVoice.value;
    return voices.find((v) => v.name === selectedName) || voices[0];
  }

  function extractSentences(chapterIdx) {
    const contentEl = $(`.chapter-content[data-tts-chapter="${chapterIdx}"]`);
    if (!contentEl) return [];

    const paragraphs = contentEl.querySelectorAll('p');
    const sentences = [];

    paragraphs.forEach((p, pIdx) => {
      // Split paragraph into sentences
      const text = p.textContent.trim();
      if (!text) return;

      // Split on sentence-ending punctuation
      const parts = text.match(/[^.!?]+[.!?]+["']?\s*|[^.!?]+$/g) || [text];
      parts.forEach((sentence, sIdx) => {
        const s = sentence.trim();
        if (s) {
          sentences.push({
            text: s,
            paragraphEl: p,
            paragraphIdx: pIdx,
            chapterIdx,
          });
        }
      });
    });

    return sentences;
  }

  function speakFromPosition(chapterIdx, sentenceIdx) {
    stopTTS();

    state.tts.currentChapterIdx = chapterIdx;
    const sentences = extractSentences(chapterIdx);
    state.tts.sentences = sentences;

    if (sentences.length === 0) {
      // Try next chapter
      if (dom.ttsAutoAdvance.checked && chapterIdx + 1 < state.loadedChapters.length) {
        speakFromPosition(chapterIdx + 1, 0);
      }
      return;
    }

    state.tts.currentSentenceIdx = Math.min(sentenceIdx, sentences.length - 1);
    speakNextSentence();
  }

  function speakNextSentence() {
    const { sentences, currentSentenceIdx, currentChapterIdx } = state.tts;

    if (currentSentenceIdx >= sentences.length) {
      // Chapter done — auto advance?
      clearHighlights();
      if (dom.ttsAutoAdvance.checked && currentChapterIdx + 1 < state.loadedChapters.length) {
        speakFromPosition(currentChapterIdx + 1, 0);
      } else {
        stopTTS();
        showToast('Finished reading all loaded chapters');
      }
      return;
    }

    const sentence = sentences[currentSentenceIdx];
    const utterance = new SpeechSynthesisUtterance(sentence.text);
    utterance.voice = getSelectedVoice();
    utterance.rate = parseFloat(dom.ttsSpeed.value);
    utterance.pitch = parseFloat(dom.ttsPitch.value);

    state.tts.utterance = utterance;
    state.tts.speaking = true;
    state.tts.paused = false;

    // Highlight
    clearHighlights();
    sentence.paragraphEl.classList.add('tts-highlight');
    sentence.paragraphEl.scrollIntoView({ behavior: 'smooth', block: 'center' });

    // Update UI
    dom.ttsPlay.classList.add('hidden');
    dom.ttsPause.classList.remove('hidden');
    const chTitle = state.loadedChapters[currentChapterIdx]?.title || '';
    dom.ttsNowReading.textContent = `Reading: ${chTitle} — sentence ${currentSentenceIdx + 1}/${sentences.length}`;

    utterance.onend = () => {
      state.tts.currentSentenceIdx++;
      speakNextSentence();
    };

    utterance.onerror = (e) => {
      if (e.error !== 'canceled') {
        console.error('TTS error:', e);
        state.tts.currentSentenceIdx++;
        speakNextSentence();
      }
    };

    speechSynthesis.speak(utterance);
  }

  function pauseTTS() {
    if (speechSynthesis.speaking && !speechSynthesis.paused) {
      speechSynthesis.pause();
      state.tts.paused = true;
      dom.ttsPause.classList.add('hidden');
      dom.ttsPlay.classList.remove('hidden');
    }
  }

  function resumeTTS() {
    if (speechSynthesis.paused) {
      speechSynthesis.resume();
      state.tts.paused = false;
      dom.ttsPlay.classList.add('hidden');
      dom.ttsPause.classList.remove('hidden');
    } else if (!state.tts.speaking) {
      // Start from beginning
      speakFromPosition(0, 0);
    }
  }

  function stopTTS() {
    speechSynthesis.cancel();
    state.tts.speaking = false;
    state.tts.paused = false;
    state.tts.currentSentenceIdx = 0;
    clearHighlights();
    dom.ttsPlay.classList.remove('hidden');
    dom.ttsPause.classList.add('hidden');
    dom.ttsNowReading.textContent = '';
  }

  function clearHighlights() {
    $$('.tts-highlight').forEach((el) => el.classList.remove('tts-highlight'));
  }

  // ─── Event Listeners ────────────────────────────────────────────────
  function bindEvents() {
    // Search
    dom.searchBtn.addEventListener('click', handleSearch);
    dom.searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleSearch();
    });

    // Navigation
    dom.btnHome.addEventListener('click', () => showView('search'));
    dom.btnBackToNovel.addEventListener('click', () => showView('novel'));

    // Start reading
    dom.btnStartReading.addEventListener('click', () => {
      const idx = parseInt(dom.startChapter.value) - 1;
      if (idx >= 0 && idx < state.allChapters.length) {
        loadBatch(idx);
      }
    });

    // Batch navigation
    const navPrev = () => loadBatch(state.batchStart - state.batchSize);
    const navNext = () => loadBatch(state.batchStart + state.batchSize);
    dom.btnPrevBatch.addEventListener('click', navPrev);
    dom.btnNextBatch.addEventListener('click', navNext);
    dom.btnPrevBatchBottom.addEventListener('click', navPrev);
    dom.btnNextBatchBottom.addEventListener('click', navNext);

    // TTS toggle panel
    dom.btnTtsToggle.addEventListener('click', () => {
      const isHidden = dom.ttsPanel.classList.toggle('hidden');
      dom.btnTtsToggle.classList.toggle('active', !isHidden);
    });

    // TTS controls
    dom.ttsPlay.addEventListener('click', () => {
      if (state.tts.paused) {
        resumeTTS();
      } else {
        speakFromPosition(state.tts.currentChapterIdx, state.tts.currentSentenceIdx);
      }
    });
    dom.ttsPause.addEventListener('click', pauseTTS);
    dom.ttsStop.addEventListener('click', stopTTS);
    dom.ttsPrevCh.addEventListener('click', () => {
      const prev = Math.max(0, state.tts.currentChapterIdx - 1);
      speakFromPosition(prev, 0);
    });
    dom.ttsNextCh.addEventListener('click', () => {
      const next = Math.min(state.loadedChapters.length - 1, state.tts.currentChapterIdx + 1);
      speakFromPosition(next, 0);
    });
  }

  // ─── Init ───────────────────────────────────────────────────────────
  function init() {
    bindEvents();
    initTTS();
    showView('search');
    dom.searchInput.focus();
  }

  // Run when DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
