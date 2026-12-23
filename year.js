(() => {
  const get = id => document.getElementById(id);
  const video = document.querySelector(".reel video");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const en = () => document.documentElement.lang === "en";
  const t = (zh, english) => en() ? english : zh;
  const title = film => t(film.title.zh, film.title.en) || film.title.zh || film.title.en;
  const films = [];
  const counts = new Map();
  let selected = new URLSearchParams(location.search).get("year");
  let state = "loading";

  function element(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }

  function updateMotion() {
    get("motion").textContent = video.paused ? "▶" : "Ⅱ";
    get("motion").title = video.paused ? t("播放预览", "Play preview") : t("暂停预览", "Pause preview");
    get("motion").setAttribute("aria-label", get("motion").title);
  }
  video.addEventListener("play", updateMotion);
  video.addEventListener("pause", updateMotion);
  get("motion").onclick = () => video.paused ? video.play().catch(updateMotion) : video.pause();

  async function readLikes(id) {
    const key = encodeURIComponent(id.replace(/[.#$\[\]/]/g, "-"));
    const response = await fetch("https://apollo-s-video-like-default-rtdb.firebaseio.com/likes/" + key + ".json",
      { cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw Error("Likes unavailable");
    const value = (await response.json()) ?? 0;
    if (!Number.isSafeInteger(value) || value < 0) throw Error("Invalid count");
    return value;
  }

  async function showPopular(group) {
    const line = get("popular");
    line.textContent = t("正在读取点赞数…", "Loading likes…");
    const totals = await Promise.all(group.map(film => {
      if (!counts.has(film.id)) counts.set(film.id, readLikes(film.id).catch(() => {
        counts.delete(film.id);
        return null;
      }));
      return counts.get(film.id);
    }));
    if (!group[0].shootDate.startsWith(selected)) return;
    if (totals.includes(null)) {
      line.textContent = t("暂时无法读取全部点赞数。", "Some like counts are unavailable.");
      return;
    }
    const max = Math.max(...totals);
    line.textContent = t("累计获赞 ", "Total likes · ") + totals.reduce((a, b) => a + b, 0);
    if (!max) return;
    line.append(t("　最多获赞 ", "   /   Most liked · "));
    group.forEach((film, i) => {
      if (totals[i] !== max) return;
      const link = element("a", title(film));
      link.href = film.href;
      line.append(link, " ");
    });
    line.append(t("（" + max + " 赞）", "(" + max + (max === 1 ? " like)" : " likes)")));
  }

  function card(film) {
    const link = document.createElement("a");
    link.href = film.href;
    const clip = document.createElement("video");
    clip.muted = clip.loop = clip.playsInline = true;
    clip.preload = "none";
    if (film.posterPath) { clip.loading = "lazy"; clip.poster = film.posterPath; }
    if (!film.posterPath) { clip.preload = "metadata"; clip.src = film.videoPath; }
    const play = () => { if (!clip.src) clip.src = film.videoPath;
      if (!reduced.matches) clip.play().catch(() => {}); };
    const reset = () => { clip.pause(); clip.currentTime = 0.1; };
    link.onmouseenter = link.onfocus = play;
    link.onmouseleave = link.onblur = reset;
    link.append(clip, element("strong", title(film)));
    return link;
  }

  function render() {
    document.title = "Apollo | " + t("年度回忆", "Year in Review");
    if (state !== "ready") {
      get("status").textContent = state === "loading" ? t("正在加载…", "Loading…")
        : state === "empty" ? t("还没有填写拍摄年月的作品。", "No dated films yet.")
        : t("作品加载失败，请刷新重试。", "Could not load films. Refresh to retry.");
      return;
    }
    get("status").hidden = true;
    get("review").hidden = false;
    const group = films.filter(f => f.shootDate.startsWith(selected));
    const last = group[group.length - 1];
    get("year").textContent = selected;
    get("years").setAttribute("aria-label", t("拍摄年份", "Shooting year"));
    for (const button of get("years").children) button.setAttribute("aria-pressed", String(button.textContent === selected));
    if (video.getAttribute("src") !== last.videoPath) {
      if (last.posterPath) video.poster = last.posterPath;
      else video.removeAttribute("poster");
      video.src = last.videoPath;
      if (!reduced.matches) video.play().catch(updateMotion);
    }
    updateMotion();
    get("featured").href = last.href;
    get("featured").textContent = t("观看《" + title(last) + "》", "Watch " + title(last)) + " ↗";
    const months = new Set(group.map(f => f.shootDate));
    const regions = new Set(group.map(f => f.region).filter(Boolean));
    get("stats").replaceChildren();
    for (const [value, label] of [[group.length, t("航拍作品", "Films")], [months.size, t("拍摄月份", "Active months")], [regions.size, t("覆盖大洲", "Continents")]]) {
      const stat = document.createElement("div");
      stat.append(element("dt", label), element("dd", value));
      get("stats").append(stat);
    }
    showPopular(group);
    get("timeline").textContent = t("这一年的航拍", "The year in flight");
    get("months").replaceChildren();
    for (const month of months) {
      const row = document.createElement("section");
      const label = new Date(month + "-01T00:00:00Z").toLocaleString(en() ? "en" : "zh-CN", { month: "long", timeZone: "UTC" });
      const list = document.createElement("div");
      list.append(...group.filter(f => f.shootDate === month).map(card));
      row.append(element("h3", label), list);
      get("months").append(row);
    }
  }

  async function load() {
    const response = await fetch("data/works.json", { cache: "no-store" });
    if (!response.ok) throw Error("Catalog unavailable");
    const { works } = await response.json();
    for (const film of works) {
      if (!film.videoPath || !/^\d{4}-(0[1-9]|1[0-2])$/.test(film.shootDate)) continue;
      films.push({ ...film, href: "work/video.html?id=" + encodeURIComponent(film.id) });
    }
    // The original Swiss film has its own static page and like key.
    if (!works.some(f => f.videoPath === "assets/videos/switzerland-field.mp4")) {
      films.push({ id: "work/switzerland-field", href: "work/switzerland-field.html",
        title: { zh: "瑞士·稻田", en: "Switzerland's Field" }, videoPath: "assets/videos/switzerland-field.mp4", posterPath: "assets/covers/switzerland-field.webp",
        shootDate: "2026-07", createdAt: "2026-07-17", region: "europe" });
    }
    films.sort((a, b) => a.shootDate.localeCompare(b.shootDate) || Date.parse(a.createdAt) - Date.parse(b.createdAt));
    const years = [...new Set(films.map(f => f.shootDate.slice(0, 4)))].reverse();
    if (!years.includes(selected)) selected = years[0];
    for (const year of years) {
      const button = element("button", year);
      button.onclick = () => {
        if (selected === year) return;
        selected = year;
        history.replaceState(null, "", "?year=" + year);
        render();
      };
      get("years").append(button);
    }
    state = years.length ? "ready" : "empty";
  }
  new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  render();
  load().catch(() => { state = "error"; }).then(render);
})();
