(function () {
  const databaseName = "birthday-world-admin";
  const databaseVersion = 1;
  const contentKey = "site-content";
  let databasePromise;
  let channel;

  const defaultContent = {
    welcomeEyebrow: "A tiny universe, made just for you",
    welcomeTitle: "Happy Birthday,",
    welcomeSubtitle: "my world & everything",
    welcomeCopy: "Today, every little sparkle is here to celebrate you.",
    photos: [
      { title: "That smile", caption: "The smile I adore ♡", note: "The smile I could never get tired of.", src: "./assests/photo1.jpg", crop: { x: 50, y: 50, zoom: 1 } },
      { title: "A favourite day", caption: "A day to keep ✧", note: "One of my favourite days, with my favourite person.", src: "./assests/20260711_100802.jpg", crop: { x: 50, y: 50, zoom: 1 } },
      { title: "A little moment", caption: "Just us ♡", note: "A little moment that means a lot to me.", src: "./assests/20260124_171610.jpg", crop: { x: 50, y: 50, zoom: 1 } },
      { title: "Replay this", caption: "Replay, please ✿", note: "If I could replay one moment, this would be on the list.", src: "./assests/20260124_171429.jpg", crop: { x: 50, y: 50, zoom: 1 } }
    ],
    carouselCrops: {},
    quizIntro: "Ready for a tiny relationship quiz?",
    quizComplete: "Quiz completed. You win: one imaginary crown 👑",
    musicSrc: "./assests/song.mp3",
    musicStart: 0,
    musicEnd: 0,
    quiz: [
      { q: "What's the best part of any ordinary day?", a: ["A little time together", "Doing laundry", "A 4-hour meeting"], correct: 0, yes: "Correct. Obviously the best answer. ♡", no: "Hmm, suspicious answer. Try again!" },
      { q: "Who is the certified cutie here?", a: ["You, obviously", "Also you", "Still you"], correct: 0, yes: "You got that one right. Easy round! ✨", no: "All options were you. Nice try!" },
      { q: "What's your birthday assignment?", a: ["Smile a lot", "Eat something delicious", "Accept extra love"], correct: 0, yes: "Perfect. The other two are compulsory too. 💗", no: "Incorrect. Smiling is mandatory today!" }
    ],
    birthdayQuestion: "Do you accept that you are the birthday princess today?",
    yesLabel: "Obviously yes",
    noLabel: "Nope",
    yesMessage: "Correct answer. Your royal birthday privileges are approved. 👑",
    giftTitle: "A tiny surprise",
    giftIntro: "There's one more thing with your name on it.",
    giftMessage: "Surprise! Your gift is a whole year of reasons to smile — and someone who is always in your corner. ♡",
    finalTitle: "You're my favourite",
    finalEmphasis: "plot twist.",
    finalMessage: "I hope this year brings you the kind of happiness you give to the people around you. Keep shining, keep laughing, and never forget how loved you are.",
    signature: "Always cheering for you ♡",
    carouselSpeed: 8
  };

  function openDatabase() {
    if (!window.indexedDB) {
      return Promise.reject(new Error("This browser does not support local admin storage. Try a current version of Chrome, Edge, or Firefox."));
    }
    if (!databasePromise) {
      databasePromise = new Promise((resolve, reject) => {
        const request = indexedDB.open(databaseName, databaseVersion);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains("content")) db.createObjectStore("content", { keyPath: "id" });
          if (!db.objectStoreNames.contains("media")) db.createObjectStore("media", { keyPath: "id" });
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error || new Error("Could not open local admin storage."));
        request.onblocked = () => reject(new Error("Local admin storage is blocked by another open site tab. Close extra tabs and reload this page."));
      }).catch(error => {
        databasePromise = null;
        throw error;
      });
    }
    return databasePromise;
  }

  function requestResult(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Local storage request failed."));
    });
  }

  async function getRecord(storeName, id) {
    const db = await openDatabase();
    const transaction = db.transaction(storeName, "readonly");
    const result = await requestResult(transaction.objectStore(storeName).get(id));
    return result;
  }

  async function saveRecord(storeName, record) {
    const db = await openDatabase();
    await new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, "readwrite");
      transaction.objectStore(storeName).put(record);
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error || new Error("Could not save your changes in this browser."));
      transaction.onabort = () => reject(transaction.error || new Error("Saving your changes was cancelled."));
    });
  }

  async function deleteRecord(storeName, id) {
    const db = await openDatabase();
    await new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, "readwrite");
      transaction.objectStore(storeName).delete(id);
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error || new Error("Could not remove this saved item."));
      transaction.onabort = () => reject(transaction.error || new Error("Removing this saved item was cancelled."));
    });
  }

  function announceUpdate() {
    if ("BroadcastChannel" in window) {
      if (!channel) channel = new BroadcastChannel("birthday-world-content");
      channel.postMessage({ type: "content-updated" });
    }
  }

  const api = {
    DEFAULT_CONTENT: defaultContent,
    getContent: async function () {
      const record = await getRecord("content", contentKey);
      if (!record) return JSON.parse(JSON.stringify(defaultContent));
      return Object.assign(JSON.parse(JSON.stringify(defaultContent)), record.value);
    },
    saveContent: async function (value) {
      await saveRecord("content", { id: contentKey, value: value });
      announceUpdate();
    },
    resetContent: async function () {
      await deleteRecord("content", contentKey);
      announceUpdate();
    },
    getMedia: async function (id) {
      return getRecord("media", id);
    },
    listMedia: async function (prefix) {
      const db = await openDatabase();
      const transaction = db.transaction("media", "readonly");
      const records = await requestResult(transaction.objectStore("media").getAll());
      return records.filter(record => record.id.indexOf(prefix) === 0)
        .sort((left, right) => (left.createdAt || 0) - (right.createdAt || 0) || left.id.localeCompare(right.id));
    },
    saveMedia: async function (id, blob, name) {
      const existing = await getRecord("media", id);
      await saveRecord("media", { id: id, blob: blob, name: name, createdAt: existing ? existing.createdAt : Date.now() });
      announceUpdate();
    },
    removeMedia: async function (id) {
      await deleteRecord("media", id);
      announceUpdate();
    },
    resetMedia: async function () {
      const db = await openDatabase();
      await new Promise((resolve, reject) => {
        const transaction = db.transaction("media", "readwrite");
        transaction.objectStore("media").clear();
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error || new Error("Could not clear saved media."));
        transaction.onabort = () => reject(transaction.error || new Error("Clearing saved media was cancelled."));
      });
      announceUpdate();
    },
    subscribe: function (callback) {
      if (!("BroadcastChannel" in window)) return;
      if (!channel) channel = new BroadcastChannel("birthday-world-content");
      channel.addEventListener("message", event => {
        if (event.data && event.data.type === "content-updated") callback();
      });
    }
  };

  window.BirthdayWorldStore = api;
})();
