(function () {
  const trigger = document.querySelector("[data-calendar-open]");
  const sourceGrid = document.querySelector(".work-grid");
  if (!trigger || !sourceGrid) return;

  const dialog = document.createElement("dialog");
  dialog.id = "work-calendar";
  dialog.className = "work-calendar";
  dialog.setAttribute("aria-labelledby", "calendar-title");
  dialog.innerHTML = `
    <header class="calendar-header">
      <h2 id="calendar-title"></h2>
      <button type="button" class="calendar-close"><span aria-hidden="true">&times;</span></button>
    </header>
    <div class="calendar-picker">
      <div><p id="calendar-year-label"></p><div class="calendar-wheel" data-wheel="year" role="listbox" tabindex="0" aria-labelledby="calendar-year-label"></div></div>
      <div><p id="calendar-month-label"></p><div class="calendar-wheel" data-wheel="month" role="listbox" tabindex="0" aria-labelledby="calendar-month-label"></div></div>
    </div>
    <p class="calendar-summary" role="status" aria-live="polite"></p>
    <div class="calendar-results"></div>`;
  document.body.appendChild(dialog);

  const wheels = [...dialog.querySelectorAll("[data-wheel]")];
  const results = dialog.querySelector(".calendar-results");
  const summary = dialog.querySelector(".calendar-summary");
  const timers = new Map();
  const rowHeight = 48;
  let selected = "";
  let cards = [];
  let previousOverflow = "";
  const copy = {
    zh: { title: "日历", year: "年份", month: "月份", close: "关闭日历", empty: "这个月还没有视频", none: "暂无可按日期浏览的视频", count: "部视频" },
    en: { title: "Calendar", year: "Year", month: "Month", close: "Close calendar", empty: "No videos this month", none: "No dated videos yet", count: "videos" }
  };
  function lang() { return document.documentElement.lang === "en" ? "en" : "zh"; }
  function dateOf(card) {
    const value = card.dataset.workShootDate || (card.dataset.workCreated || "").slice(0, 7);
    return /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : "";
  }
  function pausePreviews() {
    results.querySelectorAll("video").forEach((video) => video.pause());
  }
  function renderResults() {
    pausePreviews();
    results.replaceChildren();
    const matches = cards.filter((card) => dateOf(card) === selected);
    const t = copy[lang()];
    summary.textContent = !cards.length ? t.none : selected + " · " + (matches.length ? matches.length + " " + t.count : t.empty);
    matches.forEach((card) => {
      const clone = card.cloneNode(true);
      clone.className = "work-card";
      clone.removeAttribute("data-work-card");
      clone.removeAttribute("id");
      clone.hidden = false;
      clone.style.removeProperty("display");
      const video = clone.querySelector("video");
      if (video) {
        video.removeAttribute("data-preview-ready");
        video.removeAttribute("autoplay");
        video.muted = true;
        video.loop = true;
        video.playsInline = true;
        // Decode a frame on mobile too, without starting audible playback.
        video.preload = "none";
        if (video.dataset.poster) video.poster = video.dataset.poster;
        else if (video.dataset.src) { video.src = video.dataset.src; video.preload = "metadata"; }
        const play = () => { if (!video.src && video.dataset.src) video.src = video.dataset.src; video.play().catch(() => {}); };
        const reset = () => {
          video.pause();
          if (video.readyState > 0) video.currentTime = 0;
        };
        clone.addEventListener("mouseenter", () => {
          if (window.matchMedia("(hover: hover)").matches) play();
        });
        clone.addEventListener("mouseleave", reset);
        clone.addEventListener("focusin", play);
        clone.addEventListener("focusout", reset);
        video.addEventListener("error", () => {
          video.parentElement.classList.add("calendar-preview-unavailable");
        });
      }
      results.appendChild(clone);
    });
  }
  function markSelection(wheel, index) {
    [...wheel.children].forEach((option, i) => {
      option.setAttribute("aria-selected", String(i === index));
    });
    const option = wheel.children[index];
    if (option) wheel.setAttribute("aria-activedescendant", option.id);
  }
  function selectIndex(wheel, index, scroll) {
    index = Math.max(0, Math.min(index, wheel.children.length - 1));
    const option = wheel.children[index];
    if (!option) return;
    markSelection(wheel, index);
    if (scroll) wheel.scrollTo({ top: index * rowHeight, behavior: "auto" });
    const parts = selected.split("-");
    parts[wheel.dataset.wheel === "year" ? 0 : 1] = option.dataset.value;
    const next = parts.join("-");
    if (next !== selected) {
      selected = next;
      renderResults();
    }
  }
  function populate(wheel, values, chosen) {
    wheel.replaceChildren();
    values.forEach((value) => {
      const option = document.createElement("div");
      option.id = "calendar-" + wheel.dataset.wheel + "-" + value;
      option.setAttribute("role", "option");
      option.dataset.value = value;
      option.textContent = wheel.dataset.wheel === "month"
        ? new Intl.DateTimeFormat(lang() === "en" ? "en" : "zh-CN", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2000, Number(value) - 1, 1)))
        : value;
      wheel.appendChild(option);
    });
    const index = Math.max(0, values.indexOf(chosen));
    markSelection(wheel, index);
    wheel.scrollTop = index * rowHeight;
    wheel.setAttribute("aria-disabled", String(!values.length));
  }
  function refresh() {
    if (!dialog.open) return;
    timers.forEach(clearTimeout);
    cards = [...sourceGrid.querySelectorAll("[data-work-card]")].filter((card) => dateOf(card) && card.querySelector("video"));
    cards.sort((a, b) => dateOf(b).localeCompare(dateOf(a)) || (Date.parse(b.dataset.workCreated) || 0) - (Date.parse(a.dataset.workCreated) || 0));
    if (!selected && cards.length) selected = dateOf(cards[0]);
    const years = cards.map((card) => Number(dateOf(card).slice(0, 4)));
    const values = years.length ? Array.from({ length: Math.max(...years) - Math.min(...years) + 1 }, (_, i) => String(Math.min(...years) + i)) : [];
    if (selected && !values.includes(selected.slice(0, 4))) selected = cards.length ? dateOf(cards[0]) : "";
    populate(wheels[0], values, selected.slice(0, 4));
    populate(wheels[1], values.length ? Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0")) : [], selected.slice(5, 7));
    renderResults();
  }
  function translate() {
    const t = copy[lang()];
    trigger.textContent = t.title;
    dialog.querySelector("h2").textContent = t.title;
    dialog.querySelector("#calendar-year-label").textContent = t.year;
    dialog.querySelector("#calendar-month-label").textContent = t.month;
    dialog.querySelector(".calendar-close").setAttribute("aria-label", t.close);
    dialog.querySelector(".calendar-close").title = t.close;
    refresh();
  }
  wheels.forEach((wheel) => {
    wheel.addEventListener("scroll", () => {
      clearTimeout(timers.get(wheel));
      timers.set(wheel, setTimeout(() => {
        if (dialog.open) selectIndex(wheel, Math.round(wheel.scrollTop / rowHeight), false);
      }, 100));
    }, { passive: true });
    wheel.addEventListener("click", (event) => {
      const option = event.target.closest('[role="option"]');
      if (option) selectIndex(wheel, [...wheel.children].indexOf(option), true);
    });
    wheel.addEventListener("keydown", (event) => {
      const index = Math.round(wheel.scrollTop / rowHeight);
      const targets = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: wheel.children.length - 1, PageDown: index + 3, PageUp: index - 3 };
      if (Object.hasOwn(targets, event.key)) {
        event.preventDefault();
        selectIndex(wheel, targets[event.key], true);
      }
    });
  });
  trigger.addEventListener("click", () => {
    const menu = document.querySelector("[data-sort-menu]");
    if (menu) menu.hidden = true;
    document.querySelector("[data-sort-toggle]")?.setAttribute("aria-expanded", "false");
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    refresh();
    wheels[0].focus({ preventScroll: true });
  });
  dialog.querySelector(".calendar-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    const rect = dialog.getBoundingClientRect();
    if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) dialog.close();
  });
  dialog.addEventListener("close", () => {
    timers.forEach(clearTimeout);
    pausePreviews();
    document.body.style.overflow = previousOverflow;
    document.querySelector("[data-sort-toggle]")?.focus({ preventScroll: true });
  });
  document.addEventListener("apollo:catalog-rendered", refresh);
  new MutationObserver(translate).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  translate();
})();
