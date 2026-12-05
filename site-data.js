(function () {
  const config = window.BirthdayWorldSupabaseConfig;
  if (!window.supabase || !config || !config.url || !config.publishableKey) {
    throw new Error("Supabase client configuration is missing.");
  }
  const client = window.supabase.createClient(config.url, config.publishableKey);
  const contentKey = "site-content";
  const mediaTable = "site_media";
  const storageBucket = "birthday-media";
  const mediaCache = new Map();
  let broadcastChannel;
  let realtimeChannel;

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

  function announceUpdate() {
    if (!("BroadcastChannel" in window)) return;
    if (!broadcastChannel) broadcastChannel = new BroadcastChannel("birthday-world-content");
    broadcastChannel.postMessage({ type: "content-updated" });
  }

  async function getMedia(id) {
    if (mediaCache.has(id)) return mediaCache.get(id);
    const request = (async () => {
      const { data: metadata, error } = await client.from(mediaTable)
        .select("id, object_path, name, created_at")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      if (!metadata) return null;

      const { data: blob, error: downloadError } = await client.storage
        .from(storageBucket)
        .download(metadata.object_path);
      if (downloadError) throw downloadError;
      return {
        id: metadata.id,
        blob: blob,
        name: metadata.name,
        createdAt: Date.parse(metadata.created_at) || 0
      };
    })();
    mediaCache.set(id, request);
    try {
      const record = await request;
      mediaCache.set(id, record);
      return record;
    } catch (error) {
      mediaCache.delete(id);
      throw error;
    }
  }

  async function refreshFromRemote(callback, event) {
    if (event.table === mediaTable) mediaCache.clear();
    callback();
  }

  const api = {
    DEFAULT_CONTENT: defaultContent,
    getContent: async function () {
      const { data, error } = await client.from("site_content")
        .select("value")
        .eq("id", contentKey)
        .maybeSingle();
      if (error) throw error;
      if (!data) return JSON.parse(JSON.stringify(defaultContent));
      return Object.assign(JSON.parse(JSON.stringify(defaultContent)), data.value);
    },
    saveContent: async function (value) {
      const { error } = await client.from("site_content").upsert({
        id: contentKey,
        value: value,
        updated_at: new Date().toISOString()
      }, { onConflict: "id" });
      if (error) throw error;
      announceUpdate();
    },
    resetContent: async function () {
      const { error } = await client.from("site_content").delete().eq("id", contentKey);
      if (error) throw error;
      announceUpdate();
    },
    getMedia: getMedia,
    listMedia: async function (prefix) {
      const { data, error } = await client.from(mediaTable)
        .select("id")
        .like("id", `${prefix}%`)
        .order("created_at", { ascending: true });
      if (error) throw error;
      const records = await Promise.all(data.map(record => getMedia(record.id)));
      return records.filter(Boolean)
        .sort((left, right) => left.createdAt - right.createdAt || left.id.localeCompare(right.id));
    },
    saveMedia: async function (id, blob, name) {
      if (!/^[a-z0-9][a-z0-9-]*$/i.test(id)) throw new Error("Invalid media identifier.");
      const { data: existing, error: lookupError } = await client.from(mediaTable)
        .select("created_at")
        .eq("id", id)
        .maybeSingle();
      if (lookupError) throw lookupError;
      const { error: uploadError } = await client.storage.from(storageBucket)
        .upload(id, blob, { upsert: true, contentType: blob.type || "application/octet-stream" });
      if (uploadError) throw uploadError;
      const createdAt = existing ? existing.created_at : new Date().toISOString();
      const { error: saveError } = await client.from(mediaTable).upsert({
        id: id,
        object_path: id,
        name: name,
        created_at: createdAt
      }, { onConflict: "id" });
      if (saveError) throw saveError;
      mediaCache.set(id, { id: id, blob: blob, name: name, createdAt: Date.parse(createdAt) || 0 });
      announceUpdate();
    },
    removeMedia: async function (id) {
      const { data: existing, error: lookupError } = await client.from(mediaTable)
        .select("object_path")
        .eq("id", id)
        .maybeSingle();
      if (lookupError) throw lookupError;
      if (existing) {
        const { error: storageError } = await client.storage.from(storageBucket).remove([existing.object_path]);
        if (storageError) throw storageError;
        const { error: deleteError } = await client.from(mediaTable).delete().eq("id", id);
        if (deleteError) throw deleteError;
      }
      mediaCache.delete(id);
      announceUpdate();
    },
    resetMedia: async function () {
      const { data, error } = await client.from(mediaTable).select("id, object_path");
      if (error) throw error;
      if (data.length) {
        const { error: storageError } = await client.storage.from(storageBucket)
          .remove(data.map(record => record.object_path));
        if (storageError) throw storageError;
        const { error: deleteError } = await client.from(mediaTable)
          .delete()
          .in("id", data.map(record => record.id));
        if (deleteError) throw deleteError;
      }
      mediaCache.clear();
      announceUpdate();
    },
    signIn: async function (email, password) {
      const { data, error } = await client.auth.signInWithPassword({ email: email, password: password });
      if (error) throw error;
      return data.user;
    },
    signOut: async function () {
      const { error } = await client.auth.signOut();
      if (error) throw error;
    },
    getSession: async function () {
      const { data, error } = await client.auth.getSession();
      if (error) throw error;
      return data.session;
    },
    isAdmin: async function () {
      const { data, error } = await client.rpc("is_site_admin");
      if (error) throw error;
      return data === true;
    },
    subscribe: function (callback) {
      if ("BroadcastChannel" in window) {
        if (!broadcastChannel) broadcastChannel = new BroadcastChannel("birthday-world-content");
        broadcastChannel.addEventListener("message", event => {
          if (event.data && event.data.type === "content-updated") {
            mediaCache.clear();
            callback();
          }
        });
      }
      if (!realtimeChannel) {
        const notify = payload => refreshFromRemote(callback, payload);
        realtimeChannel = client.channel("birthday-world-updates")
          .on("postgres_changes", { event: "*", schema: "public", table: "site_content" }, notify)
          .on("postgres_changes", { event: "*", schema: "public", table: mediaTable }, notify)
          .subscribe((status, error) => {
            if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
              console.error("Could not subscribe to live site updates.", error || status);
            }
          });
      }
    }
  };

  window.BirthdayWorldStore = api;
})();
