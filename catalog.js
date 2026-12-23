(function () {
  const regionLabels = {
    "asia": { zh: "亚洲作品", en: "Asia Works" },
    "europe": { zh: "欧洲作品", en: "Europe Works" },
    "north-america": { zh: "北美作品", en: "North America Works" },
    "south-america": { zh: "南美作品", en: "South America Works" },
    "africa": { zh: "非洲作品", en: "Africa Works" },
    "oceania": { zh: "大洋洲作品", en: "Oceania Works" }
  };
  let works = [];
  function currentLang() { return document.documentElement.lang === "en" ? "en" : "zh"; }
  function text(value) { return typeof value === "string" ? value : value && (value[currentLang()] || value.zh || value.en) || ""; }
  function ensurePanel(region) {
    const existing = document.querySelector("#region-" + region);
    if (existing) return existing;
    const lists = document.querySelector(".region-lists");
    if (!lists) return null;
    const label = regionLabels[region] || { zh: region, en: region };
    const panel = document.createElement("section");
    panel.className = "region-panel dynamic-work";
    panel.id = "region-" + region;
    panel.innerHTML = '<div><p class="eyebrow">' + label.en + '</p><h3>' + text(label) + '</h3></div>';
    lists.appendChild(panel);
    return panel;
  }
  function renderRegionItem(work) {
    const item = document.createElement("a");
    item.className = "region-item dynamic-work";
    item.href = "work/video.html?id=" + encodeURIComponent(work.id);
    item.innerHTML = "<span></span><strong></strong>";
    item.querySelector("span").textContent = text(work.meta);
    item.querySelector("strong").textContent = text(work.title);
    return item;
  }
  function renderWorkCard(work) {
    const article = document.createElement("article");
    article.className = "work-card dynamic-work";
    article.dataset.workCard = "";
    article.dataset.workTitleZh = work.title && work.title.zh ? work.title.zh : "";
    article.dataset.workTitleEn = work.title && work.title.en ? work.title.en : article.dataset.workTitleZh;
    article.dataset.workRegion = work.region || "";
    article.dataset.workCreated = work.createdAt || "";
    article.dataset.workShootDate = work.shootDate || (work.createdAt || "").slice(0, 7);
    article.innerHTML = '<a><div class="thumb video-preview"><video muted loop playsinline preload="metadata" data-preview-video></video></div><div class="work-card-copy"><span></span><h3></h3><p></p></div></a>';
    const link = article.querySelector("a");
    link.href = "work/video.html?id=" + encodeURIComponent(work.id);
    link.setAttribute("aria-label", text(work.title));
    article.querySelector("span").textContent = text(work.meta);
    article.querySelector("h3").textContent = text(work.title);
    article.querySelector("p").textContent = text(work.description);
    const previewVideo = article.querySelector("[data-preview-video]");
    if (previewVideo && work.videoPath) {
      const poster = window.apolloFeatured.posterFor(work.videoPath);
      if (poster) {
        previewVideo.poster = poster;
        previewVideo.preload = "none";
      }
      const source = document.createElement("source");
      source.src = work.videoPath;
      source.type = "video/mp4";
      previewVideo.appendChild(source);
      previewVideo.load();
    }
    return article;
  }
  function setupPreviewVideos() {
    document.querySelectorAll("[data-preview-video]").forEach((video) => {
      if (video.dataset.previewReady) return;
      const card = video.closest(".work-card");
      if (!card) return;

      video.dataset.previewReady = "true";
      video.muted = true;
      video.addEventListener("loadedmetadata", () => {
        video.currentTime = 0;
      }, { once: true });

      function playPreview() {
        video.classList.add("is-playing");
        video.play().catch(() => {});
      }

      function resetPreview() {
        video.pause();
        video.currentTime = 0;
        video.classList.remove("is-playing");
      }

      card.addEventListener("mouseenter", playPreview);
      card.addEventListener("focusin", playPreview);
      card.addEventListener("mouseleave", resetPreview);
      card.addEventListener("focusout", resetPreview);
    });
  }
  function updateFeaturedHero() {
    const work = window.apolloFeatured.newestWork(works);
    const hero = document.querySelector("[data-featured-hero]");
    const title = document.querySelector("[data-featured-title]");
    const video = document.querySelector("[data-featured-video]");
    if (!work || !hero || !title) return;

    hero.href = "work/video.html?id=" + encodeURIComponent(work.id);
    hero.setAttribute("aria-label", text(work.title));
    title.removeAttribute("data-i18n");
    title.textContent = text(work.title);

    if (!video || !work.videoPath) return;
    const source = video.querySelector("source") || document.createElement("source");
    const src = work.videoPath;
    if (source.getAttribute("src") !== src) {
      const poster = window.apolloFeatured.posterFor(src);
      if (poster) video.poster = poster;
      else video.removeAttribute("poster");
      source.src = src;
      source.type = "video/mp4";
      if (!source.parentNode) video.appendChild(source);
      video.load();
    }
    video.classList.add("is-ready");
    video.play().catch(() => {});
  }
  function render() {
    document.querySelectorAll(".dynamic-work").forEach((node) => node.remove());
    works.forEach((work) => {
      const panel = ensurePanel(work.region);
      if (panel) panel.appendChild(renderRegionItem(work));
      const grid = document.querySelector(".work-grid");
      if (grid) grid.appendChild(renderWorkCard(work));
    });
    updateFeaturedHero();
    setupPreviewVideos();
    if (window.apolloApplyRegionFilter) window.apolloApplyRegionFilter();
    if (window.apolloApplyWorkSort) window.apolloApplyWorkSort();
    if (window.apolloApplyWorkSearch) window.apolloApplyWorkSearch();
    document.dispatchEvent(new Event("apollo:catalog-rendered"));
  }
  setupPreviewVideos();
  fetch("data/works.json", { cache: "no-store" }).then((response) => response.ok ? response.json() : { works: [] }).then((catalog) => {
    works = Array.isArray(catalog.works) ? catalog.works : [];
    render();
  }).catch(() => {});
  document.querySelectorAll("[data-lang-button]").forEach((button) => button.addEventListener("click", () => window.setTimeout(render, 0)));
})();
