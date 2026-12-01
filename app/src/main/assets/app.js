const STORAGE_KEY = "farsi_grade1_state_v1";

let state = loadState();
let currentLesson = null;
let currentQuizIdx = 0;
let builderSelection = [];
let activeAudio = null;
let modalCallback = null;

function defaultState() {
  return {
    coins: 0,
    unlockedStage: 1,
    completedStages: [],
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

function toPersianDigits(num) {
  return String(num).replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]);
}

function playAudio(name) {
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.currentTime = 0;
  }
  activeAudio = new Audio(`audio/${name}.mp3`);
  activeAudio.play().catch(() => {});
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

function updateHUD() {
  document.getElementById("coinCount").textContent = toPersianDigits(state.coins);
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

  LESSONS.forEach(lesson => {
    const isCompleted = state.completedStages.includes(lesson.id);
    const isUnlocked = lesson.id <= state.unlockedStage;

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
          <div class="stage-meta">نشانه‌ها: ${lesson.letters.join(" ، ")} • جایزه: ${toPersianDigits(lesson.rewardCoins)} سکه 🪙</div>
        </div>
        ${badgeHtml}
      </div>
    `;

    card.onclick = () => {
      if (!isUnlocked) {
        card.classList.add("shake");
        setTimeout(() => card.classList.remove("shake"), 350);
        playTone(220, 0.18);
        showToast("اول مرحله قبلی را کامل کن تا این مرحله باز شود!");
        return;
      }
      openLesson(lesson.id);
    };

    list.appendChild(card);
  });

  UPCOMING_PREVIEW.forEach(item => {
    const card = document.createElement("div");
    card.className = "stage-card locked";
    card.innerHTML = `
      <div class="stage-body">
        <div>
          <h3 class="stage-title">${item.title}</h3>
          <div class="stage-meta">نشانه‌ها: ${item.letters}</div>
        </div>
        <span class="stage-status-badge badge-lock">⏳ به‌زودی</span>
      </div>
    `;
    list.appendChild(card);
  });
}

function goHome() {
  if (activeAudio) activeAudio.pause();
  renderMap();
  showScreen("mapScreen");
}

function openLesson(id) {
  currentLesson = LESSONS.find(l => l.id === id);
  document.getElementById("lessonImage").src = currentLesson.image;
  document.getElementById("lessonTitle").textContent = currentLesson.title;

  const lettersWrap = document.getElementById("lessonLetters");
  lettersWrap.innerHTML = currentLesson.letters.map(l => `<span class="letter-chip">${l}</span>`).join("");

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
      playTone(640, 0.12);
      showToast(c.note);
    };
    grid.appendChild(el);
  });

  showScreen("lessonScreen");
  playCurrentLessonIntro();
}

function playCurrentLessonIntro() {
  if (currentLesson) playAudio(currentLesson.audio);
}

function backToLesson() {
  showScreen("lessonScreen");
}

function startQuiz() {
  if (activeAudio) activeAudio.pause();
  currentQuizIdx = 0;
  showScreen("quizScreen");
  renderQuestion();
}

function playCurrentQuestionAudio() {
  if (currentLesson) {
    playAudio(`q_${currentLesson.id}_${currentQuizIdx}`);
  }
}

function renderQuestion() {
  const q = currentLesson.quiz[currentQuizIdx];
  playCurrentQuestionAudio();
  document.getElementById("quizProgressPill").textContent =
    `سوال ${toPersianDigits(currentQuizIdx + 1)} از ${toPersianDigits(currentLesson.quiz.length)}`;
  document.getElementById("quizQuestion").textContent = q.question;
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
      btn.onclick = () => handleChoice(btn, opt === q.answer);
      optsEl.appendChild(btn);
    });
  } else {
    optsEl.classList.add("hidden");
    builderEl.classList.remove("hidden");
    builderSelection = [];
    renderWordBuilder(q);
  }
}

function handleChoice(btn, isCorrect) {
  if (isCorrect) {
    btn.classList.add("correct");
    playAudio("correct");
    addCoins(10);
    launchConfetti();
    setTimeout(nextQuestion, 1300);
  } else {
    btn.classList.add("wrong");
    playAudio("wrong");
    setTimeout(() => btn.classList.remove("wrong"), 700);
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
  q.tiles.forEach((tileText, idx) => {
    const used = builderSelection.some(s => s.idx === idx);
    const btn = document.createElement("button");
    btn.className = "builder-tile";
    btn.textContent = tileText;
    btn.disabled = used;
    btn.onclick = () => {
      playTone(520, 0.08);
      builderSelection.push({ idx, text: tileText });
      renderWordBuilder(q);
      if (builderSelection.length === q.target.length) {
        const built = builderSelection.map(s => s.text).join("");
        const expected = q.target.join("");
        if (built === expected) {
          playAudio("correct");
          addCoins(15);
          launchConfetti();
          setTimeout(nextQuestion, 1300);
        } else {
          playAudio("wrong");
          setTimeout(() => {
            builderSelection = [];
            renderWordBuilder(q);
          }, 800);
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

  playAudio("level_unlock");
  launchConfetti();

  const hasNext = currentLesson.id < LESSONS.length;
  showModal(
    "🏆",
    `${currentLesson.title} کامل شد!`,
    hasNext ? "مرحله بعدی الان باز شد و می‌تونی بری سراغش!" : "تبریک! همه مراحل این بسته را با موفقیت کامل کردی!",
    bonus > 0 ? `+${toPersianDigits(bonus)} سکه جایزه پایان مرحله 🪙` : "مرور عالی بود! 🌟",
    () => goHome()
  );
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
  if (state.coins < price) {
    playTone(220, 0.15);
    showToast("سکه‌هات هنوز کافی نیست! مراحل بیشتری بازی کن.");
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

renderMap();
