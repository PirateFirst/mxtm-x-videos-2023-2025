(function () {
  const PAGE = 30;
  const state = {
    content: "videos",
    account: "all",
    year: "all",
    sort: "newest",
    tag: "",
    q: "",
    shown: PAGE,
  };
  let posts = [];
  let filtered = [];
  let tagIndex = [];

  const feed = document.getElementById("feed");
  const more = document.getElementById("more");
  const resultLine = document.getElementById("result-line");

  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtDuration(sec) {
    const n = Math.max(0, Math.round(Number(sec) || 0));
    const m = Math.floor(n / 60);
    const s = n % 60;
    return m + ":" + String(s).padStart(2, "0");
  }

  function linkify(text) {
    const re = /(https?:\/\/[^\s<]+)|(?<![\w/])#([\w]+)/gu;
    let out = "";
    let last = 0;
    let m;
    const src = text || "";
    while ((m = re.exec(src))) {
      out += esc(src.slice(last, m.index));
      if (m[1]) {
        const url = m[1].replace(/[),.]+$/, "");
        const trail = m[1].slice(url.length);
        out += '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(url) + "</a>" + esc(trail);
      } else {
        out += '<button type="button" class="inline-tag" data-tag="' + esc(m[2]) + '">#' + esc(m[2]) + "</button>";
      }
      last = m.index + m[0].length;
    }
    out += esc(src.slice(last));
    return out;
  }

  function matches(p) {
    if (state.content === "videos" && !(p.videos && p.videos.length)) return false;
    if (state.account !== "all" && p.account !== state.account) return false;
    if (state.year !== "all" && String(p.year) !== state.year) return false;
    if (state.tag) {
      const want = state.tag.toLocaleLowerCase();
      const tags = p.hashtags || [];
      if (!tags.some((t) => t.toLocaleLowerCase() === want)) return false;
    }
    if (state.q) {
      const q = state.q.toLocaleLowerCase();
      const hay = ((p.text || "") + " " + (p.hashtags || []).map((t) => "#" + t).join(" ")).toLocaleLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }

  function sortPosts(list) {
    const copy = list.slice();
    if (state.sort === "oldest") copy.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
    else if (state.sort === "liked") copy.sort((a, b) => (b.metrics.likes - a.metrics.likes) || b.date.localeCompare(a.date));
    else if (state.sort === "reposted") copy.sort((a, b) => (b.metrics.reposts - a.metrics.reposts) || b.date.localeCompare(a.date));
    else copy.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
    return copy;
  }

  function videoHtml(v, i, total) {
    const label = total > 1 ? "Play video " + (i + 1) : "Play video";
    return (
      '<div class="video-block">' +
      '<button type="button" class="poster" data-src="' + esc(v.url) + '" aria-label="' + esc(label) + '"><span>' + esc(label) + "</span></button>" +
      '<div class="vmeta"><span>' + esc(fmtDuration(v.duration_sec)) + "</span><span>" + esc(String(v.size_mb)) + ' MB</span>' +
      '<a href="' + esc(v.url) + '" target="_blank" rel="noopener noreferrer">Open / Download MP4</a></div>' +
      "</div>"
    );
  }

  function cardHtml(p) {
    const vids = p.videos || [];
    const videos = vids.map((v, i) => videoHtml(v, i, vids.length)).join("");
    const m = p.metrics || {};
    return (
      '<article class="card">' +
      '<div class="meta">' +
      '<span class="badge account">@' + esc(p.account) + "</span>" +
      '<time class="when" datetime="' + esc(p.date.replace(" ", "T")) + '">' + esc(p.date) + "</time>" +
      '<span class="badge type">' + esc(p.type) + "</span>" +
      "</div>" +
      '<div class="text">' + linkify(p.text) + "</div>" +
      videos +
      '<div class="engage"><span>' + (m.replies || 0) + " replies</span><span>" + (m.reposts || 0) + " reposts</span><span>" + (m.likes || 0) + " likes</span>" +
      '<a href="' + esc(p.url) + '" target="_blank" rel="noopener noreferrer">Original on X</a></div>' +
      "</article>"
    );
  }

  function render() {
    filtered = sortPosts(posts.filter(matches));
    const slice = filtered.slice(0, state.shown);
    feed.innerHTML = slice.map(cardHtml).join("");
    more.hidden = state.shown >= filtered.length;
    const noun = state.content === "videos" ? "video posts" : "posts";
    resultLine.textContent = filtered.length.toLocaleString() + " " + noun + " shown" + (filtered.length > slice.length ? ", " + slice.length + " loaded" : "");
    if (!filtered.length) feed.innerHTML = '<p class="note">No posts match these filters.</p>';
    syncTagButtons();
  }

  function syncPressed(selector, attr, value) {
    document.querySelectorAll(selector).forEach((btn) => {
      btn.setAttribute("aria-pressed", btn.getAttribute(attr) === value ? "true" : "false");
    });
  }

  function syncTagButtons() {
    const want = state.tag.toLocaleLowerCase();
    document.querySelectorAll("[data-tag]").forEach((btn) => {
      if (!btn.classList.contains("tag") && !btn.classList.contains("inline-tag")) return;
      if (btn.classList.contains("tag")) {
        btn.setAttribute("aria-pressed", btn.getAttribute("data-tag").toLocaleLowerCase() === want ? "true" : "false");
      }
    });
    const active = document.getElementById("active-tag");
    if (state.tag) {
      active.hidden = false;
      active.innerHTML = "Filtered by #" + esc(state.tag) + ' <button type="button" id="clear-tag">Clear</button>';
    } else {
      active.hidden = true;
      active.textContent = "";
    }
  }

  function setTag(tag) {
    const next = (tag || "").replace(/^#/, "");
    state.tag = state.tag && state.tag.toLocaleLowerCase() === next.toLocaleLowerCase() ? "" : next;
    state.shown = PAGE;
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function tagButton(t) {
    return '<button type="button" class="pill tag" data-tag="' + esc(t.name) + '" aria-pressed="false">#' + esc(t.name) + " · " + t.count + "</button>";
  }

  function buildTags() {
    const counts = new Map();
    const display = new Map();
    posts.forEach((p) => {
      (p.hashtags || []).forEach((t) => {
        const k = t.toLocaleLowerCase();
        counts.set(k, (counts.get(k) || 0) + 1);
        if (!display.has(k)) display.set(k, t);
      });
    });
    tagIndex = Array.from(counts.entries())
      .map(([k, count]) => ({ key: k, name: display.get(k), count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    document.getElementById("top-tags").innerHTML = tagIndex.slice(0, 20).map(tagButton).join("");
    document.getElementById("alltags-summary").textContent = "Browse all " + tagIndex.length.toLocaleString() + " hashtags";
    renderAllTags("");
  }

  function renderAllTags(query) {
    const q = (query || "").replace(/^#/, "").toLocaleLowerCase();
    const list = q ? tagIndex.filter((t) => t.key.includes(q)) : tagIndex;
    document.getElementById("all-tags").innerHTML = list.map(tagButton).join("") || '<span class="note">No hashtag matches.</span>';
  }

  function bind() {
    document.querySelectorAll("[data-content]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.content = btn.getAttribute("data-content");
        state.shown = PAGE;
        syncPressed("[data-content]", "data-content", state.content);
        render();
      });
    });
    document.querySelectorAll("[data-account]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.account = btn.getAttribute("data-account");
        state.shown = PAGE;
        syncPressed("[data-account]", "data-account", state.account);
        render();
      });
    });
    document.getElementById("year").addEventListener("change", (e) => {
      state.year = e.target.value;
      state.shown = PAGE;
      render();
    });
    document.getElementById("sort").addEventListener("change", (e) => {
      state.sort = e.target.value;
      state.shown = PAGE;
      render();
    });
    let timer = 0;
    document.getElementById("q").addEventListener("input", (e) => {
      clearTimeout(timer);
      const value = e.target.value.trim();
      timer = setTimeout(() => {
        state.q = value;
        state.shown = PAGE;
        render();
      }, 180);
    });
    document.getElementById("tag-search").addEventListener("input", (e) => {
      renderAllTags(e.target.value.trim());
    });
    document.body.addEventListener("click", (e) => {
      const tagBtn = e.target.closest("[data-tag]");
      if (tagBtn && (tagBtn.classList.contains("tag") || tagBtn.classList.contains("inline-tag"))) {
        setTag(tagBtn.getAttribute("data-tag"));
        return;
      }
      if (e.target.id === "clear-tag") {
        state.tag = "";
        state.shown = PAGE;
        render();
        return;
      }
      const poster = e.target.closest(".poster");
      if (poster) {
        const src = poster.getAttribute("data-src");
        const video = document.createElement("video");
        video.controls = true;
        video.playsInline = true;
        video.setAttribute("playsinline", "");
        video.preload = "none";
        video.src = src;
        poster.replaceWith(video);
        const play = video.play();
        if (play && play.catch) play.catch(() => {});
      }
    });
    more.addEventListener("click", () => {
      state.shown += PAGE;
      render();
    });
  }

  fetch("data/archive.json")
    .then((r) => {
      if (!r.ok) throw new Error("archive " + r.status);
      return r.json();
    })
    .then((data) => {
      posts = data.posts || [];
      const c = data.counts || {};
      document.getElementById("stat-posts").textContent = (c.posts || posts.length).toLocaleString();
      document.getElementById("stat-videos").textContent = (c.unique_masters || 0).toLocaleString() + " / " + (c.video_slots || 0).toLocaleString();
      document.getElementById("stat-span").textContent = posts.length ? posts[0].date.slice(0, 10) + " to " + posts[posts.length - 1].date.slice(0, 10) : "";
      document.getElementById("stat-tags").textContent = (c.hashtags || 0).toLocaleString();
      const videoStat = document.querySelector("#stat-videos + span");
      if (videoStat) videoStat.textContent = "unique masters / video slots";
      buildTags();
      bind();
      render();
    })
    .catch((err) => {
      resultLine.textContent = "The archive could not be loaded.";
      console.error(err);
    });
})();
