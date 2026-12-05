const authPanel = document.getElementById("authPanel");
const editorPanel = document.getElementById("editorPanel");
const authForm = document.getElementById("authForm");
const contentForm = document.getElementById("contentForm");
const authStatus = document.getElementById("authStatus");
const saveStatus = document.getElementById("saveStatus");
const credentialKey = "birthday-world-admin-credentials-v1";
const defaultContent = BirthdayWorldStore.DEFAULT_CONTENT;
let authMode = "setup";
let content = null;
let previewUrls = [];
let carouselPreviewUrls = [];
let quizStickerPreviewUrls = [];

function setAuthMode(mode) {
  authMode = mode;
  const isSetup = mode === "setup";
  document.getElementById("authTitle").textContent = isSetup ? "Create your admin access" : "Welcome back";
  document.getElementById("authIntro").textContent = isSetup
    ? "Choose an admin ID and password for this browser."
    : "Enter your admin ID and password to manage your birthday site.";
  document.getElementById("authSubmit").textContent = isSetup ? "Create admin access" : "Open admin studio";
  document.getElementById("adminPassword").autocomplete = isSetup ? "new-password" : "current-password";
  document.getElementById("resetLoginButton").hidden = isSetup;
}

function showEditor() {
  authPanel.hidden = true;
  editorPanel.hidden = false;
}

function showAuth() {
  editorPanel.hidden = true;
  authPanel.hidden = false;
  authForm.reset();
  authStatus.textContent = "";
}

function digestPassword(password, salt) {
  if (!window.crypto || !crypto.subtle) {
    return Promise.reject(new Error("Admin setup needs a secure browser context. Open this site through Live Server or HTTPS."));
  }
  return crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}:${password}`))
    .then(hash => Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join(""));
}

function createSalt() {
  const values = new Uint8Array(16);
  crypto.getRandomValues(values);
  return Array.from(values, byte => byte.toString(16).padStart(2, "0")).join("");
}

function addField(parent, title, type, value, name, required) {
  const label = document.createElement("label");
  label.textContent = title;
  const input = document.createElement(type === "textarea" ? "textarea" : "input");
  if (type !== "textarea") input.type = type;
  input.name = name;
  input.value = value || "";
  if (required) input.required = true;
  label.appendChild(input);
  parent.appendChild(label);
  return input;
}

function setImagePreview(image, placeholder, src) {
  if (!src) {
    image.onload = null;
    image.onerror = null;
    image.removeAttribute("src");
    image.hidden = true;
    placeholder.hidden = false;
    return;
  }
  image.onload = () => {
    image.hidden = false;
    placeholder.hidden = true;
  };
  image.onerror = () => {
    image.hidden = true;
    placeholder.hidden = false;
  };
  image.src = src;
}

function getCrop(value) {
  const crop = value || {};
  return {
    x: Number.isFinite(Number(crop.x)) ? Math.max(0, Math.min(100, Number(crop.x))) : 50,
    y: Number.isFinite(Number(crop.y)) ? Math.max(0, Math.min(100, Number(crop.y))) : 50,
    zoom: Number.isFinite(Number(crop.zoom)) ? Math.max(1, Math.min(3, Number(crop.zoom))) : 1
  };
}

function applyImageCrop(image, cropValue) {
  const crop = getCrop(cropValue);
  const offsetX = (50 - crop.x) * (crop.zoom - 1);
  const offsetY = (50 - crop.y) * (crop.zoom - 1);
  image.style.objectPosition = `${crop.x}% ${crop.y}%`;
  image.style.transform = `translate(${offsetX}%, ${offsetY}%) scale(${crop.zoom})`;
}

function createCropControls(image, cropValue, preview, label) {
  let crop = getCrop(cropValue);
  const controls = document.createElement("div");
  controls.className = "crop-controls";
  const hint = document.createElement("span");
  hint.className = "crop-hint";
  hint.textContent = "Zoom in, then drag to reposition";
  const horizontalLabel = document.createElement("label");
  horizontalLabel.className = "crop-zoom";
  horizontalLabel.textContent = "Horizontal";
  const horizontal = document.createElement("input");
  horizontal.type = "range";
  horizontal.min = "0";
  horizontal.max = "100";
  horizontal.step = "1";
  horizontal.setAttribute("aria-label", `${label} horizontal framing`);
  horizontalLabel.appendChild(horizontal);
  const verticalLabel = document.createElement("label");
  verticalLabel.className = "crop-zoom";
  verticalLabel.textContent = "Vertical";
  const vertical = document.createElement("input");
  vertical.type = "range";
  vertical.min = "0";
  vertical.max = "100";
  vertical.step = "1";
  vertical.setAttribute("aria-label", `${label} vertical framing`);
  verticalLabel.appendChild(vertical);
  const zoomLabel = document.createElement("label");
  zoomLabel.className = "crop-zoom";
  zoomLabel.textContent = "Zoom";
  const zoom = document.createElement("input");
  zoom.type = "range";
  zoom.min = "1";
  zoom.max = "3";
  zoom.step = "0.01";
  zoom.setAttribute("aria-label", `${label} zoom`);
  zoomLabel.appendChild(zoom);
  controls.append(hint, horizontalLabel, verticalLabel, zoomLabel);

  function update() {
    applyImageCrop(image, crop);
    horizontal.value = String(crop.x);
    vertical.value = String(crop.y);
    zoom.value = String(crop.zoom);
    if (preview) preview(crop);
  }

  horizontal.addEventListener("input", () => {
    crop.x = Number(horizontal.value);
    update();
  });
  vertical.addEventListener("input", () => {
    crop.y = Number(vertical.value);
    update();
  });
  zoom.addEventListener("input", () => {
    crop.zoom = Number(zoom.value);
    update();
  });
  let pointer = null;
  const stopDrag = event => {
    if (pointer === null || event.pointerId !== pointer.id) return;
    pointer = null;
    if (preview) preview(crop, true);
  };
  image.parentElement.addEventListener("pointerdown", event => {
    if (event.button !== 0 || crop.zoom <= 1) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    image.parentElement.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  image.parentElement.addEventListener("pointermove", event => {
    if (!pointer || event.pointerId !== pointer.id) return;
    const bounds = image.parentElement.getBoundingClientRect();
    const zoomFactor = crop.zoom - 1;
    if (zoomFactor <= 0 || !bounds.width || !bounds.height) return;
    crop.x = Math.max(0, Math.min(100, crop.x - ((event.clientX - pointer.x) / bounds.width * 100) / zoomFactor));
    crop.y = Math.max(0, Math.min(100, crop.y - ((event.clientY - pointer.y) / bounds.height * 100) / zoomFactor));
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    update();
  });
  image.parentElement.addEventListener("pointerup", stopDrag);
  image.parentElement.addEventListener("pointercancel", stopDrag);
  image.parentElement.addEventListener("lostpointercapture", stopDrag);
  update();
  return {
    element: controls,
    getCrop: () => ({ x: crop.x, y: crop.y, zoom: crop.zoom }),
    setCrop: value => {
      crop = getCrop(value);
      update();
    }
  };
}

async function buildPhotoEditors() {
  const container = document.getElementById("photoEditors");
  container.replaceChildren();
  previewUrls.forEach(url => URL.revokeObjectURL(url));
  previewUrls = [];
  for (let index = 0; index < 4; index++) {
    const photo = content.photos[index] || defaultContent.photos[index];
    const hostedPhoto = photo.src || defaultContent.photos[index].src;
    const card = document.createElement("article");
    card.className = "photo-editor";
    card.dataset.photoIndex = String(index);

    const previewWrap = document.createElement("div");
    previewWrap.className = "photo-preview-wrap";
    const image = document.createElement("img");
    image.className = "photo-preview";
    image.alt = `Preview of memory photo ${index + 1}`;
    image.hidden = true;
    image.draggable = false;
    const placeholder = document.createElement("span");
    placeholder.className = "photo-preview-placeholder";
    placeholder.textContent = "♡";
    previewWrap.append(image, placeholder);
    card.appendChild(previewWrap);

    const fields = document.createElement("div");
    fields.className = "photo-fields";
    const cropControls = createCropControls(image, photo.crop, null, `Photo ${index + 1}`);
    card._cropControls = cropControls;
    fields.appendChild(cropControls.element);
    addField(fields, `Photo ${index + 1} title`, "text", photo.title, "title", true);
    addField(fields, "Card caption", "text", photo.caption, "caption", true);
    addField(fields, "Memory note shown when opened", "textarea", photo.note, "note", true);

    const pickerLabel = document.createElement("label");
    pickerLabel.className = "file-picker";
    pickerLabel.append("Choose photo");
    const picker = document.createElement("input");
    picker.type = "file";
    picker.accept = "image/*";
    pickerLabel.appendChild(picker);
    fields.appendChild(pickerLabel);

    const resetPhoto = document.createElement("button");
    resetPhoto.type = "button";
    resetPhoto.className = "text-button";
    resetPhoto.textContent = "Remove saved photo";
    fields.appendChild(resetPhoto);
    card.appendChild(fields);
    container.appendChild(card);

    const savedMedia = await BirthdayWorldStore.getMedia(`photo-${index + 1}`);
    const initialUrl = savedMedia ? URL.createObjectURL(savedMedia.blob) : hostedPhoto;
    if (savedMedia) previewUrls.push(initialUrl);
    setImagePreview(image, placeholder, initialUrl);

    picker.addEventListener("change", async () => {
      const file = picker.files && picker.files[0];
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        saveStatus.textContent = "Choose an image file for a memory photo.";
        picker.value = "";
        return;
      }
      if (file.size > 12 * 1024 * 1024) {
        saveStatus.textContent = "This photo is larger than 12 MB. Choose a smaller image for browser-local storage.";
        picker.value = "";
        return;
      }
      try {
        await BirthdayWorldStore.saveMedia(`photo-${index + 1}`, file, file.name);
        const url = URL.createObjectURL(file);
        previewUrls.push(url);
        setImagePreview(image, placeholder, url);
        saveStatus.textContent = `Photo ${index + 1} saved in this browser. Save text changes when ready.`;
      } catch (error) {
        saveStatus.textContent = `Could not save photo: ${error.message}`;
      }
      picker.value = "";
    });

    resetPhoto.addEventListener("click", async () => {
      try {
        await BirthdayWorldStore.removeMedia(`photo-${index + 1}`);
        setImagePreview(image, placeholder, hostedPhoto);
        saveStatus.textContent = `Photo ${index + 1} removed. The bundled default is showing.`;
      } catch (error) {
        saveStatus.textContent = `Could not remove photo: ${error.message}`;
      }
    });
  }
}

function createQuizEditor(question, index) {
  const card = document.createElement("article");
  card.className = "quiz-editor";
  const heading = document.createElement("div");
  heading.className = "quiz-editor-head";
  const title = document.createElement("h3");
  title.textContent = `Question ${index + 1}`;
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "text-button";
  remove.textContent = "Remove question";
  remove.addEventListener("click", () => {
    card.remove();
    renumberQuizEditors();
  });
  heading.append(title, remove);
  card.appendChild(heading);

  const fields = document.createElement("div");
  fields.className = "quiz-editor-fields";
  addField(fields, "Question", "text", question.q, "question", true);
  question.a.forEach((answer, answerIndex) => {
    addField(fields, `Answer ${answerIndex + 1}`, "text", answer, `answer${answerIndex}`, true);
  });
  const correctLabel = document.createElement("label");
  correctLabel.textContent = "Correct answer";
  const select = document.createElement("select");
  select.name = "correct";
  question.a.forEach((answer, answerIndex) => {
    const option = document.createElement("option");
    option.value = String(answerIndex);
    option.textContent = `Answer ${answerIndex + 1}`;
    select.appendChild(option);
  });
  select.value = String(question.correct);
  correctLabel.appendChild(select);
  fields.appendChild(correctLabel);
  addField(fields, "Correct answer feedback", "text", question.yes, "yes", true);
  addField(fields, "Try-again feedback", "text", question.no, "no", true);
  card.appendChild(fields);
  return card;
}

function renumberQuizEditors() {
  document.querySelectorAll(".quiz-editor-head h3").forEach((heading, index) => {
    heading.textContent = `Question ${index + 1}`;
  });
}

function renderQuizEditors(questions) {
  const container = document.getElementById("quizEditors");
  container.replaceChildren();
  questions.forEach((question, index) => container.appendChild(createQuizEditor(question, index)));
}

function formatMediaTime(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

function configureMusicTrim(duration) {
  const start = document.getElementById("musicStart");
  const end = document.getElementById("musicEnd");
  const startValue = document.getElementById("musicStartValue");
  const endValue = document.getElementById("musicEndValue");
  const length = Number(duration);
  if (!Number.isFinite(length) || length <= 0) {
    start.disabled = true;
    end.disabled = true;
    return;
  }
  const max = Math.floor(length * 10) / 10;
  start.max = String(max);
  end.max = String(max);
  start.step = end.step = "0.1";
  start.disabled = false;
  end.disabled = false;
  const savedStart = Math.max(0, Math.min(max, Number(content.musicStart) || 0));
  const savedEnd = Number(content.musicEnd) > savedStart
    ? Math.max(savedStart, Math.min(max, Number(content.musicEnd)))
    : max;
  start.value = String(savedStart);
  end.value = String(savedEnd);

  function updateLabels() {
    startValue.textContent = formatMediaTime(start.value);
    endValue.textContent = formatMediaTime(end.value);
    document.getElementById("musicTrimSummary").textContent =
      `Selected length: ${formatMediaTime(Number(end.value) - Number(start.value))}`;
  }
  start.oninput = () => {
    const minGap = Math.min(0.1, max);
    if (Number(start.value) > Number(end.value) - minGap) {
      start.value = String(Math.max(0, Number(end.value) - minGap));
    }
    updateLabels();
  };
  end.oninput = () => {
    const minGap = Math.min(0.1, max);
    if (Number(end.value) < Number(start.value) + minGap) {
      end.value = String(Math.min(max, Number(start.value) + minGap));
    }
    updateLabels();
  };
  updateLabels();
}

async function loadMusicTrim(music) {
  const start = document.getElementById("musicStart");
  const end = document.getElementById("musicEnd");
  if (!music) {
    start.disabled = true;
    end.disabled = true;
    start.value = "0";
    end.value = "0";
    document.getElementById("musicStartValue").textContent = "0:00";
    document.getElementById("musicEndValue").textContent = "0:00";
    document.getElementById("musicTrimSummary").textContent = "";
    return;
  }
  const url = URL.createObjectURL(music.blob);
  const audio = new Audio();
  audio.preload = "metadata";
  audio.addEventListener("loadedmetadata", () => {
    configureMusicTrim(audio.duration);
    URL.revokeObjectURL(url);
  }, { once: true });
  audio.addEventListener("error", () => {
    start.disabled = true;
    end.disabled = true;
    URL.revokeObjectURL(url);
    saveStatus.textContent = "Could not read the uploaded song duration. Try uploading the MP3 again.";
  }, { once: true });
  audio.src = url;
  audio.load();
}

async function buildQuizStickerEditors() {
  quizStickerPreviewUrls.forEach(url => URL.revokeObjectURL(url));
  quizStickerPreviewUrls = [];
  const stickers = [
    { type: "correct", title: "Correct-answer sticker", mediaId: "quiz-correct-sticker", fallback: "✨" },
    { type: "wrong", title: "Wrong-answer sticker (used for all incorrect answers)", mediaId: "quiz-wrong-sticker", fallback: "🙈" }
  ];
  for (const sticker of stickers) {
    const container = document.getElementById(`${sticker.type}StickerEditor`);
    container.replaceChildren();
    const preview = document.createElement("div");
    preview.className = "quiz-sticker-preview";
    const image = document.createElement("img");
    image.alt = `${sticker.title} preview`;
    image.hidden = true;
    const placeholder = document.createElement("span");
    placeholder.textContent = sticker.fallback;
    preview.append(image, placeholder);

    const fields = document.createElement("div");
    fields.className = "quiz-sticker-fields";
    const title = document.createElement("strong");
    title.textContent = sticker.title;
    const pickerLabel = document.createElement("label");
    pickerLabel.className = "file-picker";
    pickerLabel.append("Choose sticker");
    const picker = document.createElement("input");
    picker.type = "file";
    picker.accept = "image/*";
    pickerLabel.appendChild(picker);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "text-button";
    remove.textContent = "Use default sticker";
    fields.append(title, pickerLabel, remove);
    container.append(preview, fields);

    const saved = await BirthdayWorldStore.getMedia(sticker.mediaId);
    let previewUrl = null;
    function showSticker(blob) {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        previewUrl = null;
      }
      if (!blob) {
        image.removeAttribute("src");
        image.hidden = true;
        placeholder.hidden = false;
        remove.hidden = true;
        return;
      }
      previewUrl = URL.createObjectURL(blob);
      quizStickerPreviewUrls.push(previewUrl);
      image.src = previewUrl;
      image.hidden = false;
      placeholder.hidden = true;
      remove.hidden = false;
    }
    showSticker(saved && saved.blob);
    picker.addEventListener("change", async () => {
      const file = picker.files && picker.files[0];
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        saveStatus.textContent = "Choose an image file for the quiz sticker.";
        picker.value = "";
        return;
      }
      if (file.size > 12 * 1024 * 1024) {
        saveStatus.textContent = "This sticker is larger than 12 MB. Choose a smaller image.";
        picker.value = "";
        return;
      }
      try {
        await BirthdayWorldStore.saveMedia(sticker.mediaId, file, file.name);
        showSticker(file);
        saveStatus.textContent = `${sticker.title} saved in this browser.`;
      } catch (error) {
        saveStatus.textContent = `Could not save sticker: ${error.message}`;
      }
      picker.value = "";
    });
    remove.addEventListener("click", async () => {
      try {
        await BirthdayWorldStore.removeMedia(sticker.mediaId);
        showSticker(null);
        saveStatus.textContent = "Default sticker restored.";
      } catch (error) {
        saveStatus.textContent = `Could not remove sticker: ${error.message}`;
      }
    });
  }
}

function fillContentForm() {
  Object.keys(content).forEach(key => {
    if (key === "photos" || key === "quiz") return;
    const field = contentForm.elements.namedItem(key);
    if (!field) return;
    if (key === "carouselSpeed") {
      const options = [8, 14, 24];
      const storedSpeed = Number(content[key]) || 8;
      field.value = String(options.reduce((nearest, option) =>
        Math.abs(option - storedSpeed) < Math.abs(nearest - storedSpeed) ? option : nearest
      ));
      return;
    }
    field.value = content[key];
  });
}

async function loadEditor() {
  content = await BirthdayWorldStore.getContent();
  fillContentForm();
  await buildPhotoEditors();
  await buildCarouselEditors();
  renderQuizEditors(content.quiz);
  await buildQuizStickerEditors();
  const music = await BirthdayWorldStore.getMedia("birthday-music");
  document.getElementById("musicStatus").textContent = music
    ? `Saved song: ${music.name}`
    : "Using the bundled default song. Choose an MP3 to override it in this browser.";
  await loadMusicTrim(music);
  saveStatus.textContent = "";
}

async function buildCarouselEditors() {
  const container = document.getElementById("carouselEditors");
  container.replaceChildren();
  carouselPreviewUrls.forEach(url => URL.revokeObjectURL(url));
  carouselPreviewUrls = [];
  const images = await BirthdayWorldStore.listMedia("carousel-");
  document.getElementById("carouselStatus").textContent = images.length
    ? `${images.length} camera-roll photo${images.length === 1 ? "" : "s"} added.`
    : "Using the Page 2 memory photos.";
  images.forEach((image, index) => {
    const card = document.createElement("article");
    card.className = "carousel-edit-card";
    card.dataset.mediaId = image.id;
    const previewWrap = document.createElement("div");
    previewWrap.className = "carousel-preview-wrap";
    const preview = document.createElement("img");
    preview.className = "carousel-edit-preview";
    preview.src = URL.createObjectURL(image.blob);
    preview.alt = `Camera-roll photo ${index + 1}`;
    preview.draggable = false;
    carouselPreviewUrls.push(preview.src);
    previewWrap.appendChild(preview);
    const cropControls = createCropControls(preview, content.carouselCrops && content.carouselCrops[image.id], null, `Camera-roll photo ${index + 1}`);
    card._cropControls = cropControls;
    card.append(previewWrap, cropControls.element);
    const name = document.createElement("span");
    name.className = "carousel-edit-name";
    name.textContent = image.name || `Memory ${index + 1}`;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "text-button";
    remove.textContent = "Remove photo";
    remove.addEventListener("click", async () => {
      try {
        await BirthdayWorldStore.removeMedia(image.id);
        await buildCarouselEditors();
        saveStatus.textContent = "Camera-roll photo removed.";
      } catch (error) {
        saveStatus.textContent = `Could not remove photo: ${error.message}`;
      }
    });
    card.append(name, remove);
    container.appendChild(card);
  });
}

authForm.addEventListener("submit", async event => {
  event.preventDefault();
  authStatus.textContent = "";
  const id = document.getElementById("adminId").value.trim();
  const password = document.getElementById("adminPassword").value;
  try {
    const raw = localStorage.getItem(credentialKey);
    if (authMode === "setup") {
      if (id.length < 3) throw new Error("Admin ID must be at least 3 characters.");
      if (password.length < 8) throw new Error("Password must be at least 8 characters.");
      if (raw) throw new Error("Admin access already exists in this browser. Refresh and sign in instead.");
      const salt = createSalt();
      const hash = await digestPassword(password, salt);
      localStorage.setItem(credentialKey, JSON.stringify({ id: id.toLowerCase(), salt: salt, hash: hash }));
    } else {
      const credentials = raw && JSON.parse(raw);
      if (!credentials || credentials.id !== id.toLowerCase()) throw new Error("Admin ID or password is incorrect.");
      const hash = await digestPassword(password, credentials.salt);
      if (hash !== credentials.hash) throw new Error("Admin ID or password is incorrect.");
    }
    await loadEditor();
    showEditor();
  } catch (error) {
    authStatus.textContent = error.message || "Could not open admin studio.";
  }
});

document.getElementById("logoutButton").addEventListener("click", showAuth);

document.getElementById("resetLoginButton").addEventListener("click", () => {
  if (!window.confirm("Reset only the admin login for this browser? Your saved website edits, photos, and song will stay untouched.")) return;
  try {
    const storedCredentials = JSON.parse(localStorage.getItem(credentialKey) || "null");
    const savedId = document.getElementById("adminId").value.trim() || (storedCredentials && storedCredentials.id) || "";
    localStorage.removeItem(credentialKey);
    setAuthMode("setup");
    document.getElementById("adminId").value = savedId;
    document.getElementById("adminPassword").value = "";
    document.getElementById("authStatus").textContent = "Admin login reset. Your saved site content is unchanged. Choose a password and create access again.";
    document.getElementById("adminPassword").focus();
  } catch (error) {
    authStatus.textContent = `Could not reset admin access: ${error.message}`;
  }
});

contentForm.addEventListener("submit", async event => {
  event.preventDefault();
  saveStatus.textContent = "";
  const quiz = [];
  for (const [index, card] of Array.from(document.querySelectorAll(".quiz-editor")).entries()) {
    const value = name => card.querySelector(`[name="${name}"]`).value.trim();
    const answers = [value("answer0"), value("answer1"), value("answer2")];
    if (answers.some(answer => !answer)) {
      saveStatus.textContent = `Question ${index + 1} needs all three answers.`;
      return;
    }
    quiz.push({
      q: value("question"),
      a: answers,
      correct: Number(value("correct")),
      yes: value("yes"),
      no: value("no")
    });
  }
  if (quiz.length === 0) {
    saveStatus.textContent = "Add at least one quiz question.";
    return;
  }

  const updatedContent = {};
  for (const [key, value] of Object.entries(defaultContent)) {
    if (key === "photos" || key === "quiz" || key === "carouselCrops") continue;
    const field = contentForm.elements.namedItem(key);
    updatedContent[key] = field ? field.value.trim() : value;
  }
  updatedContent.musicStart = Number(document.getElementById("musicStart").value) || 0;
  updatedContent.musicEnd = Number(document.getElementById("musicEnd").value) || 0;
  updatedContent.photos = Array.from(document.querySelectorAll(".photo-editor"), card => ({
    title: card.querySelector('[name="title"]').value.trim(),
    caption: card.querySelector('[name="caption"]').value.trim(),
    note: card.querySelector('[name="note"]').value.trim(),
    crop: card._cropControls.getCrop()
  }));
  updatedContent.carouselCrops = Object.fromEntries(
    Array.from(document.querySelectorAll(".carousel-edit-card"), card => [card.dataset.mediaId, card._cropControls.getCrop()])
  );
  updatedContent.quiz = quiz;

  try {
    await BirthdayWorldStore.saveContent(updatedContent);
    content = updatedContent;
    saveStatus.textContent = "Saved. The birthday site is updated in this browser.";
  } catch (error) {
    saveStatus.textContent = `Could not save changes: ${error.message}`;
  }
});

document.getElementById("addQuestionButton").addEventListener("click", () => {
  const questions = Array.from(document.querySelectorAll(".quiz-editor"), card => ({
    q: "",
    a: ["", "", ""],
    correct: 0,
    yes: "That's right! ♡",
    no: "Try again! ✨"
  }));
  questions.push({ q: "", a: ["", "", ""], correct: 0, yes: "That's right! ♡", no: "Try again! ✨" });
  renderQuizEditors(questions);
  document.querySelector(".quiz-editor:last-child input").focus();
});

document.getElementById("carouselFiles").addEventListener("change", async event => {
  const files = Array.from(event.target.files || []);
  if (!files.length) return;
  const invalidFile = files.find(file => !file.type.startsWith("image/"));
  if (invalidFile) {
    saveStatus.textContent = `${invalidFile.name} is not an image. Choose image files only.`;
    event.target.value = "";
    return;
  }
  const oversizedFile = files.find(file => file.size > 12 * 1024 * 1024);
  if (oversizedFile) {
    saveStatus.textContent = `${oversizedFile.name} is over 12 MB. Choose smaller images for browser-local storage.`;
    event.target.value = "";
    return;
  }
  try {
    const batch = Date.now();
    for (const [index, file] of files.entries()) {
      const id = `carousel-${String(batch).padStart(13, "0")}-${String(index).padStart(3, "0")}-${Math.random().toString(36).slice(2, 7)}`;
      await BirthdayWorldStore.saveMedia(id, file, file.name);
    }
    await buildCarouselEditors();
    saveStatus.textContent = `${files.length} camera-roll photo${files.length === 1 ? "" : "s"} saved in this browser.`;
  } catch (error) {
    saveStatus.textContent = `Could not save camera-roll photos: ${error.message}`;
  }
  event.target.value = "";
});

document.getElementById("musicFile").addEventListener("change", async event => {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  if (file.type !== "audio/mpeg" && !file.name.toLowerCase().endsWith(".mp3")) {
    saveStatus.textContent = "Choose an MP3 audio file.";
    event.target.value = "";
    return;
  }
  if (file.size > 25 * 1024 * 1024) {
    saveStatus.textContent = "This song is larger than 25 MB. Choose a smaller MP3 for browser-local storage.";
    event.target.value = "";
    return;
  }
  try {
    await BirthdayWorldStore.saveMedia("birthday-music", file, file.name);
    content.musicStart = 0;
    content.musicEnd = 0;
    document.getElementById("musicStatus").textContent = `Saved song: ${file.name}`;
    await loadMusicTrim(await BirthdayWorldStore.getMedia("birthday-music"));
    saveStatus.textContent = "Song saved in this browser.";
  } catch (error) {
    saveStatus.textContent = `Could not save song: ${error.message}`;
  }
  event.target.value = "";
});

document.getElementById("removeMusicButton").addEventListener("click", async () => {
  try {
    await BirthdayWorldStore.removeMedia("birthday-music");
    document.getElementById("musicStatus").textContent = "Saved song removed. The bundled default is now used.";
    await loadMusicTrim(null);
    saveStatus.textContent = "Saved song removed.";
  } catch (error) {
    saveStatus.textContent = `Could not remove song: ${error.message}`;
  }
});

document.getElementById("resetButton").addEventListener("click", async () => {
  if (!window.confirm("Reset all website text, saved photos, and the saved song in this browser? This cannot be undone.")) return;
  try {
    await BirthdayWorldStore.resetContent();
    await BirthdayWorldStore.resetMedia();
    await loadEditor();
    saveStatus.textContent = "Site content reset to the project defaults.";
  } catch (error) {
    saveStatus.textContent = `Could not reset site content: ${error.message}`;
  }
});

try {
  const hasCredentials = Boolean(localStorage.getItem(credentialKey));
  setAuthMode(hasCredentials ? "login" : "setup");
} catch (error) {
  authStatus.textContent = `Browser storage is unavailable: ${error.message}`;
}
