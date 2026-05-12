/**
 * media.js
 * Birthday Website — Media Manager
 * Handles: image gallery (lightbox + zoom + swipe), audio player
 * Fetches all data from media.json at runtime.
 */

/* ══════════════════════════════════════════════
   CONFIG
══════════════════════════════════════════════ */
const MEDIA_JSON_URL = './media.json';

/* ══════════════════════════════════════════════
   SHARED STATE
══════════════════════════════════════════════ */
let allImages    = [];   // [{name, title, url}]
let allAudio     = [];   // [{name, title, url}]
let mediaLoaded  = false;
let mediaPromise = null; // deduplicate concurrent fetch calls

/* ══════════════════════════════════════════════
   FETCH MEDIA.JSON  (cached, called once)
══════════════════════════════════════════════ */
function fetchMedia() {
  if (mediaLoaded) return Promise.resolve();
  if (mediaPromise) return mediaPromise;

  mediaPromise = fetch(MEDIA_JSON_URL)
    .then(r => {
      if (!r.ok) throw new Error('media.json not found (' + r.status + ')');
      return r.json();
    })
    .then(data => {
      allImages   = Array.isArray(data.images) ? data.images : [];
      allAudio    = Array.isArray(data.audio)  ? data.audio  : [];
      mediaLoaded = true;
    })
    .catch(err => {
      console.warn('[media.js] Could not load media.json:', err.message);
      allImages = [];
      allAudio  = [];
      mediaLoaded = true; // don't retry on error
    });

  return mediaPromise;
}

/* ══════════════════════════════════════════════
   ██  IMAGE GALLERY
══════════════════════════════════════════════ */

/**
 * loadImages()
 * Called by accordion toggle (first open of Memories section).
 */
function loadImages() {
  const grid    = document.getElementById('images-grid');
  const loading = document.getElementById('images-loading');

  fetchMedia().then(() => {
    // hide loader
    if (loading) loading.style.display = 'none';

    if (!grid) return;

    if (allImages.length === 0) {
      grid.innerHTML = '<p class="img-empty">No memories found yet.<br>Add images to /images and run generatejson.py</p>';
      return;
    }

    grid.innerHTML = '';
    allImages.forEach((img, index) => {
      const card = document.createElement('div');
      card.className = 'img-card fade-in';
      card.setAttribute('role', 'listitem');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-label', img.title);
      card.style.animationDelay = (index * 0.04) + 's';

      const el = document.createElement('img');
      el.alt      = img.title;
      el.loading  = 'lazy';                    // native lazy loading
      el.decoding = 'async';
      el.src      = img.url;                   // set src (lazy attr handles deferral)

      const overlay = document.createElement('div');
      overlay.className = 'img-card-overlay';
      overlay.innerHTML = `<span class="img-card-title">${escHtml(img.title)}</span>`;

      card.appendChild(el);
      card.appendChild(overlay);
      grid.appendChild(card);

      // open lightbox on click or Enter/Space
      const openLb = () => openLightbox(index);
      card.addEventListener('click', openLb);
      card.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLb(); }
      });
    });
  });
}

/* ── LIGHTBOX ── */

let lbIndex   = 0;        // current image index
let lbScale   = 1;        // current zoom scale
let lbDragging = false;
let lbDragStart = { x:0, y:0 };
let lbTranslate = { x:0, y:0 };

// pinch-to-zoom state
let lbPinchDist = 0;
let lbPinchActive = false;

const lbEl      = () => document.getElementById('lightbox');
const lbImg     = () => document.getElementById('lb-image');
const lbCaption = () => document.getElementById('lb-caption');
const lbCounter = () => document.getElementById('lb-counter');

function openLightbox(index) {
  lbIndex = index;
  lbScale = 1;
  lbTranslate = { x:0, y:0 };

  const lb = lbEl();
  lb.classList.add('active');
  document.body.style.overflow = 'hidden';

  renderLightboxImage(lbIndex, 'none');

  // preload neighbours
  preloadNeighbours(lbIndex);
}

function closeLightbox() {
  const lb = lbEl();
  lb.classList.remove('active');
  document.body.style.overflow = '';
  resetZoom();
}

function renderLightboxImage(index, direction) {
  const img     = lbImg();
  const caption = lbCaption();
  const counter = lbCounter();
  const data    = allImages[index];
  if (!data) return;

  // fade out
  img.style.opacity   = '0';
  img.style.transform = direction === 'next'
    ? 'translateX(60px) scale(0.96)'
    : direction === 'prev'
    ? 'translateX(-60px) scale(0.96)'
    : 'scale(0.97)';

  setTimeout(() => {
    img.src         = data.url;
    img.alt         = data.title;
    caption.textContent = data.title;
    counter.textContent = (index + 1) + ' / ' + allImages.length;

    // fade in
    img.style.transition = 'opacity 0.35s ease, transform 0.35s ease';
    img.style.opacity    = '1';
    img.style.transform  = 'translateX(0) scale(1)';
    resetZoom();
  }, 180);
}

function lbNavigate(dir) {
  lbIndex = (lbIndex + dir + allImages.length) % allImages.length;
  renderLightboxImage(lbIndex, dir > 0 ? 'next' : 'prev');
  preloadNeighbours(lbIndex);
}

function preloadNeighbours(index) {
  [-1, 1].forEach(offset => {
    const i = (index + offset + allImages.length) % allImages.length;
    const pre = new Image();
    pre.src = allImages[i].url;
  });
}

/* zoom */
function applyZoom() {
  const img = lbImg();
  img.style.transition = 'transform 0.3s ease';
  img.style.transform  = `translate(${lbTranslate.x}px, ${lbTranslate.y}px) scale(${lbScale})`;
  img.classList.toggle('zoomed', lbScale > 1);
}

function resetZoom() {
  lbScale = 1;
  lbTranslate = { x:0, y:0 };
  const img = lbImg();
  if (img) {
    img.style.transition = 'transform 0.3s ease';
    img.style.transform  = 'scale(1) translate(0,0)';
    img.classList.remove('zoomed');
  }
}

function zoomIn()  { lbScale = Math.min(lbScale + 0.5, 4); applyZoom(); }
function zoomOut() { lbScale = Math.max(lbScale - 0.5, 1); if (lbScale === 1) lbTranslate = {x:0,y:0}; applyZoom(); }

/* ── Lightbox event wiring ── */
document.addEventListener('DOMContentLoaded', function() {

  // close button
  document.getElementById('lb-close').addEventListener('click', closeLightbox);

  // backdrop click = close
  document.getElementById('lb-backdrop').addEventListener('click', closeLightbox);

  // prev / next
  document.getElementById('lb-prev').addEventListener('click', e => { e.stopPropagation(); lbNavigate(-1); });
  document.getElementById('lb-next').addEventListener('click', e => { e.stopPropagation(); lbNavigate(1);  });

  // zoom buttons
  document.getElementById('lb-zoom-in').addEventListener('click',  e => { e.stopPropagation(); zoomIn();  });
  document.getElementById('lb-zoom-out').addEventListener('click', e => { e.stopPropagation(); zoomOut(); });

  // click on image toggles zoom
  document.getElementById('lb-image').addEventListener('click', e => {
    e.stopPropagation();
    lbScale === 1 ? zoomIn() : resetZoom();
  });

  // keyboard
  document.addEventListener('keydown', e => {
    const lb = lbEl();
    if (!lb.classList.contains('active')) return;
    if (e.key === 'Escape')      closeLightbox();
    if (e.key === 'ArrowLeft')   lbNavigate(-1);
    if (e.key === 'ArrowRight')  lbNavigate(1);
    if (e.key === '+')           zoomIn();
    if (e.key === '-')           zoomOut();
  });

  /* ── Touch / swipe ── */
  let touchStartX = 0, touchStartY = 0, touchStartDist = 0;
  const lbInner = document.querySelector('.lb-inner');

  lbInner.addEventListener('touchstart', e => {
    if (e.touches.length === 2) {
      // pinch start
      lbPinchActive = true;
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      lbPinchDist = Math.hypot(dx, dy);
    } else {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }
  }, { passive: true });

  lbInner.addEventListener('touchmove', e => {
    if (e.touches.length === 2 && lbPinchActive) {
      e.preventDefault();
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const newDist = Math.hypot(dx, dy);
      const ratio   = newDist / lbPinchDist;
      lbScale = Math.max(1, Math.min(4, lbScale * ratio));
      lbPinchDist = newDist;
      applyZoom();
    }
  }, { passive: false });

  lbInner.addEventListener('touchend', e => {
    if (lbPinchActive) { lbPinchActive = false; return; }
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 48) {
      // horizontal swipe
      dx < 0 ? lbNavigate(1) : lbNavigate(-1);
    }
  });

  /* ── Mouse drag for zoomed image ── */
  const imgEl = document.getElementById('lb-image');
  imgEl.addEventListener('mousedown', e => {
    if (lbScale <= 1) return;
    lbDragging = true;
    lbDragStart = { x: e.clientX - lbTranslate.x, y: e.clientY - lbTranslate.y };
    imgEl.style.cursor = 'grabbing';
    e.preventDefault();
  });
  document.addEventListener('mousemove', e => {
    if (!lbDragging) return;
    lbTranslate = { x: e.clientX - lbDragStart.x, y: e.clientY - lbDragStart.y };
    imgEl.style.transition = 'none';
    imgEl.style.transform  = `translate(${lbTranslate.x}px, ${lbTranslate.y}px) scale(${lbScale})`;
  });
  document.addEventListener('mouseup', () => {
    if (!lbDragging) return;
    lbDragging = false;
    imgEl.style.cursor = lbScale > 1 ? 'zoom-out' : 'zoom-in';
  });
});

/* ══════════════════════════════════════════════
   ██  AUDIO PLAYER
══════════════════════════════════════════════ */

let currentAudioCard  = null;  // currently highlighted DOM card
let currentAudioIndex = -1;    // index in allAudio
const audioEl = () => document.getElementById('global-audio');

/**
 * loadAudio()
 * Called by accordion toggle (first open of Music section).
 */
function loadAudio() {
  const list    = document.getElementById('audio-list');
  const loading = document.getElementById('audio-loading');

  fetchMedia().then(() => {
    if (loading) loading.style.display = 'none';
    if (!list) return;

    if (allAudio.length === 0) {
      list.innerHTML = '<p class="audio-empty">No songs found yet.<br>Add audio files to /audio and run generatejson.py</p>';
      return;
    }

    list.innerHTML = '';
    allAudio.forEach((track, index) => {
      const card = document.createElement('div');
      card.className = 'audio-card fade-in';
      card.setAttribute('role', 'listitem');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-label', track.title);
      card.style.animationDelay = (index * 0.05) + 's';

      card.innerHTML = `
        <div class="audio-play-btn" aria-hidden="true">▶</div>
        <div class="audio-info">
          <div class="audio-title">${escHtml(track.title)}</div>
          <div class="audio-now-playing">Now Playing</div>
        </div>
        <div class="eq-bars" aria-hidden="true">
          <span></span><span></span><span></span><span></span>
        </div>
      `;

      const activate = () => playAudioTrack(card, index);
      card.addEventListener('click', activate);
      card.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(); }
      });

      list.appendChild(card);
    });

    // wire audio end → auto-advance
    audioEl().addEventListener('ended', () => {
      const nextIndex = (currentAudioIndex + 1) % allAudio.length;
      const cards = document.querySelectorAll('.audio-card');
      if (cards[nextIndex]) playAudioTrack(cards[nextIndex], nextIndex);
    });
  });
}

function playAudioTrack(card, index) {
  const audio = audioEl();

  // same card clicked → toggle play/pause
  if (currentAudioIndex === index) {
    if (audio.paused) {
      audio.play().catch(console.warn);
      card.classList.remove('paused');
      updatePlayBtn(card, true);
    } else {
      audio.pause();
      card.classList.add('paused');
      updatePlayBtn(card, false);
    }
    return;
  }

  // different track
  if (currentAudioCard) {
    currentAudioCard.classList.remove('playing', 'paused');
    updatePlayBtn(currentAudioCard, false);
  }

  currentAudioCard  = card;
  currentAudioIndex = index;

  audio.src = allAudio[index].url;
  audio.load();
  audio.play().catch(console.warn);

  card.classList.add('playing');
  card.classList.remove('paused');
  updatePlayBtn(card, true);

  // scroll card into view gently
  card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function updatePlayBtn(card, isPlaying) {
  const btn = card.querySelector('.audio-play-btn');
  if (btn) btn.textContent = isPlaying ? '❚❚' : '▶';
}

/* ══════════════════════════════════════════════
   UTILITY
══════════════════════════════════════════════ */
function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
