'use strict';

(() => {
  /* ========================
     CONSTANTS & STORAGE
  ======================== */
  const STORAGE_LANG = 'film-carousel.language';
  const STORAGE_PREFS = 'film-carousel.prefs';
  const PUBLIC_APP_URL = 'https://peterkuo.github.io/film-carousel/';
  const MAX_UPLOAD_DIM = 2200;
  const MAX_UPLOAD_PIXELS = 4800000;

  const SAMPLES_META = [
    {
      id: 'kyoto',
      camera: 'FUJIFILM X100VI',
      focal: '23mm',
      aperture: 'f/2.0',
      shutter: '1/500s',
      iso: 'ISO 400',
      location: 'KYOTO, JAPAN'
    },
    {
      id: 'bluehour',
      camera: 'LEICA Q3',
      focal: '28mm',
      aperture: 'f/1.7',
      shutter: '1/125s',
      iso: 'ISO 800',
      location: 'KAMAKURA, JAPAN'
    },
    {
      id: 'cafe',
      camera: 'RICOH GR IIIx',
      focal: '40mm',
      aperture: 'f/2.8',
      shutter: '1/250s',
      iso: 'ISO 200',
      location: 'TAIPEI, TAIWAN'
    }
  ];

  const DEFAULT_PREFS = {
    frameStyle: 'leica',
    exifRatio: 'auto',
    carouselPages: 3,
    carouselBg: 'bleed',
    showExif: true,
    showRedDot: true,
    showLocation: true,
    showArchiveMark: true,
    showGuides: true
  };

  function safeStorageGet(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function safeStorageSet(key, val) {
    try { localStorage.setItem(key, val); } catch { /* ignore private mode quota */ }
  }
  function safeStorageRemove(key) {
    try { localStorage.removeItem(key); } catch { /* ignore */ }
  }

  function loadPrefs() {
    const raw = safeStorageGet(STORAGE_PREFS);
    if (!raw) return { ...DEFAULT_PREFS };
    try {
      const parsed = JSON.parse(raw);
      return {
        frameStyle: ['leica', 'polaroid', 'dark', 'glass'].includes(parsed.frameStyle) ? parsed.frameStyle : 'leica',
        exifRatio: ['auto', '4:5', '1:1'].includes(parsed.exifRatio) ? parsed.exifRatio : 'auto',
        carouselPages: parsed.carouselPages === 2 ? 2 : 3,
        carouselBg: ['bleed', 'paper', 'dark'].includes(parsed.carouselBg) ? parsed.carouselBg : 'bleed',
        showExif: typeof parsed.showExif === 'boolean' ? parsed.showExif : true,
        showRedDot: typeof parsed.showRedDot === 'boolean' ? parsed.showRedDot : true,
        showLocation: typeof parsed.showLocation === 'boolean' ? parsed.showLocation : true,
        showArchiveMark: typeof parsed.showArchiveMark === 'boolean' ? parsed.showArchiveMark : true,
        showGuides: typeof parsed.showGuides === 'boolean' ? parsed.showGuides : true
      };
    } catch {
      return { ...DEFAULT_PREFS };
    }
  }

  function savePrefs() {
    safeStorageSet(STORAGE_PREFS, JSON.stringify({
      frameStyle: state.frameStyle,
      exifRatio: state.exifRatio,
      carouselPages: state.carouselPages,
      carouselBg: state.carouselBg,
      showExif: state.showExif,
      showRedDot: state.showRedDot,
      showLocation: state.showLocation,
      showArchiveMark: state.showArchiveMark,
      showGuides: state.showGuides
    }));
  }

  /* ========================
     STATE
  ======================== */
  const prefs = loadPrefs();
  const state = {
    lang: 'en',
    mode: 'exif',
    carouselSubView: 'crop',
    sampleIndex: 0,
    hasCustomPhoto: false,
    exifReadFromFile: false,
    frameStyle: prefs.frameStyle,
    exifRatio: prefs.exifRatio,
    carouselPages: prefs.carouselPages,
    carouselBg: prefs.carouselBg,
    panX: 0,
    zoom: 100,
    exif: { ...SAMPLES_META[0] },
    showExif: prefs.showExif,
    showRedDot: prefs.showRedDot,
    showLocation: prefs.showLocation,
    showArchiveMark: prefs.showArchiveMark,
    showGuides: prefs.showGuides,
    igCurrentSlide: 0,
    igLiked: false,
    sliceDataUrls: [],
    slicesDirty: true
  };

  delete state.exif.id;

  const sampleSources = [];
  let currentImage = null;
  let lastCarouselCleanCanvas = null;
  let sliceDebounceTimer = null;

  /* ========================
     PURE-FRONTEND JPEG EXIF PARSER
     Reads camera model, focal length, aperture, shutter, ISO locally.
     Never reads or surfaces GPS tags.
  ======================== */
  function readAscii(view, start, length) {
    let out = '';
    const end = Math.min(view.byteLength, start + length);
    for (let i = start; i < end; i++) {
      const ch = view.getUint8(i);
      if (ch === 0) break;
      if (ch >= 32 && ch <= 126) out += String.fromCharCode(ch);
    }
    return out.trim();
  }

  function readRational(view, offset, le) {
    if (offset + 8 > view.byteLength) return null;
    const num = view.getUint32(offset, le);
    const den = view.getUint32(offset + 4, le);
    if (!den) return null;
    return num / den;
  }

  function formatExposureTime(val) {
    if (!val || !Number.isFinite(val) || val <= 0) return '';
    if (val >= 1) {
      return (val % 1 === 0 ? val.toFixed(0) : val.toFixed(1).replace(/\.0$/, '')) + 's';
    }
    const denom = Math.round(1 / val);
    return denom > 0 ? `1/${denom}s` : '';
  }

  function formatFocal(val) {
    if (!val || !Number.isFinite(val) || val <= 0) return '';
    const rounded = Math.round(val * 10) / 10;
    return (rounded % 1 === 0 ? rounded.toFixed(0) : rounded.toFixed(1)) + 'mm';
  }

  function formatAperture(val) {
    if (!val || !Number.isFinite(val) || val <= 0) return '';
    const rounded = Math.round(val * 10) / 10;
    return 'f/' + (rounded % 1 === 0 ? rounded.toFixed(1) : rounded.toString());
  }

  function parseIfd(view, tiffStart, ifdOffset, le) {
    const out = {};
    const abs = tiffStart + ifdOffset;
    if (abs + 2 > view.byteLength) return out;
    const count = view.getUint16(abs, le);
    for (let i = 0; i < count; i++) {
      const entry = abs + 2 + i * 12;
      if (entry + 12 > view.byteLength) break;
      const tag = view.getUint16(entry, le);
      const type = view.getUint16(entry + 2, le);
      const num = view.getUint32(entry + 4, le);
      const valField = entry + 8;

      if (type === 2) {
        const strOffset = num <= 4 ? valField : tiffStart + view.getUint32(valField, le);
        out[tag] = readAscii(view, strOffset, num);
      } else if (type === 3 && num >= 1) {
        out[tag] = view.getUint16(valField, le);
      } else if (type === 4 && num >= 1) {
        out[tag] = view.getUint32(valField, le);
      } else if (type === 5 && num >= 1) {
        const rOffset = tiffStart + view.getUint32(valField, le);
        out[tag] = readRational(view, rOffset, le);
      }
    }
    return out;
  }

  function parseJpegExif(buffer) {
    if (!buffer || buffer.byteLength < 12) return null;
    const view = new DataView(buffer);
    if (view.getUint16(0, false) !== 0xFFD8) return null;

    let offset = 2;
    while (offset + 4 < view.byteLength) {
      const marker = view.getUint16(offset, false);
      if (marker === 0xFFDA || marker === 0xFFD9) break;
      const segLen = view.getUint16(offset + 2, false);
      if (segLen < 2 || offset + 2 + segLen > view.byteLength) break;

      if (marker === 0xFFE1 && segLen >= 16) {
        const sig = readAscii(view, offset + 4, 4);
        if (sig === 'Exif' && view.getUint16(offset + 8, false) === 0x0000) {
          const tiffStart = offset + 10;
          const byteOrder = view.getUint16(tiffStart, false);
          if (byteOrder !== 0x4949 && byteOrder !== 0x4D4D) return null;
          const le = byteOrder === 0x4949;
          if (view.getUint16(tiffStart + 2, le) !== 42) return null;
          const ifd0Offset = view.getUint32(tiffStart + 4, le);
          const ifd0 = parseIfd(view, tiffStart, ifd0Offset, le);
          const exifPtr = ifd0[0x8769];
          const exifIfd = typeof exifPtr === 'number' ? parseIfd(view, tiffStart, exifPtr, le) : {};

          const make = typeof ifd0[0x010F] === 'string' ? ifd0[0x010F].trim() : '';
          const model = typeof ifd0[0x0110] === 'string' ? ifd0[0x0110].trim() : '';
          let camera = model;
          if (make && model) {
            camera = model.toLowerCase().startsWith(make.toLowerCase()) ? model : `${make} ${model}`;
          } else if (make) {
            camera = make;
          }

          const focal = formatFocal(exifIfd[0xA405] || exifIfd[0x920A]);
          const aperture = formatAperture(exifIfd[0x829D]);
          const shutter = formatExposureTime(exifIfd[0x829A]);
          const isoNum = exifIfd[0x8827] || exifIfd[0x8832];
          const iso = typeof isoNum === 'number' && isoNum > 0 ? `ISO ${isoNum}` : '';

          if (!camera && !focal && !aperture && !shutter && !iso) return null;
          return { camera, focal, aperture, shutter, iso };
        }
      }
      offset += 2 + segLen;
    }
    return null;
  }

  /* ========================
     DOM REFERENCES
  ======================== */
  const mainCanvas = document.getElementById('mainCanvas');
  const mainCtx = mainCanvas.getContext('2d');
  const sampleGrid = document.getElementById('sampleGrid');
  const fileInput = document.getElementById('fileInput');
  const dropZone = document.getElementById('dropZone');
  const toastEl = document.getElementById('toast');
  const langSelect = document.getElementById('language');
  const helpDialog = document.getElementById('helpDialog');
  const btnShareOutput = document.getElementById('btnShareOutput');

  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2800);
  }

  /* ========================
     LANGUAGE MANAGEMENT
  ======================== */
  function resolveLanguage() {
    const queryLang = new URLSearchParams(location.search).get('lang');
    const matchedQuery = matchLanguage(queryLang);
    if (matchedQuery) return matchedQuery;
    const saved = matchLanguage(safeStorageGet(STORAGE_LANG));
    if (saved) return saved;
    return detectLanguage(navigator.languages, navigator.language);
  }

  function populateLanguageSelect() {
    langSelect.replaceChildren();
    const autoOpt = document.createElement('option');
    autoOpt.value = 'auto';
    langSelect.appendChild(autoOpt);

    const choices = ['en', 'zh-TW'];
    if (!choices.includes(state.lang) && Object.hasOwn(messages, state.lang)) {
      choices.push(state.lang);
    }
    for (const code of choices) {
      const opt = document.createElement('option');
      opt.value = code;
      opt.textContent = messages[code].name;
      langSelect.appendChild(opt);
    }

    const saved = matchLanguage(safeStorageGet(STORAGE_LANG));
    const queryLang = matchLanguage(new URLSearchParams(location.search).get('lang'));
    if (queryLang) {
      langSelect.value = queryLang;
    } else if (saved) {
      langSelect.value = saved;
    } else {
      langSelect.value = 'auto';
    }
  }

  function setBoldParagraph(id, head, body) {
    const el = document.getElementById(id);
    if (!el) return;
    const strong = document.createElement('strong');
    strong.textContent = head;
    el.replaceChildren(strong, document.createTextNode(body));
  }

  function applyLanguage() {
    const shell = messages[state.lang] || messages.en;
    const t = uiText(state.lang);
    document.documentElement.lang = state.lang;
    document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
    document.title = t.pageTitle;

    const autoOpt = langSelect.querySelector('option[value="auto"]');
    if (autoOpt) autoOpt.textContent = shell.auto;
    langSelect.setAttribute('aria-label', shell.language);

    const helpBtn = document.getElementById('help');
    if (helpBtn) helpBtn.setAttribute('aria-label', shell.help);
    const closeBtn = document.getElementById('close');
    if (closeBtn) closeBtn.setAttribute('aria-label', shell.close);

    document.querySelectorAll('[data-text]').forEach(el => {
      const key = el.getAttribute('data-text');
      if (shell[key]) el.textContent = shell[key];
    });
    // Preserve installed-mode update hint when active
    const isInstalled = navigator.standalone === true ||
      (window.matchMedia && window.matchMedia('(display-mode: standalone), (display-mode: minimal-ui)').matches);
    if (isInstalled) {
      document.querySelectorAll('[data-text]').forEach(el => {
        if (el.dataset.text === 'browserUpdates' || el.dataset.text === 'updates') {
          el.dataset.text = 'updates';
          el.textContent = shell.updates;
        }
      });
    }

    document.querySelectorAll('[data-ui]').forEach(el => {
      const key = el.getAttribute('data-ui');
      if (t[key]) el.textContent = t[key];
    });

    setBoldParagraph('helpIntro', t.helpIntroHead, t.helpIntroBody);
    setBoldParagraph('helpExif', t.helpExifHead, t.helpExifBody);
    setBoldParagraph('helpCarousel', t.helpCarouselHead, t.helpCarouselBody);
    setBoldParagraph('helpPrivacy', t.helpPrivacyHead, t.helpPrivacyBody);

    document.getElementById('exportBtnText').textContent =
      state.mode === 'exif' ? t.exportExif : t.exportCarousel;
    document.getElementById('exportMeta').textContent = t.exportMeta;
    document.getElementById('igCaptionText').textContent = t.igCaption;
    document.getElementById('btnUpload').setAttribute('aria-label', t.uploadBtn);

    renderSampleThumbs();
    if (state.mode === 'carousel' && state.sliceDataUrls.length) {
      updateSlicesUI();
    }
  }

  /* ========================
     PROCEDURAL FILM SAMPLES
  ======================== */
  function addFilmGrain(ctx, w, h, amount) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    let seed = 1337;
    for (let i = 0; i < d.length; i += 4) {
      seed = (seed * 16807) % 2147483647;
      const n = ((seed & 255) / 255 - 0.5) * amount;
      d[i] = Math.min(255, Math.max(0, d[i] + n));
      d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + n));
      d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + n));
    }
    ctx.putImageData(imgData, 0, 0);
  }

  function generateKyotoPhoto() {
    const w = 1800, h = 1000;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');

    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.68);
    sky.addColorStop(0, '#161B33');
    sky.addColorStop(0.32, '#342B4F');
    sky.addColorStop(0.62, '#8F4653');
    sky.addColorStop(0.84, '#DE7E4E');
    sky.addColorStop(1, '#F5C178');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    const sunGlow = ctx.createRadialGradient(w * 0.52, h * 0.58, 10, w * 0.52, h * 0.58, 420);
    sunGlow.addColorStop(0, 'rgba(255, 224, 158, 0.72)');
    sunGlow.addColorStop(0.45, 'rgba(236, 128, 86, 0.28)');
    sunGlow.addColorStop(1, 'rgba(236, 128, 86, 0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#2A2238';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.62);
    ctx.quadraticCurveTo(w * 0.2, h * 0.48, w * 0.42, h * 0.57);
    ctx.quadraticCurveTo(w * 0.7, h * 0.45, w, h * 0.59);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    const px = w * 0.54, py = h * 0.27;
    ctx.fillStyle = '#1B1526';
    ctx.fillRect(px - 3, py - 55, 6, 60);
    for (let tier = 0; tier < 5; tier++) {
      const tw = 66 + tier * 20;
      const ty = py + tier * 46;
      ctx.beginPath();
      ctx.moveTo(px - tw * 0.72, ty + 18);
      ctx.quadraticCurveTo(px, ty - 4, px + tw * 0.72, ty + 18);
      ctx.lineTo(px + tw * 0.52, ty + 28);
      ctx.lineTo(px - tw * 0.52, ty + 28);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(px - tw * 0.34, ty + 22, tw * 0.68, 28);
    }

    const roadGrad = ctx.createLinearGradient(0, h * 0.62, 0, h);
    roadGrad.addColorStop(0, '#2B2330');
    roadGrad.addColorStop(1, '#120F17');
    ctx.fillStyle = roadGrad;
    ctx.fillRect(0, h * 0.62, w, h * 0.38);

    for (let i = 0; i < 65; i++) {
      const rx = w * 0.25 + ((i * 73) % (w * 0.5));
      const ry = h * 0.66 + ((i * 29) % (h * 0.32));
      const rw = 24 + (i % 5) * 18;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 179, 98, 0.14)' : 'rgba(255, 224, 170, 0.08)';
      ctx.fillRect(rx, ry, rw, 3);
    }

    ctx.fillStyle = '#14101A';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.22);
    ctx.lineTo(w * 0.34, h * 0.56);
    ctx.lineTo(w * 0.34, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, h * 0.36);
    ctx.lineTo(w * 0.38, h * 0.57);
    ctx.lineTo(w * 0.36, h * 0.60);
    ctx.lineTo(0, h * 0.42);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(w, h * 0.18);
    ctx.lineTo(w * 0.66, h * 0.56);
    ctx.lineTo(w * 0.66, h);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w, h * 0.34);
    ctx.lineTo(w * 0.62, h * 0.57);
    ctx.lineTo(w * 0.64, h * 0.60);
    ctx.lineTo(w, h * 0.40);
    ctx.closePath();
    ctx.fill();

    const lanterns = [
      { x: w * 0.16, y: h * 0.56, r: 24 },
      { x: w * 0.25, y: h * 0.60, r: 17 },
      { x: w * 0.32, y: h * 0.62, r: 12 },
      { x: w * 0.84, y: h * 0.55, r: 25 },
      { x: w * 0.74, y: h * 0.60, r: 17 },
      { x: w * 0.67, y: h * 0.62, r: 12 }
    ];
    for (const l of lanterns) {
      const glow = ctx.createRadialGradient(l.x, l.y, 2, l.x, l.y, l.r * 5.2);
      glow.addColorStop(0, 'rgba(255, 224, 148, 0.85)');
      glow.addColorStop(0.35, 'rgba(255, 132, 62, 0.34)');
      glow.addColorStop(1, 'rgba(255, 100, 40, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(l.x, l.y, l.r * 5.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFE4A3';
      ctx.beginPath();
      ctx.ellipse(l.x, l.y, l.r * 0.62, l.r * 0.95, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = 'rgba(20, 16, 26, 0.55)';
    ctx.lineWidth = 2;
    for (const offset of [0.24, 0.31]) {
      ctx.beginPath();
      ctx.moveTo(0, h * offset);
      ctx.quadraticCurveTo(w * 0.5, h * (offset + 0.14), w, h * (offset - 0.04));
      ctx.stroke();
    }

    const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.28, w / 2, h / 2, w * 0.65);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(12,8,16,0.42)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    addFilmGrain(ctx, w, h, 14);
    return c;
  }

  function generateBlueHourPhoto() {
    const w = 1800, h = 1000;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');

    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
    sky.addColorStop(0, '#09152B');
    sky.addColorStop(0.45, '#133059');
    sky.addColorStop(0.76, '#2D588A');
    sky.addColorStop(0.92, '#7D7AA3');
    sky.addColorStop(1, '#E5A89C');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h * 0.64);

    ctx.fillStyle = 'rgba(22, 39, 68, 0.72)';
    ctx.beginPath();
    ctx.moveTo(w * 0.12, h * 0.62);
    ctx.quadraticCurveTo(w * 0.23, h * 0.58, w * 0.285, h * 0.45);
    ctx.lineTo(w * 0.315, h * 0.45);
    ctx.quadraticCurveTo(w * 0.37, h * 0.58, w * 0.48, h * 0.62);
    ctx.closePath();
    ctx.fill();

    const sea = ctx.createLinearGradient(0, h * 0.62, 0, h);
    sea.addColorStop(0, '#1D3E69');
    sea.addColorStop(0.35, '#102644');
    sea.addColorStop(1, '#071222');
    ctx.fillStyle = sea;
    ctx.fillRect(0, h * 0.62, w, h * 0.38);

    const shimmer = ctx.createLinearGradient(0, h * 0.62, 0, h * 0.76);
    shimmer.addColorStop(0, 'rgba(229, 168, 156, 0.32)');
    shimmer.addColorStop(1, 'rgba(229, 168, 156, 0)');
    ctx.fillStyle = shimmer;
    ctx.fillRect(0, h * 0.62, w, h * 0.15);

    for (let i = 0; i < 120; i++) {
      const rx = (i * 197) % w;
      const ry = h * 0.64 + ((i * 37) % (h * 0.34));
      const rw = 35 + (i % 6) * 24;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 185, 240, 0.08)' : 'rgba(255, 200, 185, 0.07)';
      ctx.fillRect(rx, ry, rw, 2);
    }

    ctx.fillStyle = '#F5F7FA';
    ctx.beginPath();
    ctx.arc(w * 0.72, h * 0.22, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0F2445';
    ctx.beginPath();
    ctx.arc(w * 0.72 + 8, h * 0.22 - 4, 16, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0A111D';
    ctx.beginPath();
    ctx.moveTo(w, h * 0.74);
    ctx.lineTo(w * 0.56, h * 0.70);
    ctx.lineTo(w * 0.56, h * 0.73);
    ctx.lineTo(w, h * 0.88);
    ctx.closePath();
    ctx.fill();

    const lx = w * 0.585, ly = h * 0.56;
    ctx.strokeStyle = '#090F1A';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(lx, h * 0.71);
    ctx.lineTo(lx, ly);
    ctx.stroke();

    const lampHalo = ctx.createRadialGradient(lx, ly, 2, lx, ly, 150);
    lampHalo.addColorStop(0, 'rgba(255, 244, 214, 0.95)');
    lampHalo.addColorStop(0.18, 'rgba(255, 118, 92, 0.45)');
    lampHalo.addColorStop(0.55, 'rgba(230, 57, 70, 0.14)');
    lampHalo.addColorStop(1, 'rgba(230, 57, 70, 0)');
    ctx.fillStyle = lampHalo;
    ctx.beginPath();
    ctx.arc(lx, ly, 150, 0, Math.PI * 2);
    ctx.fill();

    for (let r = 0; r < 18; r++) {
      const ry = h * 0.74 + r * 13;
      const rw = 16 + r * 3.5;
      ctx.fillStyle = `rgba(255, 168, 130, ${Math.max(0.03, 0.34 - r * 0.017)})`;
      ctx.fillRect(lx - rw / 2, ry, rw, 3);
    }

    addFilmGrain(ctx, w, h, 16);
    return c;
  }

  function generateCafePhoto() {
    const w = 1800, h = 1000;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');

    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#2B1F18');
    bg.addColorStop(0.55, '#1D1510');
    bg.addColorStop(1, '#120C09');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const wall = ctx.createLinearGradient(0, 0, w * 0.8, h * 0.6);
    wall.addColorStop(0, '#5A4332');
    wall.addColorStop(0.6, '#3B2B20');
    wall.addColorStop(1, '#1C1410');
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, w, h * 0.62);

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 6; i++) {
      const sx = w * 0.08 + i * 210;
      const beam = ctx.createLinearGradient(sx, 0, sx + 480, h);
      beam.addColorStop(0, 'rgba(255, 206, 134, 0.38)');
      beam.addColorStop(0.55, 'rgba(235, 164, 88, 0.16)');
      beam.addColorStop(1, 'rgba(235, 164, 88, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + 115, 0);
      ctx.lineTo(sx + 520, h);
      ctx.lineTo(sx + 380, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    const table = ctx.createLinearGradient(0, h * 0.60, 0, h);
    table.addColorStop(0, '#473021');
    table.addColorStop(0.4, '#322016');
    table.addColorStop(1, '#1C120C');
    ctx.fillStyle = table;
    ctx.fillRect(0, h * 0.60, w, h * 0.40);

    const patch = ctx.createRadialGradient(w * 0.48, h * 0.72, 20, w * 0.48, h * 0.72, 420);
    patch.addColorStop(0, 'rgba(255, 205, 135, 0.32)');
    patch.addColorStop(1, 'rgba(255, 205, 135, 0)');
    ctx.fillStyle = patch;
    ctx.fillRect(0, h * 0.60, w, h * 0.40);

    const cx = w * 0.45, cy = h * 0.68;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(cx + 55, cy + 54, 118, 24, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#E6DFD3';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 44, 108, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#C9BFB0';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 41, 72, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#E6DFD3';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(cx + 58, cy - 2, 26, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();

    const cupGrad = ctx.createLinearGradient(cx - 60, cy, cx + 60, cy);
    cupGrad.addColorStop(0, '#F6F0E6');
    cupGrad.addColorStop(0.55, '#DDD4C6');
    cupGrad.addColorStop(1, '#A69A89');
    ctx.fillStyle = cupGrad;
    ctx.beginPath();
    ctx.moveTo(cx - 58, cy - 42);
    ctx.lineTo(cx + 58, cy - 42);
    ctx.quadraticCurveTo(cx + 54, cy + 40, cx, cy + 42);
    ctx.quadraticCurveTo(cx - 54, cy + 40, cx - 58, cy - 42);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#2A160B';
    ctx.beginPath();
    ctx.ellipse(cx, cy - 42, 56, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 240, 220, 0.22)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    [-18, 8, 28].forEach((ox, idx) => {
      ctx.beginPath();
      ctx.moveTo(cx + ox, cy - 60);
      ctx.bezierCurveTo(cx + ox - 24, cy - 130, cx + ox + 28, cy - 190, cx + ox - 6, cy - 260 - idx * 20);
      ctx.stroke();
    });

    ctx.fillStyle = '#241B16';
    ctx.fillRect(w * 0.66, h * 0.64, 240, 26);
    ctx.fillStyle = '#D9CBB8';
    ctx.fillRect(w * 0.67, h * 0.664, 220, 8);

    const bokehs = [
      { x: w * 0.14, y: h * 0.24, r: 44, a: 0.14 },
      { x: w * 0.22, y: h * 0.32, r: 28, a: 0.18 },
      { x: w * 0.82, y: h * 0.28, r: 58, a: 0.10 },
      { x: w * 0.74, y: h * 0.18, r: 30, a: 0.14 }
    ];
    for (const b of bokehs) {
      ctx.fillStyle = `rgba(255, 214, 148, ${b.a})`;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }

    addFilmGrain(ctx, w, h, 14);
    return c;
  }

  /* ========================
     CANVAS DRAWING HELPERS
  ======================== */
  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawImageCover(ctx, img, dx, dy, dw, dh) {
    const iw = img.width || img.naturalWidth;
    const ih = img.height || img.naturalHeight;
    const ir = iw / ih;
    const dr = dw / dh;
    let sx = 0, sy = 0, sw = iw, sh = ih;
    if (ir > dr) {
      sw = ih * dr;
      sx = (iw - sw) / 2;
    } else {
      sh = iw / dr;
      sy = (ih - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  }

  // Smooth blurred backdrop that works even in browsers without ctx.filter support (older Safari).
  function drawBlurredBackdrop(ctx, img, cw, ch) {
    if (typeof ctx.filter === 'string') {
      ctx.save();
      ctx.filter = 'blur(42px) brightness(0.62) saturate(1.25)';
      drawImageCover(ctx, img, -80, -80, cw + 160, ch + 160);
      ctx.restore();
      ctx.fillStyle = 'rgba(12, 12, 16, 0.28)';
      ctx.fillRect(0, 0, cw, ch);
      return;
    }
    const tmpA = document.createElement('canvas');
    const tmpB = document.createElement('canvas');
    tmpA.width = 96; tmpA.height = Math.max(48, Math.round(96 * (ch / cw)));
    tmpB.width = 36; tmpB.height = Math.max(18, Math.round(36 * (ch / cw)));
    const ca = tmpA.getContext('2d');
    const cb = tmpB.getContext('2d');
    ca.imageSmoothingEnabled = true;
    cb.imageSmoothingEnabled = true;
    drawImageCover(ca, img, 0, 0, tmpA.width, tmpA.height);
    cb.drawImage(tmpA, 0, 0, tmpB.width, tmpB.height);
    ca.clearRect(0, 0, tmpA.width, tmpA.height);
    ca.drawImage(tmpB, 0, 0, tmpA.width, tmpA.height);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(tmpA, -60, -60, cw + 120, ch + 120);
    ctx.fillStyle = 'rgba(12, 12, 16, 0.44)';
    ctx.fillRect(0, 0, cw, ch);
    ctx.restore();
  }

  /* ========================
     EXIF SINGLE FRAME RENDERER
  ======================== */
  function renderExifFrame(targetCanvas, img) {
    const iw = img.width || img.naturalWidth;
    const ih = img.height || img.naturalHeight;
    const style = state.frameStyle;

    const baseW = 1800;
    let photoW, photoH;
    const padSide = style === 'glass' ? 140 : (style === 'polaroid' ? 96 : 82);
    const padTop = style === 'glass' ? 130 : (style === 'polaroid' ? 96 : 82);
    const padBottom = state.showExif
      ? (style === 'polaroid' ? 320 : (style === 'glass' ? 240 : 210))
      : padTop;

    if (state.exifRatio === 'auto') {
      photoW = baseW - padSide * 2;
      photoH = Math.round(photoW * (ih / iw));
      if (photoH > 1650) {
        photoH = 1650;
        photoW = Math.round(photoH * (iw / ih));
      }
    } else if (state.exifRatio === '4:5') {
      const totalH = Math.round(baseW * 1.25);
      photoW = baseW - padSide * 2;
      photoH = totalH - padTop - padBottom;
    } else {
      const totalH = baseW;
      photoW = baseW - padSide * 2;
      photoH = totalH - padTop - padBottom;
    }

    const cw = photoW + padSide * 2;
    const ch = photoH + padTop + padBottom;
    targetCanvas.width = cw;
    targetCanvas.height = ch;
    const ctx = targetCanvas.getContext('2d');

    if (style === 'leica' || style === 'polaroid') {
      ctx.fillStyle = '#F8F7F4';
      ctx.fillRect(0, 0, cw, ch);
    } else if (style === 'dark') {
      ctx.fillStyle = '#131316';
      ctx.fillRect(0, 0, cw, ch);
    } else if (style === 'glass') {
      drawBlurredBackdrop(ctx, img, cw, ch);
    }

    const px = padSide;
    const py = padTop;

    if (style === 'glass') {
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.58)';
      ctx.shadowBlur = 55;
      ctx.shadowOffsetY = 22;
      drawRoundedRect(ctx, px, py, photoW, photoH, 22);
      ctx.fillStyle = '#000';
      ctx.fill();
      ctx.restore();

      ctx.save();
      drawRoundedRect(ctx, px, py, photoW, photoH, 22);
      ctx.clip();
      drawImageCover(ctx, img, px, py, photoW, photoH);
      ctx.restore();

      ctx.save();
      drawRoundedRect(ctx, px, py, photoW, photoH, 22);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    } else {
      if (style === 'polaroid' || style === 'leica') {
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.12)';
        ctx.shadowBlur = 16;
        ctx.shadowOffsetY = 4;
        ctx.fillStyle = '#000';
        ctx.fillRect(px, py, photoW, photoH);
        ctx.restore();
      }
      drawImageCover(ctx, img, px, py, photoW, photoH);

      if (style === 'dark') {
        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.lineWidth = 2;
        ctx.strokeRect(px, py, photoW, photoH);
      }
    }

    if (state.showExif) {
      const isDarkBg = style === 'dark' || style === 'glass';
      const textMain = isDarkBg ? '#F4F4F5' : '#18181B';
      const textSub = isDarkBg ? 'rgba(244,244,245,0.68)' : '#63636B';
      const barCenterY = py + photoH + padBottom * 0.52;
      const techStr = [state.exif.focal, state.exif.aperture, state.exif.shutter, state.exif.iso]
        .filter(Boolean).join('  ·  ');

      if (style === 'polaroid') {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (state.showRedDot) {
          ctx.fillStyle = '#E63946';
          ctx.beginPath();
          ctx.arc(cw / 2, barCenterY - 62, 7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = textMain;
        ctx.font = '700 38px system-ui, -apple-system, sans-serif';
        ctx.fillText(state.exif.camera || 'FILM CAMERA', cw / 2, barCenterY - 14);

        ctx.fillStyle = textSub;
        ctx.font = '500 26px ui-monospace, SFMono-Regular, Menlo, monospace';
        const subLine = state.showLocation && state.exif.location
          ? `${techStr}   |   ${state.exif.location}`
          : techStr;
        ctx.fillText(subLine, cw / 2, barCenterY + 34);

        if (state.showArchiveMark) {
          ctx.fillStyle = isDarkBg ? 'rgba(244,244,245,0.44)' : '#8E8E98';
          ctx.font = '500 17px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.fillText('FILMCAROUSEL ARCHIVE', cw / 2, barCenterY + 76);
        }
      } else {
        const leftX = px + (style === 'glass' ? 12 : 4);
        const rightX = px + photoW - (style === 'glass' ? 12 : 4);

        if (style === 'glass') {
          ctx.save();
          drawRoundedRect(ctx, px, py + photoH + 42, photoW, 134, 18);
          ctx.fillStyle = 'rgba(20, 20, 24, 0.48)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.restore();
        }

        const yAnchor = style === 'glass' ? py + photoH + 109 : barCenterY;
        let camX = leftX + (style === 'glass' ? 28 : 0);
        const hasLoc = state.showLocation && state.exif.location;

        if (state.showRedDot) {
          ctx.fillStyle = '#E63946';
          ctx.beginPath();
          ctx.arc(camX + 10, yAnchor - (hasLoc ? 14 : 0), 10, 0, Math.PI * 2);
          ctx.fill();
          camX += 34;
        }

        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = textMain;
        ctx.font = '700 34px system-ui, -apple-system, sans-serif';
        ctx.fillText(state.exif.camera || 'CAMERA', camX, yAnchor - (hasLoc ? 14 : 0));

        if (hasLoc) {
          ctx.fillStyle = textSub;
          ctx.font = '500 22px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.fillText(state.exif.location, camX, yAnchor + 24);
        }

        const rx = rightX - (style === 'glass' ? 28 : 0);
        ctx.textAlign = 'right';
        ctx.fillStyle = textMain;
        ctx.font = '600 28px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText(techStr, rx, yAnchor - (state.showArchiveMark ? 12 : 0));

        if (state.showArchiveMark) {
          ctx.fillStyle = textSub;
          ctx.font = '500 19px system-ui, -apple-system, sans-serif';
          ctx.fillText('FILMCAROUSEL ARCHIVE', rx, yAnchor + 24);
        }
      }
    }

    document.getElementById('statusResLabel').textContent = `${cw} × ${ch} px`;
  }

  /* ========================
     IG 4:5 SEAMLESS CAROUSEL RENDERER
  ======================== */
  function buildCarouselCleanCanvas(pages, img) {
    const slideW = 1080;
    const slideH = 1350;
    const totalW = slideW * pages;
    const totalH = slideH;

    const off = document.createElement('canvas');
    off.width = totalW;
    off.height = totalH;
    const ctx = off.getContext('2d');

    if (state.carouselBg === 'paper') {
      ctx.fillStyle = '#F8F7F4';
    } else if (state.carouselBg === 'dark') {
      ctx.fillStyle = '#121215';
    } else {
      ctx.fillStyle = '#09090B';
    }
    ctx.fillRect(0, 0, totalW, totalH);

    const padY = state.carouselBg === 'bleed' ? 0 : 120;
    const padBottomExtra = (state.carouselBg !== 'bleed' && state.showExif) ? 105 : 0;
    const padX = state.carouselBg === 'bleed' ? 0 : 72;
    const areaX = padX;
    const areaY = padY;
    const areaW = totalW - padX * 2;
    const areaH = totalH - padY * 2 - padBottomExtra;

    const iw = img.width || img.naturalWidth;
    const ih = img.height || img.naturalHeight;
    const scaleBase = Math.max(areaW / iw, areaH / ih);
    const scale = scaleBase * (state.zoom / 100);
    const drawW = iw * scale;
    const drawH = ih * scale;

    const maxShiftX = Math.max(0, (drawW - areaW) / 2);
    const panOffsetX = (state.panX / 50) * Math.max(maxShiftX, areaW * 0.18);
    const dx = areaX + (areaW - drawW) / 2 + panOffsetX;
    const dy = areaY + (areaH - drawH) / 2;

    ctx.save();
    ctx.beginPath();
    ctx.rect(areaX, areaY, areaW, areaH);
    ctx.clip();
    ctx.drawImage(img, dx, dy, drawW, drawH);
    ctx.restore();

    if (state.showExif) {
      const isPaper = state.carouselBg === 'paper';
      const barY = state.carouselBg === 'bleed' ? totalH - 86 : totalH - 115;
      if (state.carouselBg === 'bleed') {
        const grad = ctx.createLinearGradient(0, totalH - 220, 0, totalH);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, 'rgba(0,0,0,0.72)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, totalH - 220, totalW, 220);
      }

      const mainCol = isPaper ? '#18181B' : '#F4F4F5';
      const subCol = isPaper ? '#63636B' : 'rgba(244,244,245,0.72)';
      let lx = 76;

      if (state.showRedDot) {
        ctx.fillStyle = '#E63946';
        ctx.beginPath();
        ctx.arc(lx + 10, barY, 10, 0, Math.PI * 2);
        ctx.fill();
        lx += 34;
      }

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = mainCol;
      ctx.font = '700 32px system-ui, -apple-system, sans-serif';
      ctx.fillText(state.exif.camera || 'CAMERA', lx, barY);

      const techStr = [state.exif.focal, state.exif.aperture, state.exif.shutter, state.exif.iso]
        .filter(Boolean).join(' · ');
      ctx.textAlign = 'right';
      ctx.fillStyle = subCol;
      ctx.font = '500 26px ui-monospace, SFMono-Regular, Menlo, monospace';
      const rightText = state.showLocation && state.exif.location
        ? `${techStr}  |  ${state.exif.location}`
        : techStr;
      ctx.fillText(rightText, totalW - 76, barY);
    }

    return off;
  }

  function drawCarouselGuides(ctx, pages, totalH) {
    const slideW = 1080;
    ctx.save();
    ctx.strokeStyle = '#E63946';
    ctx.lineWidth = 6;
    ctx.setLineDash([22, 16]);
    for (let i = 1; i < pages; i++) {
      const gx = i * slideW;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, totalH);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    for (let i = 0; i < pages; i++) {
      const bx = i * slideW + 34;
      const by = 34;
      drawRoundedRect(ctx, bx, by, 146, 52, 26);
      ctx.fillStyle = 'rgba(18, 18, 22, 0.78)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(230, 57, 70, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 24px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`0${i + 1} / 0${pages}`, bx + 73, by + 27);
    }
    ctx.restore();
  }

  function materializeSlices() {
    if (!lastCarouselCleanCanvas) return;
    const slideW = 1080, slideH = 1350;
    const pages = state.carouselPages;
    state.sliceDataUrls = [];
    for (let i = 0; i < pages; i++) {
      const sc = document.createElement('canvas');
      sc.width = slideW;
      sc.height = slideH;
      sc.getContext('2d').drawImage(lastCarouselCleanCanvas, i * slideW, 0, slideW, slideH, 0, 0, slideW, slideH);
      state.sliceDataUrls.push(sc.toDataURL('image/png'));
    }
    state.slicesDirty = false;
    updateSlicesUI();
  }

  function scheduleSlices() {
    state.slicesDirty = true;
    clearTimeout(sliceDebounceTimer);
    sliceDebounceTimer = setTimeout(() => {
      if (state.mode === 'carousel') materializeSlices();
    }, 110);
  }

  function updateSlicesUI() {
    const grid = document.getElementById('slicesGrid');
    const t = uiText(state.lang);
    grid.className = 'slices-grid' + (state.carouselPages === 2 ? ' cols-2' : '');
    grid.replaceChildren();

    state.sliceDataUrls.forEach((url, idx) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'slice-card';
      card.dataset.slide = String(idx + 1);
      const img = document.createElement('img');
      img.setAttribute('src', url);
      img.alt = t.slideLabel.replace('{n}', String(idx + 1));
      const footer = document.createElement('div');
      footer.className = 'slice-card-footer';
      const labelSpan = document.createElement('span');
      labelSpan.textContent = t.slideLabel.replace('{n}', String(idx + 1));
      const badge = document.createElement('span');
      badge.className = 'slice-dl-badge';
      badge.textContent = '↓ ' + t.dlShort;
      footer.append(labelSpan, badge);
      card.append(img, footer);
      card.addEventListener('click', () => {
        downloadDataUrl(url, `FilmCarousel-IG-Slide-0${idx + 1}.png`);
        showToast(t.toastSliceDl.replace('{n}', String(idx + 1)));
      });
      grid.appendChild(card);
    });

    const track = document.getElementById('igTrack');
    const dots = document.getElementById('igDots');
    track.replaceChildren();
    dots.replaceChildren();

    state.sliceDataUrls.forEach((url, idx) => {
      const slide = document.createElement('div');
      slide.className = 'ig-slide';
      const img = document.createElement('img');
      img.setAttribute('src', url);
      img.alt = `IG Slide ${idx + 1}`;
      slide.appendChild(img);
      track.appendChild(slide);

      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'ig-dot' + (idx === state.igCurrentSlide ? ' active' : '');
      dot.setAttribute('aria-label', t.slideLabel.replace('{n}', String(idx + 1)));
      dot.addEventListener('click', () => scrollToIgSlide(idx));
      dots.appendChild(dot);
    });

    state.igCurrentSlide = Math.min(state.igCurrentSlide, Math.max(0, state.sliceDataUrls.length - 1));
    updateIgIndicators();

    document.getElementById('igLocLabel').textContent = state.exif.location || 'TOKYO, JAPAN';
    const techStr = [state.exif.camera, state.exif.focal, state.exif.aperture, state.exif.shutter, state.exif.iso]
      .filter(Boolean).join(' · ');
    document.getElementById('igCaptionExif').textContent = techStr;
  }

  function scrollToIgSlide(idx) {
    const track = document.getElementById('igTrack');
    const maxIdx = Math.max(0, state.sliceDataUrls.length - 1);
    const clamped = Math.max(0, Math.min(maxIdx, idx));
    state.igCurrentSlide = clamped;
    track.scrollTo({ left: clamped * (track.clientWidth || 1), behavior: 'smooth' });
    updateIgIndicators();
  }

  function updateIgIndicators() {
    const total = state.sliceDataUrls.length || state.carouselPages;
    document.getElementById('igCounter').textContent = `${state.igCurrentSlide + 1} / ${total}`;
    document.querySelectorAll('#igDots .ig-dot').forEach((d, i) => {
      d.classList.toggle('active', i === state.igCurrentSlide);
    });
  }

  /* ========================
     MAIN RENDER DISPATCHER
  ======================== */
  function render(immediateSlices = false) {
    if (!currentImage) return;

    if (state.mode === 'exif') {
      renderExifFrame(mainCanvas, currentImage);
      mainCanvas.classList.remove('pannable');
      document.getElementById('statusModeLabel').textContent = 'EXIF Archival Frame';
    } else {
      lastCarouselCleanCanvas = buildCarouselCleanCanvas(state.carouselPages, currentImage);
      mainCanvas.width = lastCarouselCleanCanvas.width;
      mainCanvas.height = lastCarouselCleanCanvas.height;
      mainCtx.drawImage(lastCarouselCleanCanvas, 0, 0);
      if (state.showGuides) {
        drawCarouselGuides(mainCtx, state.carouselPages, lastCarouselCleanCanvas.height);
      }
      mainCanvas.classList.add('pannable');
      document.getElementById('statusModeLabel').textContent = `IG 4:5 × ${state.carouselPages} Seamless`;
      document.getElementById('statusResLabel').textContent = `${state.carouselPages * 1080} × 1350 px`;

      if (immediateSlices || state.carouselSubView === 'ig') {
        clearTimeout(sliceDebounceTimer);
        materializeSlices();
      } else {
        scheduleSlices();
      }
    }
  }

  /* ========================
     SAMPLE ROLL & UI SYNC
  ======================== */
  function initSamples() {
    sampleSources.push(generateKyotoPhoto(), generateBlueHourPhoto(), generateCafePhoto());
    selectSample(0, true);
  }

  function renderSampleThumbs() {
    const t = uiText(state.lang);
    sampleGrid.replaceChildren();
    sampleSources.forEach((src, idx) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'sample-item' + (idx === state.sampleIndex ? ' active' : '');
      item.setAttribute('aria-pressed', idx === state.sampleIndex ? 'true' : 'false');
      const img = document.createElement('img');
      img.setAttribute('src', src.toDataURL('image/jpeg', 0.72));
      const labelText = idx < 3 ? t.samples[idx] : t.myPhoto;
      img.alt = labelText;
      const lbl = document.createElement('div');
      lbl.className = 'sample-label';
      lbl.textContent = labelText;
      item.append(img, lbl);
      item.addEventListener('click', () => selectSample(idx, false));
      sampleGrid.appendChild(item);
    });
  }

  function selectSample(idx, skipThumbRebuild) {
    state.sampleIndex = idx;
    currentImage = sampleSources[idx];
    if (idx < SAMPLES_META.length) {
      const m = SAMPLES_META[idx];
      state.exif = {
        camera: m.camera,
        focal: m.focal,
        aperture: m.aperture,
        shutter: m.shutter,
        iso: m.iso,
        location: m.location
      };
      state.exifReadFromFile = false;
      syncExifInputs();
    }
    document.getElementById('exifSourceBadge').classList.toggle('hidden', !state.exifReadFromFile || idx < 3);
    resetComposition(true);
    if (!skipThumbRebuild) {
      document.querySelectorAll('.sample-item').forEach((el, i) => {
        el.classList.toggle('active', i === idx);
        el.setAttribute('aria-pressed', i === idx ? 'true' : 'false');
      });
    }
    render(true);
  }

  function syncExifInputs() {
    document.getElementById('inCamera').value = state.exif.camera;
    document.getElementById('inFocal').value = state.exif.focal;
    document.getElementById('inAperture').value = state.exif.aperture;
    document.getElementById('inShutter').value = state.exif.shutter;
    document.getElementById('inIso').value = state.exif.iso;
    document.getElementById('inLocation').value = state.exif.location;
  }

  function syncControlsFromPrefs() {
    document.querySelectorAll('#frameGrid .frame-option').forEach(b => {
      const active = b.dataset.frame === state.frameStyle;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    document.querySelectorAll('#exifRatioRow .pill-opt').forEach(b => {
      const active = b.dataset.ratio === state.exifRatio;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    document.querySelectorAll('#carouselPagesRow .pill-opt').forEach(b => {
      const active = Number(b.dataset.pages) === state.carouselPages;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    document.querySelectorAll('#carouselBgRow .pill-opt').forEach(b => {
      const active = b.dataset.bg === state.carouselBg;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    document.getElementById('chkShowExif').checked = state.showExif;
    document.getElementById('chkShowRedDot').checked = state.showRedDot;
    document.getElementById('chkShowLocation').checked = state.showLocation;
    document.getElementById('chkShowArchive').checked = state.showArchiveMark;
    document.getElementById('chkShowGuides').checked = state.showGuides;
  }

  function resetComposition(silent) {
    state.panX = 0;
    state.zoom = 100;
    document.getElementById('sliderPanX').value = '0';
    document.getElementById('panXVal').textContent = '0%';
    document.getElementById('sliderZoom').value = '100';
    document.getElementById('zoomVal').textContent = '100%';
    if (!silent) {
      render(true);
      showToast(uiText(state.lang).toastComposeReset);
    }
  }

  function setMode(mode) {
    state.mode = mode;
    const isCarousel = mode === 'carousel';
    document.getElementById('btnModeExif').classList.toggle('active', !isCarousel);
    document.getElementById('btnModeExif').setAttribute('aria-selected', !isCarousel ? 'true' : 'false');
    document.getElementById('btnModeCarousel').classList.toggle('active', isCarousel);
    document.getElementById('btnModeCarousel').setAttribute('aria-selected', isCarousel ? 'true' : 'false');

    document.getElementById('controlsExif').classList.toggle('hidden', isCarousel);
    document.getElementById('controlsCarousel').classList.toggle('hidden', !isCarousel);
    document.getElementById('carouselViewTabs').classList.toggle('hidden', !isCarousel);
    document.getElementById('slicesStripSection').classList.toggle('hidden', !isCarousel);
    document.getElementById('rowShowGuides').classList.toggle('hidden', !isCarousel);
    document.getElementById('rowShowArchive').classList.toggle('hidden', isCarousel);
    document.getElementById('panHint').classList.toggle('hidden', !isCarousel);
    document.getElementById('exifDropHint').classList.toggle('hidden', isCarousel);

    if (!isCarousel) {
      document.getElementById('canvasStage').classList.remove('hidden');
      document.getElementById('igSimulatorWrap').classList.remove('active');
    } else {
      setCarouselSubView(state.carouselSubView);
    }

    document.getElementById('exportBtnText').textContent =
      isCarousel ? uiText(state.lang).exportCarousel : uiText(state.lang).exportExif;
    render(true);
  }

  function setCarouselSubView(sub) {
    state.carouselSubView = sub;
    const isIg = sub === 'ig';
    document.getElementById('tabCropEditor').classList.toggle('active', !isIg);
    document.getElementById('tabCropEditor').setAttribute('aria-selected', !isIg ? 'true' : 'false');
    document.getElementById('tabIgPreview').classList.toggle('active', isIg);
    document.getElementById('tabIgPreview').setAttribute('aria-selected', isIg ? 'true' : 'false');
    document.getElementById('canvasStage').classList.toggle('hidden', isIg);
    document.getElementById('igSimulatorWrap').classList.toggle('active', isIg);
    if (isIg && state.slicesDirty) {
      clearTimeout(sliceDebounceTimer);
      materializeSlices();
    }
  }

  /* ========================
     LOCAL FILE UPLOAD, PASTE & EXIF
  ======================== */
  function downscaleToCanvas(source) {
    const sw = source.width || source.naturalWidth;
    const sh = source.height || source.naturalHeight;
    let w = sw, h = sh;
    if (w > MAX_UPLOAD_DIM || h > MAX_UPLOAD_DIM) {
      const r = Math.min(MAX_UPLOAD_DIM / w, MAX_UPLOAD_DIM / h);
      w = Math.round(w * r);
      h = Math.round(h * r);
    }
    if (w * h > MAX_UPLOAD_PIXELS) {
      const r = Math.sqrt(MAX_UPLOAD_PIXELS / (w * h));
      w = Math.round(w * r);
      h = Math.round(h * r);
    }
    const c = document.createElement('canvas');
    c.width = Math.max(1, w);
    c.height = Math.max(1, h);
    c.getContext('2d').drawImage(source, 0, 0, c.width, c.height);
    return c;
  }

  function loadDrawable(file) {
    if (typeof createImageBitmap === 'function') {
      return createImageBitmap(file, { imageOrientation: 'from-image' })
        .catch(() => createImageBitmap(file));
    }
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(Error('Image decode failed')); };
      img.setAttribute('src', url);
    });
  }

  async function handleFile(file) {
    const t = uiText(state.lang);
    if (!file || !file.type.startsWith('image/')) {
      showToast(t.toastInvalidFile);
      return;
    }

    let parsedExif = null;
    try {
      const headSlice = file.slice(0, Math.min(file.size, 262144));
      const buf = await headSlice.arrayBuffer();
      parsedExif = parseJpegExif(buf);
    } catch {
      parsedExif = null;
    }

    try {
      const drawable = await loadDrawable(file);
      const canvas = downscaleToCanvas(drawable);
      if (typeof drawable.close === 'function') drawable.close();

      if (sampleSources.length > 3) sampleSources[3] = canvas;
      else sampleSources.push(canvas);
      state.hasCustomPhoto = true;

      if (parsedExif) {
        state.exif = {
          camera: parsedExif.camera || state.exif.camera,
          focal: parsedExif.focal || '',
          aperture: parsedExif.aperture || '',
          shutter: parsedExif.shutter || '',
          iso: parsedExif.iso || '',
          location: ''
        };
        state.exifReadFromFile = true;
        syncExifInputs();
      } else {
        state.exifReadFromFile = false;
      }

      renderSampleThumbs();
      selectSample(3, false);
      showToast(parsedExif ? t.toastUploadedExif : t.toastUploaded);
    } catch {
      showToast(t.toastInvalidFile);
    }
  }

  /* ========================
     DOWNLOAD & SHARE
  ======================== */
  function downloadDataUrl(dataUrl, filename) {
    const a = document.createElement('a');
    a.setAttribute('href', dataUrl);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  function dataUrlToFile(dataUrl, filename) {
    const parts = dataUrl.split(',');
    const byteStr = atob(parts[1]);
    const bytes = new Uint8Array(byteStr.length);
    for (let i = 0; i < byteStr.length; i++) bytes[i] = byteStr.charCodeAt(i);
    return new File([bytes], filename, { type: 'image/png' });
  }

  function canShareFiles() {
    if (!navigator.share || typeof navigator.canShare !== 'function') return false;
    try {
      const probe = new File([new Uint8Array([1])], 'probe.png', { type: 'image/png' });
      return navigator.canShare({ files: [probe] });
    } catch {
      return false;
    }
  }

  async function shareCurrentOutput() {
    const t = uiText(state.lang);
    try {
      const files = state.mode === 'exif'
        ? [dataUrlToFile(mainCanvas.toDataURL('image/png'), `FilmCarousel-EXIF-${state.frameStyle}.png`)]
        : (() => {
            if (state.slicesDirty) {
              clearTimeout(sliceDebounceTimer);
              materializeSlices();
            }
            return state.sliceDataUrls.map((u, i) => dataUrlToFile(u, `FilmCarousel-IG-Slide-0${i + 1}.png`));
          })();
      await navigator.share({ files, title: 'FilmCarousel' });
      showToast(t.toastShared);
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      showToast(t.toastShareFailed);
    }
  }

  async function shareAppLink() {
    const t = uiText(state.lang);
    const url = /^https?:$/.test(location.protocol) ? location.origin + location.pathname : PUBLIC_APP_URL;
    if (navigator.share) {
      try {
        await navigator.share({ title: t.appName, url });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast(t.toastLinkCopied);
    } catch {
      showToast(t.toastLinkCopyFailed);
    }
  }

  /* ========================
     EVENT BINDINGS
  ======================== */
  document.getElementById('btnModeExif').addEventListener('click', () => setMode('exif'));
  document.getElementById('btnModeCarousel').addEventListener('click', () => setMode('carousel'));
  document.getElementById('tabCropEditor').addEventListener('click', () => setCarouselSubView('crop'));
  document.getElementById('tabIgPreview').addEventListener('click', () => setCarouselSubView('ig'));

  langSelect.addEventListener('change', () => {
    const val = langSelect.value;
    if (val === 'auto') {
      safeStorageRemove(STORAGE_LANG);
      state.lang = detectLanguage(navigator.languages, navigator.language);
    } else if (matchLanguage(val)) {
      safeStorageSet(STORAGE_LANG, val);
      state.lang = val;
    }
    applyLanguage();
  });

  document.getElementById('help').addEventListener('click', () => helpDialog.showModal());
  document.getElementById('shareAppBtn').addEventListener('click', shareAppLink);

  document.getElementById('btnUpload').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', e => {
    if (e.target.files && e.target.files[0]) handleFile(e.target.files[0]);
    e.target.value = '';
  });

  ['dragenter', 'dragover'].forEach(ev => {
    dropZone.addEventListener(ev, e => {
      e.preventDefault();
      dropZone.classList.add('drag-over');
    });
  });
  ['dragleave', 'drop'].forEach(ev => {
    dropZone.addEventListener(ev, e => {
      e.preventDefault();
      if (ev === 'drop' || !dropZone.contains(e.relatedTarget)) {
        dropZone.classList.remove('drag-over');
      }
    });
  });
  dropZone.addEventListener('drop', e => {
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  });

  document.addEventListener('paste', e => {
    if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    const items = e.clipboardData && e.clipboardData.items;
    if (!items) return;
    for (const item of items) {
      if (item.type && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          handleFile(file);
          break;
        }
      }
    }
  });

  document.querySelectorAll('#frameGrid .frame-option').forEach(btn => {
    btn.addEventListener('click', () => {
      state.frameStyle = btn.dataset.frame;
      document.querySelectorAll('#frameGrid .frame-option').forEach(b => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      savePrefs();
      render();
    });
  });

  document.querySelectorAll('#exifRatioRow .pill-opt').forEach(btn => {
    btn.addEventListener('click', () => {
      state.exifRatio = btn.dataset.ratio;
      document.querySelectorAll('#exifRatioRow .pill-opt').forEach(b => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      savePrefs();
      render();
    });
  });

  document.querySelectorAll('#carouselPagesRow .pill-opt').forEach(btn => {
    btn.addEventListener('click', () => {
      state.carouselPages = Number(btn.dataset.pages);
      document.querySelectorAll('#carouselPagesRow .pill-opt').forEach(b => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      savePrefs();
      render(true);
    });
  });

  document.querySelectorAll('#carouselBgRow .pill-opt').forEach(btn => {
    btn.addEventListener('click', () => {
      state.carouselBg = btn.dataset.bg;
      document.querySelectorAll('#carouselBgRow .pill-opt').forEach(b => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      savePrefs();
      render(true);
    });
  });

  document.getElementById('btnResetCompose').addEventListener('click', () => resetComposition(false));

  document.getElementById('sliderPanX').addEventListener('input', e => {
    state.panX = Number(e.target.value);
    document.getElementById('panXVal').textContent = `${state.panX}%`;
    render();
  });
  document.getElementById('sliderZoom').addEventListener('input', e => {
    state.zoom = Number(e.target.value);
    document.getElementById('zoomVal').textContent = `${state.zoom}%`;
    render();
  });

  // Direct Canvas panning in carousel mode
  let isPanning = false;
  let panStartX = 0;
  let panInitial = 0;
  mainCanvas.addEventListener('pointerdown', e => {
    if (state.mode !== 'carousel') return;
    isPanning = true;
    panStartX = e.clientX;
    panInitial = state.panX;
    if (mainCanvas.setPointerCapture) mainCanvas.setPointerCapture(e.pointerId);
  });
  mainCanvas.addEventListener('pointermove', e => {
    if (!isPanning) return;
    const delta = ((e.clientX - panStartX) / Math.max(200, mainCanvas.clientWidth)) * 100;
    state.panX = Math.round(Math.max(-50, Math.min(50, panInitial + delta)));
    document.getElementById('sliderPanX').value = String(state.panX);
    document.getElementById('panXVal').textContent = `${state.panX}%`;
    render();
  });
  const endPan = () => {
    if (!isPanning) return;
    isPanning = false;
    if (state.mode === 'carousel') {
      clearTimeout(sliceDebounceTimer);
      materializeSlices();
    }
  };
  mainCanvas.addEventListener('pointerup', endPan);
  mainCanvas.addEventListener('pointercancel', endPan);

  const inputMap = [
    ['inCamera', 'camera'],
    ['inFocal', 'focal'],
    ['inAperture', 'aperture'],
    ['inShutter', 'shutter'],
    ['inIso', 'iso'],
    ['inLocation', 'location']
  ];
  for (const [id, key] of inputMap) {
    document.getElementById(id).addEventListener('input', e => {
      state.exif[key] = e.target.value;
      render();
    });
  }

  document.getElementById('chkShowExif').addEventListener('change', e => { state.showExif = e.target.checked; savePrefs(); render(true); });
  document.getElementById('chkShowRedDot').addEventListener('change', e => { state.showRedDot = e.target.checked; savePrefs(); render(true); });
  document.getElementById('chkShowLocation').addEventListener('change', e => { state.showLocation = e.target.checked; savePrefs(); render(true); });
  document.getElementById('chkShowArchive').addEventListener('change', e => { state.showArchiveMark = e.target.checked; savePrefs(); render(true); });
  document.getElementById('chkShowGuides').addEventListener('change', e => { state.showGuides = e.target.checked; savePrefs(); render(); });

  // IG Simulator navigation & mouse swipe
  const igTrack = document.getElementById('igTrack');
  document.getElementById('igPrev').addEventListener('click', () => scrollToIgSlide(state.igCurrentSlide - 1));
  document.getElementById('igNext').addEventListener('click', () => scrollToIgSlide(state.igCurrentSlide + 1));

  let scrollTick = null;
  igTrack.addEventListener('scroll', () => {
    clearTimeout(scrollTick);
    scrollTick = setTimeout(() => {
      const w = igTrack.clientWidth || 1;
      state.igCurrentSlide = Math.round(igTrack.scrollLeft / w);
      updateIgIndicators();
    }, 45);
  });

  let igDragging = false, igDragStartX = 0, igStartScroll = 0;
  igTrack.addEventListener('mousedown', e => {
    igDragging = true;
    igDragStartX = e.pageX;
    igStartScroll = igTrack.scrollLeft;
    igTrack.style.scrollSnapType = 'none';
    igTrack.style.scrollBehavior = 'auto';
  });
  window.addEventListener('mousemove', e => {
    if (!igDragging) return;
    igTrack.scrollLeft = igStartScroll - (e.pageX - igDragStartX);
  });
  window.addEventListener('mouseup', () => {
    if (!igDragging) return;
    igDragging = false;
    igTrack.style.scrollSnapType = 'x mandatory';
    igTrack.style.scrollBehavior = 'smooth';
    const w = igTrack.clientWidth || 1;
    scrollToIgSlide(Math.round(igTrack.scrollLeft / w));
  });

  document.getElementById('igHeartBtn').addEventListener('click', function () {
    state.igLiked = !state.igLiked;
    this.classList.toggle('liked', state.igLiked);
    this.setAttribute('aria-pressed', state.igLiked ? 'true' : 'false');
    const svg = this.querySelector('svg');
    svg.setAttribute('fill', state.igLiked ? '#E63946' : 'none');
    svg.setAttribute('stroke', state.igLiked ? '#E63946' : 'currentColor');
  });

  document.getElementById('btnExport').addEventListener('click', () => {
    const t = uiText(state.lang);
    if (state.mode === 'exif') {
      const dataUrl = mainCanvas.toDataURL('image/png');
      downloadDataUrl(dataUrl, `FilmCarousel-EXIF-${state.frameStyle}.png`);
      showToast(t.toastDownloaded);
    } else {
      if (state.slicesDirty) {
        clearTimeout(sliceDebounceTimer);
        materializeSlices();
      }
      state.sliceDataUrls.forEach((url, idx) => {
        setTimeout(() => {
          downloadDataUrl(url, `FilmCarousel-IG-Slide-0${idx + 1}.png`);
        }, idx * 240);
      });
      showToast(t.toastAllSlices.replace('{n}', String(state.sliceDataUrls.length)));
    }
  });

  btnShareOutput.addEventListener('click', shareCurrentOutput);

  /* ========================
     EXPOSED HOOKS & BOOTSTRAP
  ======================== */
  window.filmCarouselCanUpdate = () => !state.hasCustomPhoto;
  window.filmCarouselParseExif = parseJpegExif;

  const versionEl = document.getElementById('version');
  if (versionEl && typeof RELEASE === 'string') versionEl.textContent = RELEASE;
  if (canShareFiles()) btnShareOutput.classList.remove('hidden');

  state.lang = resolveLanguage();
  populateLanguageSelect();
  syncControlsFromPrefs();
  initSamples();
  applyLanguage();
})();
