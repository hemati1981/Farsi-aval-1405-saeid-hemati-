const STORAGE_KEY = "farsi_grade1_state_v7";

let state = loadState();
let currentLesson = null;
let currentQuizIdx = 0;
let builderSelection = [];
let activeAudio = null;
let modalCallback = null;
let selectedAvatar = state.avatar || "👧";
let choiceBusy = false;
let quizSessionToken = 0;
let autoAdvanceTimer = null;

function defaultState() {
  return {
    childName: "",
    avatar: "👧",
    coins: 0,
    unlockedStage: 11,
    completedStages: [],
    answeredQuestions: [],
    tracedLetters: [],
    spelledWords: [],
    ownedItems: []
  };
}

function loadState() {
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.loadProgress === "function") {
      const nativeJson = window.AndroidBridge.loadProgress();
      if (nativeJson) return { ...defaultState(), ...JSON.parse(nativeJson) };
    }
  } catch (e) {}
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...defaultState(), ...JSON.parse(raw) };
  } catch (e) {}
  return defaultState();
}

function saveState() {
  const json = JSON.stringify(state);
  try { localStorage.setItem(STORAGE_KEY, json); } catch (e) {}
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.saveProgress === "function") {
      window.AndroidBridge.saveProgress(json);
    }
  } catch (e) {}
}

function normalizePersian(str) {
  return (str || "").trim().replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/\s+/g, " ");
}

function getChildDisplayName() {
  return (state.childName && state.childName.trim()) ? state.childName.trim() : "قهرمان کوچک";
}

function stopAllAudio() {
  choiceBusy = false;
  quizSessionToken++;
  if (autoAdvanceTimer) {
    clearTimeout(autoAdvanceTimer);
    autoAdvanceTimer = null;
  }
  if (activeAudio) {
    activeAudio.onended = null;
    activeAudio.onerror = null;
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }
}

function playAudioPath(relPath, onEndedCb = null, maxWaitMs = 4500) {
  if (activeAudio) {
    activeAudio.onended = null;
    activeAudio.onerror = null;
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }
  const audio = new Audio(relPath);
  activeAudio = audio;
  let fired = false;
  let guardTimer = null;

  function done() {
    if (fired) return;
    fired = true;
    if (guardTimer) clearTimeout(guardTimer);
    if (onEndedCb) onEndedCb();
  }

  audio.onended = done;
  audio.onerror = done;
  if (onEndedCb && maxWaitMs > 0) {
    guardTimer = setTimeout(done, maxWaitMs);
  }
  audio.play().catch(done);
}

function playAudio(name, onEndedCb = null) {
  playAudioPath(`audio/${name}.mp3`, onEndedCb, 6000);
}

function playWordAudio(wordText, onEndedCb = null) {
  const clean = normalizePersian(wordText);
  let wId = (typeof WORD_MAP !== "undefined") ? (WORD_MAP[wordText] || WORD_MAP[clean]) : null;
  if (wId) {
    playAudioPath(`audio/words/${wId}.mp3`, onEndedCb, 2200);
    return true;
  }
  try {
    if (window.AndroidBridge && window.AndroidBridge.hasPersianTts()) {
      window.AndroidBridge.speakText(clean);
      if (onEndedCb) setTimeout(onEndedCb, 900);
      return true;
    }
  } catch (e) {}
  if (onEndedCb) setTimeout(onEndedCb, 150);
  return false;
}

function playChildName(onDone = null, extraTtsPhrase = "") {
  const rawName = state.childName ? state.childName.trim() : "";
  if (!rawName) {
    if (onDone) onDone();
    return false;
  }
  const cleanName = normalizePersian(rawName);
  const nameId = (typeof NAME_MAP !== "undefined") ? (NAME_MAP[rawName] || NAME_MAP[cleanName]) : null;
  if (nameId) {
    playAudioPath(`audio/names/${nameId}.mp3`, onDone, 2200);
    return true;
  }
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.hasPersianTts === "function" && window.AndroidBridge.hasPersianTts()) {
      const text = extraTtsPhrase ? `${cleanName} جان! ${extraTtsPhrase}` : `${cleanName} جان!`;
      window.AndroidBridge.speakText(text);
      if (onDone) setTimeout(onDone, 1200);
      return true;
    }
  } catch (e) {}
  if (onDone) onDone();
  return false;
}

function playPersonalizedWelcome() {
  playChildName(() => playAudio("welcome"), "خوش اومدی");
}

function playTone(freq = 580, duration = 0.14) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch (e) {}
}

function toPersianDigits(num) {
  return String(num).replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]);
}

function updateHUD() {
  const name = getChildDisplayName();
  document.getElementById("coinCount").textContent = toPersianDigits(state.coins);
  document.getElementById("hudNameBtn").textContent = state.childName ? `${state.avatar || "👧"} ${name}` : "نام کودک";
  document.getElementById("welcomeTitle").textContent = `سلام ${name} عزیز!`;
  document.getElementById("welcomeDesc").textContent =
    `${name} جان! تمام کتاب فارسی اول دبستان (۱۰ نگاره + ۲۲ درس) اینجاست. هر مرحله را کامل کن و سکه بگیر!`;
  const doneCount = state.completedStages.length;
  document.getElementById("progressText").textContent = `${toPersianDigits(doneCount)} از ${toPersianDigits(LESSONS.length)} مرحله`;
  document.getElementById("progressFill").style.width = `${(doneCount / LESSONS.length) * 100}%`;
}

function addCoins(amount) {
  state.coins += amount;
  saveState();
  updateHUD();
  const badge = document.getElementById("coinBadge");
  badge.classList.add("pop");
  setTimeout(() => badge.classList.remove("pop"), 300);
}

function showScreen(id) {
  document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
  document.getElementById(id).classList.add("active");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderMap() {
  updateHUD();
  const list = document.getElementById("stagesList");
  list.innerHTML = "";

  let lastSection = 0;
  LESSONS.forEach(lesson => {
    if (lesson.section !== lastSection) {
      lastSection = lesson.section;
      const secHeader = document.createElement("div");
      secHeader.className = "section-divider-title";
      secHeader.textContent = lesson.sectionLabel;
      list.appendChild(secHeader);
    }

    const isCompleted = state.completedStages.includes(lesson.id);
    const isUnlocked = (lesson.section === 1) || (lesson.id <= state.unlockedStage);

    const card = document.createElement("div");
    card.className = `stage-card ${isCompleted ? "completed" : isUnlocked ? "unlocked" : "locked"}`;

    let badgeHtml = `<span class="stage-status-badge badge-lock">🔒 قفل</span>`;
    if (isCompleted) badgeHtml = `<span class="stage-status-badge badge-done">✅ کامل شد</span>`;
    else if (isUnlocked) badgeHtml = `<span class="stage-status-badge badge-play">▶ شروع</span>`;

    card.innerHTML = `
      <img src="${lesson.image}" alt="${lesson.title}" class="stage-banner" />
      <div class="stage-body">
        <div>
          <h3 class="stage-title">${lesson.title}</h3>
          <div class="stage-meta">کلمات و نشانه‌ها: ${lesson.letters.join(" ، ")} • جایزه: ${toPersianDigits(lesson.rewardCoins)} سکه 🪙</div>
        </div>
        ${badgeHtml}
      </div>
    `;

    card.onclick = () => {
      const name = getChildDisplayName();
      if (!isUnlocked) {
        card.classList.add("shake");
        setTimeout(() => card.classList.remove("shake"), 350);
        playTone(220, 0.18);
        showToast(`${name} جان! اول مرحله قبلی را کامل کن تا این مرحله باز شود.`);
        return;
      }
      openLesson(lesson.id);
    };

    list.appendChild(card);
  });
}

function goHome() {
  stopAllAudio();
  renderMap();
  showScreen("mapScreen");
}

function openLesson(id) {
  stopAllAudio();
  currentLesson = LESSONS.find(l => l.id === id);
  const name = getChildDisplayName();
  document.getElementById("lessonStepPill").textContent = currentLesson.sectionLabel;
  document.getElementById("lessonImage").src = currentLesson.image;
  document.getElementById("lessonTitle").textContent = currentLesson.title;
  document.getElementById("cardsHeading").textContent = `${name} جان، هر کلمه یا نشانه را لمس کن تا صدایش را بشنوی:`;

  const lettersWrap = document.getElementById("lessonLetters");
  lettersWrap.innerHTML = "";
  currentLesson.letters.forEach(l => {
    const chip = document.createElement("span");
    chip.className = "letter-chip";
    chip.textContent = l;
    chip.style.cursor = "pointer";
    chip.onclick = () => {
      playWordAudio(l);
      showToast(`نشانه / کلمه: ${l}`);
    };
    lettersWrap.appendChild(chip);
  });

  const grid = document.getElementById("cardsGrid");
  grid.innerHTML = "";
  currentLesson.cards.forEach(c => {
    const el = document.createElement("div");
    el.className = "word-card";
    el.innerHTML = `
      <div class="word-big">${c.word}</div>
      <div class="word-parts">${c.parts}</div>
    `;
    el.onclick = () => {
      document.querySelectorAll(".word-card").forEach(x => x.classList.remove("active-card"));
      el.classList.add("active-card");
      playWordAudio(c.word);
      showToast(`${c.word} — ${c.note}`);
    };
    grid.appendChild(el);
  });

  // Render Sentences
  const sentSec = document.getElementById("sentencesSection");
  const sentList = document.getElementById("sentencesList");
  if (currentLesson.sentences && currentLesson.sentences.length > 0) {
    sentSec.classList.remove("hidden");
    sentList.innerHTML = "";
    currentLesson.sentences.forEach(s => {
      const sEl = document.createElement("div");
      sEl.className = "sentence-card";
      sEl.innerHTML = `<span>${s}</span><span>🔊</span>`;
      sEl.onclick = () => playWordAudio(s);
      sentList.appendChild(sEl);
    });
  } else {
    sentSec.classList.add("hidden");
  }

  // Render Official Book Pages
  const pagesSec = document.getElementById("bookPagesSection");
  const pagesGal = document.getElementById("bookPagesGallery");
  if (currentLesson.bookPages && currentLesson.bookPages.length > 0 && currentLesson.section > 1) {
    pagesSec.classList.remove("hidden");
    pagesGal.innerHTML = currentLesson.bookPages.map(p => `<img src="${p}" class="book-page-thumb" alt="صفحه کتاب" onclick="openPageLightbox('${p}')" />`).join("");
  } else {
    pagesSec.classList.add("hidden");
  }

  // Render Letter Tracing Canvas
  initTracingForLesson(currentLesson);
  initSpellingForLesson(currentLesson);

  showScreen("lessonScreen");
  playCurrentLessonIntro();
}

function playCurrentLessonIntro() {
  if (!currentLesson) return;
  playChildName(() => playAudio(currentLesson.audio), "گوش کن");
}

function backToLesson() {
  stopAllAudio();
  showScreen("lessonScreen");
}

function startQuiz() {
  stopAllAudio();
  choiceBusy = false;
  currentQuizIdx = 0;
  showScreen("quizScreen");
  renderQuestion();
}

function playCurrentQuestionAudio() {
  if (!currentLesson) return;
  playChildName(() => playAudio(`${currentLesson.qPrefix}_${currentQuizIdx}`), "به سوال گوش کن");
}

function renderQuestion() {
  if (autoAdvanceTimer) {
    clearTimeout(autoAdvanceTimer);
    autoAdvanceTimer = null;
  }
  choiceBusy = false;
  const nextBtn = document.getElementById("nextQuestionBtn");
  if (nextBtn) nextBtn.classList.add("hidden");

  const q = currentLesson.quiz[currentQuizIdx];
  const name = getChildDisplayName();
  playCurrentQuestionAudio();

  document.getElementById("quizProgressPill").textContent =
    `سوال ${toPersianDigits(currentQuizIdx + 1)} از ${toPersianDigits(currentLesson.quiz.length)}`;
  document.getElementById("quizQuestion").textContent = `${name} جان: ${q.question}`;
  document.getElementById("quizHint").textContent = q.hint;

  const optsEl = document.getElementById("quizOptions");
  const builderEl = document.getElementById("wordBuilderArea");

  if (q.type === "choice") {
    optsEl.classList.remove("hidden");
    builderEl.classList.add("hidden");
    optsEl.innerHTML = "";

    q.options.forEach(opt => {
      const btn = document.createElement("button");
      btn.className = "quiz-option";
      btn.textContent = opt;
      btn.onclick = () => handleChoice(btn, opt, opt === q.answer);
      optsEl.appendChild(btn);
    });
  } else {
    optsEl.classList.add("hidden");
    builderEl.classList.remove("hidden");
    builderSelection = [];
    renderWordBuilder(q);
  }
}

function goNextFromButton() {
  if (autoAdvanceTimer) {
    clearTimeout(autoAdvanceTimer);
    autoAdvanceTimer = null;
  }
  stopAllAudio();
  nextQuestion();
}

function handleChoice(btn, optText, isCorrect) {
  if (choiceBusy) return;
  choiceBusy = true;
  const myToken = quizSessionToken;
  const name = getChildDisplayName();
  const qKey = `${currentLesson.id}_${currentQuizIdx}`;
  if (!Array.isArray(state.answeredQuestions)) state.answeredQuestions = [];

  if (isCorrect) {
    btn.classList.add("correct");
    const firstTime = !state.answeredQuestions.includes(qKey);
    if (firstTime) {
      state.answeredQuestions.push(qKey);
      addCoins(10);
      showToast(`آفرین ${name} جان! «${optText}» درسته! ۱۰ سکه گرفتی!`);
    } else {
      showToast(`آفرین ${name} جان! «${optText}» درسته! (سکه این سوال قبلاً ثبت شده)`);
    }
    launchConfetti();

    const nextBtn = document.getElementById("nextQuestionBtn");
    if (nextBtn) {
      nextBtn.textContent = (currentQuizIdx + 1 < currentLesson.quiz.length) ? "سوال بعدی ➔" : "پایان مرحله ➔";
      nextBtn.classList.remove("hidden");
    }

    playWordAudio(optText, () => {
      if (myToken !== quizSessionToken) return;
      playAudio("correct", () => {
        if (myToken !== quizSessionToken) return;
        choiceBusy = false;
      });
    });

    autoAdvanceTimer = setTimeout(() => {
      if (myToken !== quizSessionToken) return;
      nextQuestion();
    }, 3200);
  } else {
    btn.classList.add("wrong");
    showToast(`${name} جان، «${optText}» نیست! دوباره امتحان کن.`);
    playAudio("wrong", () => {
      if (myToken !== quizSessionToken) return;
      btn.classList.remove("wrong");
      choiceBusy = false;
    });
  }
}

function renderWordBuilder(q) {
  const slots = document.getElementById("builderSlots");
  slots.innerHTML = "";
  for (let i = 0; i < q.target.length; i++) {
    const slot = document.createElement("div");
    slot.className = `builder-slot ${builderSelection[i] ? "filled" : ""}`;
    slot.textContent = builderSelection[i] ? builderSelection[i].text : "؟";
    slots.appendChild(slot);
  }

  const tiles = document.getElementById("builderTiles");
  tiles.innerHTML = "";
  const qKey = `${currentLesson.id}_${currentQuizIdx}`;
  if (!Array.isArray(state.answeredQuestions)) state.answeredQuestions = [];

  q.tiles.forEach((tileText, idx) => {
    const used = builderSelection.some(s => s.idx === idx);
    const btn = document.createElement("button");
    btn.className = "builder-tile";
    btn.textContent = tileText;
    btn.disabled = used;
    btn.onclick = () => {
      playWordAudio(tileText);
      builderSelection.push({ idx, text: tileText });
      renderWordBuilder(q);
      if (builderSelection.length === q.target.length) {
        const built = builderSelection.map(s => s.text).join("");
        const expected = q.target.join("");
        const myToken = quizSessionToken;
        if (built === expected) {
          if (!state.answeredQuestions.includes(qKey)) {
            state.answeredQuestions.push(qKey);
            addCoins(15);
          }
          launchConfetti();
          const nextBtn = document.getElementById("nextQuestionBtn");
          if (nextBtn) {
            nextBtn.textContent = "پایان مرحله ➔";
            nextBtn.classList.remove("hidden");
          }
          playChildName(() => {
            if (myToken !== quizSessionToken) return;
            playAudio("correct");
          }, "آفرین");
          autoAdvanceTimer = setTimeout(() => {
            if (myToken !== quizSessionToken) return;
            nextQuestion();
          }, 2800);
        } else {
          playAudio("wrong", () => {
            if (myToken !== quizSessionToken) return;
            builderSelection = [];
            renderWordBuilder(q);
          });
        }
      }
    };
    tiles.appendChild(btn);
  });
}

function resetWordBuilder() {
  builderSelection = [];
  renderWordBuilder(currentLesson.quiz[currentQuizIdx]);
}

function nextQuestion() {
  currentQuizIdx++;
  if (currentQuizIdx < currentLesson.quiz.length) {
    renderQuestion();
  } else {
    completeCurrentLesson();
  }
}

function completeCurrentLesson() {
  const alreadyDone = state.completedStages.includes(currentLesson.id);
  const name = getChildDisplayName();
  let bonus = 0;
  if (!alreadyDone) {
    state.completedStages.push(currentLesson.id);
    bonus = currentLesson.rewardCoins;
    addCoins(bonus);
    if (state.unlockedStage <= currentLesson.id) {
      state.unlockedStage = currentLesson.id + 1;
    }
    saveState();
  }

  playChildName(() => playAudio("level_unlock"), "تبریک می‌گم");
  launchConfetti();

  const hasNext = currentLesson.id < LESSONS.length;
  showModal(
    "🏆",
    `آفرین ${name} جان! ${currentLesson.title} کامل شد!`,
    hasNext ? `${name} عزیز، مرحله بعدی الان باز شد!` : `تبریک ${name} قهرمان! کل کتاب فارسی اول دبستان را تمام کردی!`,
    bonus > 0 ? `+${toPersianDigits(bonus)} سکه جایزه پایان مرحله 🪙` : "مرور عالی بود! 🌟",
    () => goHome()
  );
}

function openSetupModal() {
  document.getElementById("childNameInput").value = state.childName || "";
  selectAvatar(state.avatar || "👧");
  document.getElementById("setupOverlay").classList.remove("hidden");
}

function selectAvatar(av) {
  selectedAvatar = av;
  document.getElementById("btnGirl").classList.toggle("active", av === "👧");
  document.getElementById("btnBoy").classList.toggle("active", av === "👦");
}

function testChildNameVoice() {
  const val = document.getElementById("childNameInput").value.trim();
  if (!val) {
    showToast("لطفاً اول نام کودک را بنویسید!");
    return;
  }
  state.childName = val;
  const spoke = playChildName(null, "سلام! به کلاس اول خوش اومدی");
  if (!spoke) {
    showToast("این نام در لیست ۶۲۷ اسم آماده نبود، اما در تمام متن‌ها نمایش داده می‌شود.");
  }
}

function saveChildProfile() {
  const val = document.getElementById("childNameInput").value.trim();
  if (!val) {
    showToast("لطفاً نام کودک را وارد کنید!");
    return;
  }
  state.childName = val;
  state.avatar = selectedAvatar;
  saveState();
  document.getElementById("setupOverlay").classList.add("hidden");
  updateHUD();
  playPersonalizedWelcome();
}

function showModal(emoji, title, body, reward, onClose) {
  document.getElementById("modalEmoji").textContent = emoji;
  document.getElementById("modalTitle").textContent = title;
  document.getElementById("modalBody").textContent = body;
  document.getElementById("modalReward").textContent = reward;
  modalCallback = onClose;
  document.getElementById("modalOverlay").classList.remove("hidden");
}

function closeModal() {
  document.getElementById("modalOverlay").classList.add("hidden");
  if (modalCallback) {
    const cb = modalCallback;
    modalCallback = null;
    cb();
  }
}

function openShop() {
  const grid = document.getElementById("shopGrid");
  grid.innerHTML = "";
  SHOP_ITEMS.forEach(item => {
    const owned = state.ownedItems.includes(item.id);
    const div = document.createElement("div");
    div.className = `shop-item ${owned ? "owned" : ""}`;
    div.innerHTML = `
      <div class="shop-item-icon">${item.icon}</div>
      <div class="shop-item-name">${item.name}</div>
      ${owned
        ? `<div style="color:#15803d;font-weight:800;font-size:12px;">✅ داری!</div>`
        : `<button class="shop-buy-btn" onclick="buyItem('${item.id}', ${item.price})">خرید (${toPersianDigits(item.price)} 🪙)</button>`
      }
    `;
    grid.appendChild(div);
  });
  document.getElementById("shopOverlay").classList.remove("hidden");
}

function closeShop() {
  document.getElementById("shopOverlay").classList.add("hidden");
}

function buyItem(id, price) {
  const name = getChildDisplayName();
  if (state.coins < price) {
    playTone(220, 0.15);
    showToast(`${name} جان، سکه‌هات هنوز کافی نیست!`);
    return;
  }
  state.coins -= price;
  state.ownedItems.push(id);
  saveState();
  updateHUD();
  playAudio("correct");
  launchConfetti();
  openShop();
}

function showToast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.remove("hidden");
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => t.classList.add("hidden"), 2500);
}

function launchConfetti() {
  const canvas = document.getElementById("confettiCanvas");
  const ctx = canvas.getContext("2d");
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  const pieces = Array.from({ length: 45 }, () => ({
    x: Math.random() * canvas.width,
    y: -20,
    r: Math.random() * 6 + 4,
    c: ["#f59e0b", "#22c55e", "#0ea5e9", "#ec4899", "#eab308"][Math.floor(Math.random() * 5)],
    vx: (Math.random() - 0.5) * 4,
    vy: Math.random() * 4 + 3
  }));

  let frames = 0;
  function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    pieces.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    });
    frames++;
    if (frames < 75) requestAnimationFrame(tick);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  tick();
}

(function populateNamesDatalist() {
  const dl = document.getElementById("persianNamesList");
  if (!dl || typeof NAME_MAP === "undefined") return;
  Object.keys(NAME_MAP).forEach(n => {
    const opt = document.createElement("option");
    opt.value = n;
    dl.appendChild(opt);
  });
})();

renderMap();
if (!state.childName || !state.childName.trim()) {
  openSetupModal();
}

// ===== Play All Lesson Cards Sequentially =====
function playAllLessonCards() {
  if (!currentLesson || !currentLesson.cards || currentLesson.cards.length === 0) return;
  stopAllAudio();
  const myToken = quizSessionToken;
  const cardEls = document.querySelectorAll("#cardsGrid .word-card");
  let idx = 0;

  function playNextCard() {
    if (myToken !== quizSessionToken || idx >= currentLesson.cards.length) {
      cardEls.forEach(x => x.classList.remove("active-card"));
      return;
    }
    cardEls.forEach(x => x.classList.remove("active-card"));
    if (cardEls[idx]) {
      cardEls[idx].classList.add("active-card");
      cardEls[idx].scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    const word = currentLesson.cards[idx].word;
    idx++;
    playWordAudio(word, () => {
      if (myToken !== quizSessionToken) return;
      setTimeout(playNextCard, 250);
    });
  }
  playNextCard();
}

// ===== Book Page Lightbox =====
function openPageLightbox(src) {
  document.getElementById("lightboxImg").src = src;
  document.getElementById("pageLightbox").classList.remove("hidden");
}
function closePageLightbox() {
  document.getElementById("pageLightbox").classList.add("hidden");
}

// ===== Interactive Word Writing / Spelling Practice =====
let spellingWords = [];
let spellingIdx = 0;
let spellingSelection = [];
let spellingTilesPool = [];

function stripDiacritics(w) {
  return (w || "").replace(/[\u064B-\u0652\u0670]/g, "");
}

function initSpellingForLesson(lesson) {
  const sec = document.getElementById("spellingSection");
  if (!lesson.cards || lesson.cards.length === 0 || lesson.section === 1) {
    sec.classList.add("hidden");
    return;
  }
  sec.classList.remove("hidden");
  spellingWords = lesson.cards.map(c => c.word);
  spellingIdx = 0;
  renderSpellingWord();
}

function playCurrentSpellingWord() {
  if (spellingWords[spellingIdx]) {
    playWordAudio(spellingWords[spellingIdx]);
  }
}

function renderSpellingWord() {
  const target = stripDiacritics(spellingWords[spellingIdx]).replace(/\u200c/g, "");
  const chars = Array.from(target);
  spellingSelection = [];

  document.getElementById("spellingPill").textContent =
    `کلمه ${toPersianDigits(spellingIdx + 1)} از ${toPersianDigits(spellingWords.length)}`;
  document.getElementById("spellingPrompt").textContent =
    `${getChildDisplayName()} جان! کلمه‌ای که می‌شنوی را به ترتیب بساز:`;

  // Build pool with target chars + 3 distractor chars
  const distractors = ["ب", "د", "م", "س", "ر", "ن", "ت", "ل", "ا", "و", "ی"];
  const pool = [...chars];
  for (let i = 0; pool.length < chars.length + 3 && i < distractors.length; i++) {
    if (!chars.includes(distractors[i])) pool.push(distractors[i]);
  }
  // Deterministic shuffle per word
  spellingTilesPool = pool.sort((a, b) => a.localeCompare(b));
  updateSpellingUI(chars.length);
}

function updateSpellingUI(targetLen) {
  const slots = document.getElementById("spellingSlots");
  slots.innerHTML = "";
  for (let i = 0; i < targetLen; i++) {
    const slot = document.createElement("div");
    slot.className = `builder-slot ${spellingSelection[i] ? "filled" : ""}`;
    slot.style.width = "48px";
    slot.style.height = "48px";
    slot.style.fontSize = "22px";
    slot.textContent = spellingSelection[i] ? spellingSelection[i].ch : "؟";
    slots.appendChild(slot);
  }

  const tiles = document.getElementById("spellingTiles");
  tiles.innerHTML = "";
  spellingTilesPool.forEach((ch, idx) => {
    const used = spellingSelection.some(s => s.idx === idx);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "builder-tile";
    btn.style.padding = "10px 15px";
    btn.style.fontSize = "20px";
    btn.textContent = ch;
    btn.disabled = used;
    btn.onclick = () => {
      if (spellingSelection.length >= targetLen) return;
      playTone(540, 0.08);
      spellingSelection.push({ idx, ch });
      updateSpellingUI(targetLen);
    };
    tiles.appendChild(btn);
  });
}

function clearSpelling() {
  const target = stripDiacritics(spellingWords[spellingIdx]).replace(/\u200c/g, "");
  spellingSelection = [];
  updateSpellingUI(Array.from(target).length);
}

function checkSpelling() {
  const name = getChildDisplayName();
  const rawTarget = spellingWords[spellingIdx];
  const target = stripDiacritics(rawTarget).replace(/\u200c/g, "");
  const built = spellingSelection.map(s => s.ch).join("");

  if (built.length < Array.from(target).length) {
    playAudio("wrong");
    showToast(`${name} جان! هنوز همه حرف‌های کلمه را نچیدی.`);
    return;
  }

  if (built === target) {
    if (!Array.isArray(state.spelledWords)) state.spelledWords = [];
    const sKey = `${currentLesson.id}_${rawTarget}`;
    if (!state.spelledWords.includes(sKey)) {
      state.spelledWords.push(sKey);
      addCoins(5);
      showToast(`آفرین ${name} جان! املای «${rawTarget}» کاملاً درست بود! +۵ سکه`);
    } else {
      showToast(`آفرین ${name} جان! «${rawTarget}» درست بود!`);
    }
    launchConfetti();
    playAudio("correct", () => {
      spellingIdx = (spellingIdx + 1) % spellingWords.length;
      renderSpellingWord();
    });
  } else {
    playAudio("wrong");
    showToast(`${name} جان! املای «${built}» اشتباه است؛ دوباره با دقت بنویس.`);
    setTimeout(clearSpelling, 700);
  }
}

// ===== Interactive Letter Tracing Canvas (With Real Shape Validation!) =====
let activeTraceLetter = "";
let traceColor = "#0284c7";
let traceHasDrawn = false;
let isTracing = false;

function initTracingForLesson(lesson) {
  const sec = document.getElementById("tracingSection");
  const tabs = document.getElementById("traceTabs");
  if (!lesson.traceLetters || lesson.traceLetters.length === 0) {
    sec.classList.add("hidden");
    return;
  }
  sec.classList.remove("hidden");
  tabs.innerHTML = "";
  lesson.traceLetters.forEach((ltr, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `trace-tab ${idx === 0 ? "active" : ""}`;
    btn.textContent = ltr;
    btn.onclick = () => {
      document.querySelectorAll(".trace-tab").forEach(t => t.classList.remove("active"));
      btn.classList.add("active");
      selectTraceLetter(ltr);
    };
    tabs.appendChild(btn);
  });
  selectTraceLetter(lesson.traceLetters[0]);
  bindTraceEvents();
}

function selectTraceLetter(ltr) {
  activeTraceLetter = ltr;
  clearTraceCanvas();
  playWordAudio(ltr);
}

function setTraceColor(col, dotEl) {
  traceColor = col;
  document.querySelectorAll(".color-dot").forEach(d => d.classList.remove("active"));
  if (dotEl) dotEl.classList.add("active");
}

function clearTraceCanvas() {
  traceHasDrawn = false;
  const canvas = document.getElementById("traceCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Also clear offscreen user layer
  if (!window._userTraceCanvas) {
    window._userTraceCanvas = document.createElement("canvas");
    window._userTraceCanvas.width = canvas.width;
    window._userTraceCanvas.height = canvas.height;
  }
  window._userTraceCanvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);

  // Notebook lines
  ctx.strokeStyle = "#bae6fd";
  ctx.lineWidth = 2;
  [75, 145].forEach(y => {
    ctx.beginPath();
    ctx.moveTo(12, y);
    ctx.lineTo(canvas.width - 12, y);
    ctx.stroke();
  });

  // Faded guide letter
  ctx.fillStyle = "rgba(148, 163, 184, 0.35)";
  ctx.font = "bold 120px Tahoma, Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(activeTraceLetter, canvas.width / 2, canvas.height / 2 + 4);
}

function bindTraceEvents() {
  const canvas = document.getElementById("traceCanvas");
  if (!canvas || canvas.dataset.bound) return;
  canvas.dataset.bound = "1";
  const ctx = canvas.getContext("2d");

  function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: (clientX - rect.left) * (canvas.width / rect.width),
      y: (clientY - rect.top) * (canvas.height / rect.height)
    };
  }

  function startDraw(e) {
    e.preventDefault();
    isTracing = true;
    traceHasDrawn = true;
    const p = getPos(e);
    [ctx, window._userTraceCanvas.getContext("2d")].forEach(c => {
      c.strokeStyle = traceColor;
      c.lineWidth = 12;
      c.lineCap = "round";
      c.lineJoin = "round";
      c.beginPath();
      c.moveTo(p.x, p.y);
    });
  }

  function moveDraw(e) {
    if (!isTracing) return;
    e.preventDefault();
    const p = getPos(e);
    [ctx, window._userTraceCanvas.getContext("2d")].forEach(c => {
      c.lineTo(p.x, p.y);
      c.stroke();
    });
  }

  function endDraw() {
    isTracing = false;
  }

  canvas.addEventListener("touchstart", startDraw, { passive: false });
  canvas.addEventListener("touchmove", moveDraw, { passive: false });
  canvas.addEventListener("touchend", endDraw);
  canvas.addEventListener("mousedown", startDraw);
  canvas.addEventListener("mousemove", moveDraw);
  canvas.addEventListener("mouseup", endDraw);
}

function evaluateTraceAccuracy() {
  const canvas = document.getElementById("traceCanvas");
  const w = canvas ? canvas.width : 340;
  const h = canvas ? canvas.height : 240;
  const refCanvas = document.createElement("canvas");
  refCanvas.width = w;
  refCanvas.height = h;
  const rctx = refCanvas.getContext("2d");
  rctx.font = "bold 170px Tahoma, Arial, sans-serif";
  rctx.textAlign = "center";
  rctx.textBaseline = "middle";
  rctx.strokeStyle = "#000000";
  rctx.lineWidth = 34;
  rctx.lineJoin = "round";
  rctx.strokeText(activeTraceLetter, w / 2, h / 2 + 4);
  rctx.fillStyle = "#000000";
  rctx.fillText(activeTraceLetter, w / 2, h / 2 + 4);

  const refData = rctx.getImageData(0, 0, w, h).data;
  const userData = window._userTraceCanvas.getContext("2d").getImageData(0, 0, w, h).data;

  let targetCount = 0;
  let userCount = 0;
  let overlapCount = 0;
  let minY = h, maxY = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4 + 3;
      const isTarget = refData[i] > 20;
      const isUser = userData[i] > 20;
      if (isTarget) {
        targetCount++;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
      if (isUser) userCount++;
      if (isTarget && isUser) overlapCount++;
    }
  }

  if (userCount < 90 || targetCount === 0) return { ok: false, reason: "short" };
  const coverage = overlapCount / targetCount;
  const accuracy = overlapCount / userCount;
  if (coverage < 0.16) return { ok: false, reason: "incomplete" };
  if (accuracy < 0.38) return { ok: false, reason: "outside" };

  // Check dot zones for dotted Persian letters
  const bottomDotLetters = ["ب", "بـ", "پ", "پـ", "ج", "جـ", "چ", "چـ", "ی", "یـ"];
  const topDotLetters = ["ت", "تـ", "ث", "ثـ", "خ", "خـ", "ذ", "ز", "ژ", "ش", "شـ", "ض", "ضـ", "ظ", "غ", "غـ", "ف", "فـ", "ق", "قـ", "ن", "نـ"];
  const spanY = Math.max(1, maxY - minY);

  if (bottomDotLetters.includes(activeTraceLetter)) {
    const botLimit = minY + spanY * 0.65;
    let botUser = 0;
    for (let y = Math.floor(botLimit); y <= maxY; y++) {
      for (let x = 0; x < w; x++) {
        if (userData[(y * w + x) * 4 + 3] > 20) botUser++;
      }
    }
    if (botUser < 15) return { ok: false, reason: "dot" };
  }

  if (topDotLetters.includes(activeTraceLetter)) {
    const topLimit = minY + spanY * 0.35;
    let topUser = 0;
    for (let y = minY; y <= Math.ceil(topLimit); y++) {
      for (let x = 0; x < w; x++) {
        if (userData[(y * w + x) * 4 + 3] > 20) topUser++;
      }
    }
    if (topUser < 15) return { ok: false, reason: "dot" };
  }

  return { ok: true };
}

function finishTraceLetter() {
  const name = getChildDisplayName();
  if (!traceHasDrawn) {
    playAudio("wrong");
    showToast(`${name} جان! اول روی حرف «${activeTraceLetter}» بکش و تمرین کن.`);
    return;
  }

  const check = evaluateTraceAccuracy();
  if (!check.ok) {
    playAudio("wrong");
    if (check.reason === "dot") {
      showToast(`${name} جان! یادت نره نقطه یا سرِ حرف «${activeTraceLetter}» رو هم بذاری!`);
    } else if (check.reason === "outside") {
      showToast(`${name} جان! خط‌ها از شکل حرف «${activeTraceLetter}» بیرون رفته، پاک کن و دقیق‌تر بکش!`);
    } else {
      showToast(`${name} جان! حرف «${activeTraceLetter}» هنوز کامل نیست، دقیق‌تر روی الگو بکش!`);
    }
    return;
  }

  if (!Array.isArray(state.tracedLetters)) state.tracedLetters = [];
  const tKey = `${currentLesson.id}_${activeTraceLetter}`;
  if (!state.tracedLetters.includes(tKey)) {
    state.tracedLetters.push(tKey);
    addCoins(5);
    showToast(`آفرین ${name} جان! نوشتن «${activeTraceLetter}» کاملاً درست بود! ۵ سکه گرفتی!`);
  } else {
    showToast(`آفرین ${name} جان! تمرین خیلی خوبی بود!`);
  }
  launchConfetti();
  playAudio("correct");
}
