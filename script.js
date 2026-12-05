const pages = [...document.querySelectorAll(".page")];
const music = document.getElementById("birthdayMusic");
const musicToggle = document.getElementById("musicToggle");
let siteContent = JSON.parse(JSON.stringify(BirthdayWorldStore.DEFAULT_CONTENT));
let quiz = siteContent.quiz;
let quizIndex = -1;
let photoObjectUrls = [];
let carouselObjectUrls = [];
let musicObjectUrl = null;
let quizStickerObjectUrl = null;
let quizStickerRequest = 0;
let musicStart = 0;
let musicEnd = 0;
let musicShouldPlay = false;
let musicSourceVersion = 0;
let birthdayShowerTimer = null;
music.src = BirthdayWorldStore.DEFAULT_CONTENT.musicSrc;

function stopBirthdayShower() {
  clearInterval(birthdayShowerTimer);
  birthdayShowerTimer = null;
  document.getElementById("birthdayShower").replaceChildren();
}

function startBirthdayShower() {
  stopBirthdayShower();
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const layer = document.getElementById("birthdayShower");
  const symbols = ["🌸", "🌷", "🌼", "🎁", "😊", "💐", "🎀"];
  birthdayShowerTimer = setInterval(() => {
    if (!document.getElementById("welcome").classList.contains("active")) {
      stopBirthdayShower();
      return;
    }

    const item = document.createElement("span");
    const duration = 6 + Math.random() * 4;
    item.className = "birthday-shower-item";
    item.textContent = symbols[Math.floor(Math.random() * symbols.length)];
    item.style.setProperty("--shower-left", `${Math.random() * 100}%`);
    item.style.setProperty("--shower-size", `${16 + Math.random() * 12}px`);
    item.style.setProperty("--shower-duration", `${duration}s`);
    item.style.setProperty("--shower-drift", `${Math.random() * 150 - 75}px`);
    item.style.setProperty("--shower-rotate", `${Math.random() * 360 - 180}deg`);
    layer.appendChild(item);
    setTimeout(() => item.remove(), duration * 1000);
  }, 450);
}

function setSplitHeading(element, firstLine, emphasizedLine) {
  element.replaceChildren(document.createTextNode(`${firstLine} `));
  const emphasis = document.createElement("em");
  emphasis.textContent = emphasizedLine;
  element.appendChild(emphasis);
}

function applyImageCrop(image, value) {
  const crop = value || {};
  const x = Number.isFinite(Number(crop.x)) ? Math.max(0, Math.min(100, Number(crop.x))) : 50;
  const y = Number.isFinite(Number(crop.y)) ? Math.max(0, Math.min(100, Number(crop.y))) : 50;
  const zoom = Number.isFinite(Number(crop.zoom)) ? Math.max(1, Math.min(3, Number(crop.zoom))) : 1;
  image.style.objectPosition = `${x}% ${y}%`;
  image.style.transform = `translate(${(50 - x) * (zoom - 1)}%, ${(50 - y) * (zoom - 1)}%) scale(${zoom})`;
}

async function applySiteContent(content) {
  photoObjectUrls.forEach(url => URL.revokeObjectURL(url));
  photoObjectUrls = [];
  carouselObjectUrls.forEach(url => URL.revokeObjectURL(url));
  carouselObjectUrls = [];
  siteContent = content;
  quiz = content.quiz;
  musicStart = Math.max(0, Number(content.musicStart) || 0);
  musicEnd = Math.max(0, Number(content.musicEnd) || 0);
  document.querySelector(".welcome-card .eyebrow").textContent = content.welcomeEyebrow;
  const welcomeHeading = document.querySelector(".hero-title");
  welcomeHeading.replaceChildren(document.createTextNode(content.welcomeTitle));
  welcomeHeading.appendChild(document.createElement("br"));
  const welcomeEmphasis = document.createElement("em");
  welcomeEmphasis.textContent = content.welcomeSubtitle;
  welcomeHeading.appendChild(welcomeEmphasis);
  document.querySelector(".hero-copy").textContent = content.welcomeCopy;
  const memoryCards = [...document.querySelectorAll(".memory-card")];
  for (let index = 0; index < memoryCards.length; index++) {
    const card = memoryCards[index];
    const photo = content.photos[index];
    if (!photo) continue;
    card.dataset.title = photo.title;
    card.dataset.caption = photo.note;
    card.querySelector(".memory-caption").textContent = photo.caption;
    const image = card.querySelector("img");
    const photoWrap = card.querySelector(".photo-wrap");
    image.alt = photo.title;
    applyImageCrop(image, photo.crop);
    const savedPhoto = await BirthdayWorldStore.getMedia(`photo-${index + 1}`);
    const defaultPhoto = BirthdayWorldStore.DEFAULT_CONTENT.photos[index];
    if (savedPhoto) {
      const url = URL.createObjectURL(savedPhoto.blob);
      photoObjectUrls.push(url);
      image.src = url;
      image.style.display = "";
      photoWrap.classList.remove("photo-placeholder");
    } else if (photo.src || (defaultPhoto && defaultPhoto.src)) {
      image.src = photo.src || defaultPhoto.src;
      image.style.display = "";
      photoWrap.classList.remove("photo-placeholder");
    } else {
      image.removeAttribute("src");
      image.style.display = "none";
      photoWrap.classList.add("photo-placeholder");
    }
  }
  await renderFlashback(memoryCards, content);
  document.getElementById("quizQuestion").textContent = content.quizIntro;
  if (quizIndex !== -1) {
    quizIndex = -1;
    document.getElementById("quizFeedback").textContent = "";
    clearQuizSticker();
    document.getElementById("quizAnswers").innerHTML = '<button class="answer-button" data-answer="start">Let\'s go!</button>';
    document.querySelector('[data-answer="start"]').addEventListener("click", resetQuiz);
  }
  const mischiefCard = document.querySelector(".mischief-card");
  mischiefCard.querySelector("h3 + p").textContent = content.birthdayQuestion;
  document.getElementById("yesButton").textContent = content.yesLabel;
  document.getElementById("noButton").textContent = content.noLabel;
  document.getElementById("giftTitle").textContent = content.giftTitle;
  document.getElementById("giftIntro").textContent = content.giftIntro;
  const giftButton = document.getElementById("giftButton");
  giftButton.setAttribute("aria-label", `Open ${content.giftTitle}`);
  giftButton.innerHTML = '🎀<span>Tap to open</span>';
  setSplitHeading(document.querySelector(".final-note h2"), content.finalTitle, content.finalEmphasis);
  document.querySelector(".final-note > p:not(.eyebrow):not(.signature)").textContent = content.finalMessage;
  document.querySelector(".final-note .signature").textContent = content.signature;

  const savedMusic = await BirthdayWorldStore.getMedia("birthday-music");
  const nextMusicSource = savedMusic
    ? URL.createObjectURL(savedMusic.blob)
    : content.musicSrc || BirthdayWorldStore.DEFAULT_CONTENT.musicSrc;
  const nextMusicUrl = new URL(nextMusicSource, document.baseURI).href;
  const sourceChanged = music.src !== nextMusicUrl;
  const resumeMusic = musicShouldPlay;
  if (sourceChanged) {
    musicSourceVersion++;
    music.pause();
  }
  if (musicObjectUrl) URL.revokeObjectURL(musicObjectUrl);
  musicObjectUrl = savedMusic ? nextMusicSource : null;

  const syncMusicStart = () => {
    if (!Number.isFinite(music.duration) || music.duration <= 0) return;
    musicStart = Math.min(musicStart, Math.max(0, music.duration - 0.1));
    if (music.currentTime < musicStart || music.currentTime >= getMusicEnd()) {
      music.currentTime = musicStart;
    }
  };
  if (sourceChanged) {
    music.addEventListener("loadedmetadata", syncMusicStart, { once: true });
    music.src = nextMusicSource;
    music.load();
  } else if (music.readyState >= HTMLMediaElement.HAVE_METADATA) {
    syncMusicStart();
  } else {
    music.addEventListener("loadedmetadata", syncMusicStart, { once: true });
  }
  if (sourceChanged && resumeMusic) startMusic();
}

function getMusicEnd() {
  if (!Number.isFinite(music.duration) || music.duration <= 0) return 0;
  return musicEnd > musicStart ? Math.min(musicEnd, music.duration) : music.duration;
}

function clearQuizSticker() {
  quizStickerRequest++;
  const sticker = document.getElementById("quizSticker");
  const image = document.getElementById("quizStickerImage");
  sticker.hidden = true;
  image.removeAttribute("src");
  image.hidden = true;
  document.getElementById("quizStickerDefault").hidden = false;
  if (quizStickerObjectUrl) {
    URL.revokeObjectURL(quizStickerObjectUrl);
    quizStickerObjectUrl = null;
  }
}

async function showQuizSticker(correct) {
  const request = ++quizStickerRequest;
  const sticker = document.getElementById("quizSticker");
  const image = document.getElementById("quizStickerImage");
  const fallback = document.getElementById("quizStickerDefault");
  const mediaId = correct ? "quiz-correct-sticker" : "quiz-wrong-sticker";
  fallback.textContent = correct ? "✨" : "🙈";
  fallback.hidden = false;
  image.hidden = true;
  sticker.hidden = false;
  try {
    const saved = await BirthdayWorldStore.getMedia(mediaId);
    if (request !== quizStickerRequest || !saved) return;
    if (quizStickerObjectUrl) URL.revokeObjectURL(quizStickerObjectUrl);
    quizStickerObjectUrl = URL.createObjectURL(saved.blob);
    image.src = quizStickerObjectUrl;
    image.alt = correct ? "Correct answer sticker" : "Wrong answer sticker";
    image.hidden = false;
    fallback.hidden = true;
  } catch (error) {
    console.error("Could not load the quiz answer sticker.", error);
  }
}

function makeFlashbackSlide(item, index, isDuplicate) {
  const slide = document.createElement("article");
  slide.className = "flashback-slide";
  if (isDuplicate) slide.setAttribute("aria-hidden", "true");

  const photo = document.createElement("div");
  photo.className = "flashback-photo";
  const placeholder = document.createElement("span");
  placeholder.className = "flashback-photo-placeholder";
  placeholder.textContent = "♡";
  const image = document.createElement("img");
  image.alt = isDuplicate ? "" : item.title;
  image.loading = "lazy";
  applyImageCrop(image, item.crop);
  image.addEventListener("load", () => { placeholder.hidden = true; });
  image.addEventListener("error", () => {
    image.hidden = true;
    placeholder.hidden = false;
  });
  if (item.src) image.src = item.src;
  else image.hidden = true;
  photo.append(image, placeholder);

  const label = document.createElement("div");
  label.className = "flashback-label";
  const title = document.createElement("strong");
  title.textContent = item.title;
  const count = document.createElement("span");
  count.textContent = `MEMORY ${String(index + 1).padStart(2, "0")}`;
  label.append(title, count);
  slide.append(photo, label);
  return slide;
}

async function renderFlashback(memoryCards, content) {
  const track = document.getElementById("flashbackTrack");
  const counter = document.getElementById("flashbackCounter");
  const customPhotos = await BirthdayWorldStore.listMedia("carousel-");
  let items;

  if (customPhotos.length) {
    items = customPhotos.map((photo, index) => {
      const src = URL.createObjectURL(photo.blob);
      carouselObjectUrls.push(src);
      return { src, title: photo.name || `Memory ${index + 1}`, crop: content.carouselCrops && content.carouselCrops[photo.id] };
    });
  } else {
    items = [];
    for (const [index, card] of memoryCards.entries()) {
      const photo = await BirthdayWorldStore.getMedia(`photo-${index + 1}`);
      const defaultPhoto = BirthdayWorldStore.DEFAULT_CONTENT.photos[index];
      let src = content.photos[index].src || (defaultPhoto && defaultPhoto.src) || "";
      if (photo) {
        src = URL.createObjectURL(photo.blob);
        carouselObjectUrls.push(src);
      }
      items.push({ src, title: content.photos[index].title, crop: content.photos[index].crop });
    }
  }

  track.replaceChildren();
  track.style.setProperty("--roll-duration", `${Number(content.carouselSpeed) || 12}s`);
  track.classList.toggle("is-static", items.length < 2);
  counter.textContent = `${items.length} little moment${items.length === 1 ? "" : "s"} on repeat ♡`;
  items.forEach((item, index) => track.appendChild(makeFlashbackSlide(item, index, false)));
  if (items.length > 1) {
    items.forEach((item, index) => track.appendChild(makeFlashbackSlide(item, index, true)));
  }
}

function showStorageWarning(error) {
  console.error("Birthday World could not load browser-local admin content.", error);
  let warning = document.querySelector(".site-storage-warning");
  if (!warning) {
    warning = document.createElement("p");
    warning.className = "site-storage-warning";
    warning.setAttribute("role", "status");
    warning.setAttribute("aria-live", "polite");
    warning.textContent = "Saved admin changes could not load in this browser. The default birthday site is still available.";
    document.body.appendChild(warning);
  }
}

async function refreshSiteContent() {
  try {
    await applySiteContent(await BirthdayWorldStore.getContent());
  } catch (error) {
    showStorageWarning(error);
  }
}

function updateMusicButton(isPlaying, unavailable = false) {
  const label = unavailable ? "Music unavailable" : isPlaying ? "Music on" : "Music off";
  musicToggle.querySelector("span").textContent = label;
  musicToggle.setAttribute("aria-label", unavailable ? "Background music could not be loaded" : isPlaying ? "Turn music off" : "Turn music on");
  musicToggle.setAttribute("aria-pressed", String(isPlaying));
}

function showPage(id) {
  if (id !== "specials") resetYesButtonPosition();
  pages.forEach(page => page.classList.toggle("active", page.id === id));
  if (id === "welcome") startBirthdayShower();
  else stopBirthdayShower();
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (id === "fun") burstConfetti(18);
  if (id === "specials") burstConfetti(18);
  if (id === "finale") burstConfetti(26);
}

document.querySelectorAll("[data-go]").forEach(button => {
  button.addEventListener("click", () => {
    showPage(button.dataset.go);
    if (music.paused && !musicShouldPlay) startMusic();
  });
});

async function startMusic() {
  musicShouldPlay = true;
  const sourceVersion = musicSourceVersion;
  const attemptedSource = music.src;
  try {
    await music.play();
    if (sourceVersion !== musicSourceVersion) return;
    updateMusicButton(true);
  } catch (error) {
    if (sourceVersion !== musicSourceVersion || attemptedSource !== music.src) return;
    if (error && error.name === "NotAllowedError") {
      musicShouldPlay = false;
      updateMusicButton(false);
      return;
    }
    if (musicObjectUrl) {
      console.error("Could not play the browser-saved song; trying the bundled default.", error);
      music.pause();
      URL.revokeObjectURL(musicObjectUrl);
      musicObjectUrl = null;
      musicSourceVersion++;
      music.src = BirthdayWorldStore.DEFAULT_CONTENT.musicSrc;
      music.load();
      await startMusic();
      return;
    }
    musicShouldPlay = false;
    console.error("Could not play the background song.", error);
    updateMusicButton(false, true);
  }
}

function startMusicOnFirstInteraction(event) {
  document.removeEventListener("pointerdown", startMusicOnFirstInteraction);
  document.removeEventListener("keydown", startMusicOnFirstInteraction);
  if (event.target instanceof Element && event.target.closest("#musicToggle")) return;
  if (music.paused && !musicShouldPlay) startMusic();
}
document.addEventListener("pointerdown", startMusicOnFirstInteraction, { once: true, passive: true });
document.addEventListener("keydown", startMusicOnFirstInteraction, { once: true });

musicToggle.addEventListener("click", async () => {
  if (music.paused) await startMusic();
  else {
    musicShouldPlay = false;
    music.pause();
    updateMusicButton(false);
  }
});
music.addEventListener("pause", () => updateMusicButton(false));
music.addEventListener("play", () => updateMusicButton(true));
music.addEventListener("timeupdate", () => {
  const end = getMusicEnd();
  if (end > musicStart && music.currentTime >= end - 0.05) music.currentTime = musicStart;
});
music.addEventListener("ended", () => {
  if (!musicShouldPlay) return;
  music.currentTime = musicStart;
  startMusic();
});

// Memory photo modal
const modal = document.getElementById("photoModal");
const modalImage = document.getElementById("modalImage");
const modalCloseButton = modal.querySelector(".modal-close");
let previousFocus = null;
document.querySelectorAll(".memory-card img").forEach(image => {
  image.addEventListener("error", () => image.parentElement.classList.add("photo-placeholder"));
});
document.querySelectorAll(".memory-card").forEach(card => {
  card.addEventListener("click", () => {
    previousFocus = card;
    const image = card.querySelector("img");
    const photoWrap = card.querySelector(".photo-wrap");
    if (image.getAttribute("src") && !photoWrap.classList.contains("photo-placeholder")) {
      modalImage.src = image.src;
      modalImage.style.objectPosition = image.style.objectPosition || "center 60%";
      modalImage.style.transform = image.style.transform;
      modalImage.style.display = "block";
    } else {
      modalImage.removeAttribute("src");
      modalImage.style.display = "none";
    }
    document.getElementById("modalTitle").textContent = card.dataset.title;
    document.getElementById("modalCaption").textContent = card.dataset.caption;
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    modalCloseButton.focus();
  });
});
function closeModal() {
  if (!modal.classList.contains("open")) return;
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
  modalImage.style.display = "block";
  modalImage.style.objectPosition = "";
  modalImage.style.transform = "";
  modalImage.removeAttribute("src");
  if (previousFocus) previousFocus.focus();
}
document.querySelectorAll("[data-close-modal]").forEach(el => el.addEventListener("click", closeModal));
document.addEventListener("keydown", e => {
  if (!modal.classList.contains("open")) return;
  if (e.key === "Escape") closeModal();
  if (e.key === "Tab") {
    e.preventDefault();
    modalCloseButton.focus();
  }
});

// Catch the hearts mini-game
const heartField = document.getElementById("heartField");
const scoreDisplay = document.getElementById("heartScore");
const heartMessage = document.getElementById("heartMessage");
const giftPromptModal = document.getElementById("giftPromptModal");
const openBirthdayGiftButton = document.getElementById("openBirthdayGift");
let score = 0;
let heartTimer = null;
function openGiftPrompt() {
  giftPromptModal.classList.add("open");
  giftPromptModal.setAttribute("aria-hidden", "false");
  openBirthdayGiftButton.focus();
}
function closeGiftPrompt() {
  if (!giftPromptModal.classList.contains("open")) return;
  giftPromptModal.classList.remove("open");
  giftPromptModal.setAttribute("aria-hidden", "true");
  document.getElementById("startHearts").focus();
}
giftPromptModal.querySelectorAll("[data-close-gift-prompt]").forEach(element => {
  element.addEventListener("click", closeGiftPrompt);
});
openBirthdayGiftButton.addEventListener("click", () => {
  closeGiftPrompt();
  showPage("specials");
  document.getElementById("giftButton").click();
});
document.addEventListener("keydown", event => {
  if (!giftPromptModal.classList.contains("open")) return;
  if (event.key === "Escape") closeGiftPrompt();
  if (event.key === "Tab") {
    event.preventDefault();
    openBirthdayGiftButton.focus();
  }
});
function spawnHeart() {
  heartField.querySelector(".game-instruction")?.remove();
  const heart = document.createElement("button");
  heart.className = "catch-heart";
  heart.type = "button";
  heart.textContent = ["♡", "♥", "💗"][Math.floor(Math.random() * 3)];
  heart.style.left = `${5 + Math.random() * 82}%`;
  heart.style.top = `${8 + Math.random() * 58}%`;
  heart.setAttribute("aria-label", "Catch heart");
  heart.addEventListener("click", () => {
    score++;
    scoreDisplay.textContent = score;
    heart.remove();
    if (score >= 10) {
      clearInterval(heartTimer);
      heartMessage.textContent = "You collected 10 hearts! Here's an unlimited supply of love. ♡";
      burstConfetti(45);
      openGiftPrompt();
    } else if (!heartField.querySelector(".catch-heart")) spawnHeart();
  });
  heartField.appendChild(heart);
}
document.getElementById("startHearts").addEventListener("click", () => {
  clearInterval(heartTimer);
  score = 0;
  scoreDisplay.textContent = score;
  heartMessage.textContent = "Go go go!";
  heartField.innerHTML = "";
  spawnHeart();
  heartTimer = setInterval(() => {
    if (!heartField.querySelector(".catch-heart") && score < 10) spawnHeart();
  }, 850);
});

// Editable quiz: replace these sample questions/answers with your real inside jokes.
function renderQuiz() {
  clearQuizSticker();
  const q = quiz[quizIndex];
  document.getElementById("quizQuestion").textContent = q.q;
  const answers = document.getElementById("quizAnswers");
  answers.innerHTML = "";
  q.a.forEach((answer, i) => {
    const btn = document.createElement("button");
    btn.className = "answer-button";
    btn.textContent = answer;
    btn.addEventListener("click", () => {
      const isCorrect = i === q.correct;
      document.getElementById("quizFeedback").textContent = isCorrect ? q.yes : q.no;
      showQuizSticker(isCorrect);
      if (isCorrect) {
        answers.querySelectorAll("button").forEach(answerButton => { answerButton.disabled = true; });
        setTimeout(() => {
          quizIndex++;
          if (quizIndex < quiz.length) renderQuiz();
          else {
            document.getElementById("quizQuestion").textContent = siteContent.quizComplete;
            answers.innerHTML = '<button class="answer-button" id="quizAgain">Play again</button>';
            document.getElementById("quizAgain").addEventListener("click", resetQuiz);
            burstConfetti(22);
          }
        }, 950);
      }
    });
    answers.appendChild(btn);
  });
}
function resetQuiz() {
  quizIndex = 0;
  document.getElementById("quizFeedback").textContent = "";
  clearQuizSticker();
  renderQuiz();
}
document.querySelector('[data-answer="start"]').addEventListener("click", resetQuiz);

// Playful yes/no
const noButton = document.getElementById("noButton");
const yesButton = document.getElementById("yesButton");
let yesButtonPlaceholder = null;
let yesButtonEscaping = false;
function moveYesButtonAway(event) {
  if (!yesButtonEscaping) {
    yesButtonPlaceholder = document.createElement("span");
    yesButtonPlaceholder.className = "yes-button-placeholder";
    yesButtonPlaceholder.style.display = "inline-block";
    yesButtonPlaceholder.style.width = `${yesButton.offsetWidth}px`;
    yesButtonPlaceholder.style.height = `${yesButton.offsetHeight}px`;
    yesButton.parentElement.insertBefore(yesButtonPlaceholder, yesButton);
    document.body.appendChild(yesButton);
    yesButton.style.position = "fixed";
    yesButton.style.zIndex = "30";
    yesButton.style.margin = "0";
    yesButton.style.transition = "left .12s ease, top .12s ease";
    yesButtonEscaping = true;
  }

  const width = yesButton.offsetWidth;
  const height = yesButton.offsetHeight;
  const maxX = Math.max(12, window.innerWidth - width - 12);
  const maxY = Math.max(12, window.innerHeight - height - 12);
  const noRect = noButton.getBoundingClientRect();
  let destination = { x: 12, y: 12 };
  let found = false;
  for (let attempt = 0; attempt < 40; attempt++) {
    const candidate = {
      x: 12 + Math.random() * (maxX - 12),
      y: 12 + Math.random() * (maxY - 12)
    };
    const avoidsNo = candidate.x + width < noRect.left - 12
      || candidate.x > noRect.right + 12
      || candidate.y + height < noRect.top - 12
      || candidate.y > noRect.bottom + 12;
    const closestX = Math.max(candidate.x, Math.min(event.clientX, candidate.x + width));
    const closestY = Math.max(candidate.y, Math.min(event.clientY, candidate.y + height));
    const farFromPointer = Math.hypot(closestX - event.clientX, closestY - event.clientY) > 150;
    if (avoidsNo && farFromPointer) {
      destination = candidate;
      found = true;
      break;
    }
  }
  if (!found) {
    const corners = [
      { x: 12, y: 12 },
      { x: maxX, y: 12 },
      { x: 12, y: maxY },
      { x: maxX, y: maxY }
    ];
    destination = corners.reduce((farthest, corner) => {
      const score = Math.hypot(corner.x - event.clientX, corner.y - event.clientY);
      return score > Math.hypot(farthest.x - event.clientX, farthest.y - event.clientY) ? corner : farthest;
    });
  }
  yesButton.style.left = `${destination.x}px`;
  yesButton.style.top = `${destination.y}px`;
}

function resetYesButtonPosition() {
  if (!yesButtonEscaping) return;
  yesButtonPlaceholder.parentElement.insertBefore(yesButton, yesButtonPlaceholder);
  yesButtonPlaceholder.remove();
  yesButtonPlaceholder = null;
  yesButton.removeAttribute("style");
  yesButtonEscaping = false;
}
yesButton.addEventListener("pointerenter", moveYesButtonAway);
yesButton.addEventListener("click", event => {
  event.preventDefault();
  event.stopPropagation();
  moveYesButtonAway(event);
});
document.addEventListener("pointermove", event => {
  if (!yesButtonEscaping) return;
  const rect = yesButton.getBoundingClientRect();
  const closestX = Math.max(rect.left, Math.min(event.clientX, rect.right));
  const closestY = Math.max(rect.top, Math.min(event.clientY, rect.bottom));
  if (Math.hypot(closestX - event.clientX, closestY - event.clientY) < 120) moveYesButtonAway(event);
});
noButton.addEventListener("click", () => {
  document.getElementById("choiceMessage").textContent = "You chose Nope! ♡";
});

// Gift surprise
document.getElementById("giftButton").addEventListener("click", () => {
  document.getElementById("giftMessage").textContent = siteContent.giftMessage;
  document.getElementById("giftButton").textContent = "💝";
  burstConfetti(35);
});

function burstConfetti(count = 25) {
  const layer = document.getElementById("confettiLayer");
  const pieces = ["♡", "✦", "✿", "💗"];
  for (let i = 0; i < count; i++) {
    const piece = document.createElement("span");
    piece.className = "confetti";
    piece.textContent = pieces[Math.floor(Math.random() * pieces.length)];
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.animationDelay = `${Math.random() * .7}s`;
    piece.style.fontSize = `${12 + Math.random() * 16}px`;
    layer.appendChild(piece);
    setTimeout(() => piece.remove(), 3600);
  }
}

document.getElementById("replayButton").addEventListener("click", () => {
  score = 0;
  scoreDisplay.textContent = "0";
  heartMessage.textContent = "";
  clearInterval(heartTimer);
  document.getElementById("quizQuestion").textContent = siteContent.quizIntro;
  document.getElementById("quizAnswers").innerHTML = '<button class="answer-button" data-answer="start">Let\'s go!</button>';
  document.querySelector('[data-answer="start"]').addEventListener("click", resetQuiz);
  document.getElementById("quizFeedback").textContent = "";
  document.getElementById("choiceMessage").textContent = "";
  document.getElementById("giftMessage").textContent = "";
  document.getElementById("giftButton").innerHTML = '🎀<span>Tap to open</span>';
  noButton.style.left = "0px";
  noButton.style.top = "0px";
  showPage("welcome");
});

startBirthdayShower();
refreshSiteContent();
BirthdayWorldStore.subscribe(refreshSiteContent);
