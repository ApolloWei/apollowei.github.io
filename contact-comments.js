(function () {
  const toggle = document.querySelector("[data-contact-comment-toggle]");
  const container = document.querySelector("[data-contact-comments]");
  if (!toggle || !container) return;

  const databaseUrl = "https://apollo-s-video-like-default-rtdb.firebaseio.com";
  const commentsUrl = databaseUrl + "/contactComments.json";
  const labels = {
    zh: {
      title: "给 Apollo 留言",
      note: "匿名留言会显示在这里，请留下昵称和想说的话。",
      name: "昵称",
      message: "留言内容",
      namePlaceholder: "比如：一位访客",
      messagePlaceholder: "写下你想对 Apollo 说的话",
      submit: "发布留言",
      loading: "正在读取留言...",
      empty: "还没有留言。",
      saving: "正在发布...",
      saved: "留言已发布。",
      error: "留言暂时不可用，请稍后再试。"
    },
    en: {
      title: "Leave Apollo a comment",
      note: "Anonymous comments appear here. Add a name and your message.",
      name: "Name",
      message: "Comment",
      namePlaceholder: "e.g. A visitor",
      messagePlaceholder: "Write a note for Apollo",
      submit: "Post Comment",
      loading: "Loading comments...",
      empty: "No comments yet.",
      saving: "Posting...",
      saved: "Comment posted.",
      error: "Comments are unavailable. Please try again later."
    }
  };

  let comments = [];
  let loaded = false;

  function currentLang() {
    return document.documentElement.lang === "en" ? "en" : "zh";
  }

  function trimText(value, limit) {
    return value.trim().replace(/\s+/g, " ").slice(0, limit);
  }

  function escapeControlText(value) {
    return value.replace(/[<>]/g, "");
  }

  container.innerHTML = `
    <div class="contact-comments-inner">
      <div class="contact-comments-heading">
        <h3 data-contact-comment-title></h3>
        <p class="comment-note" data-contact-comment-note></p>
      </div>
      <form class="anonymous-comment-form" data-contact-comment-form>
        <label><span data-contact-comment-name-label></span><input type="text" maxlength="40" required data-contact-comment-name></label>
        <label><span data-contact-comment-message-label></span><textarea rows="4" maxlength="800" required data-contact-comment-message></textarea></label>
        <button class="button primary" type="submit" data-contact-comment-submit></button>
        <p class="comment-status" data-contact-comment-status></p>
      </form>
      <div class="anonymous-comment-list" data-contact-comment-list></div>
    </div>
  `;

  const form = container.querySelector("[data-contact-comment-form]");
  const nameInput = container.querySelector("[data-contact-comment-name]");
  const messageInput = container.querySelector("[data-contact-comment-message]");
  const status = container.querySelector("[data-contact-comment-status]");
  const list = container.querySelector("[data-contact-comment-list]");

  function applyText() {
    const text = labels[currentLang()];
    container.querySelector("[data-contact-comment-title]").textContent = text.title;
    container.querySelector("[data-contact-comment-note]").textContent = text.note;
    container.querySelector("[data-contact-comment-name-label]").textContent = text.name;
    container.querySelector("[data-contact-comment-message-label]").textContent = text.message;
    container.querySelector("[data-contact-comment-submit]").textContent = text.submit;
    nameInput.placeholder = text.namePlaceholder;
    messageInput.placeholder = text.messagePlaceholder;
    renderComments();
  }

  function renderComments() {
    const text = labels[currentLang()];
    if (!comments.length) {
      list.innerHTML = '<p class="comment-empty"></p>';
      list.querySelector("p").textContent = text.empty;
      return;
    }
    list.innerHTML = "";
    comments.slice().sort((a, b) => b.createdAt - a.createdAt).forEach((comment) => {
      const article = document.createElement("article");
      article.className = "anonymous-comment";
      const header = document.createElement("div");
      const name = document.createElement("strong");
      const time = document.createElement("time");
      const body = document.createElement("p");
      name.textContent = comment.name;
      time.dateTime = new Date(comment.createdAt).toISOString();
      time.textContent = new Date(comment.createdAt).toLocaleString(currentLang() === "zh" ? "zh-CN" : "en", { dateStyle: "medium", timeStyle: "short" });
      body.textContent = comment.message;
      header.append(name, time);
      article.append(header, body);
      list.appendChild(article);
    });
  }

  async function loadComments() {
    status.textContent = labels[currentLang()].loading;
    try {
      const response = await fetch(commentsUrl, { cache: "no-store" });
      if (!response.ok) throw new Error("Unable to read contact comments");
      const data = await response.json();
      comments = Object.values(data || {}).filter((comment) => comment && comment.name && comment.message && comment.createdAt);
      loaded = true;
      status.textContent = "";
      renderComments();
    } catch (error) {
      status.textContent = labels[currentLang()].error;
    }
  }

  async function postComment(comment) {
    const response = await fetch(commentsUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(comment)
    });
    if (!response.ok) throw new Error("Unable to save contact comment");
  }

  toggle.addEventListener("click", () => {
    const willOpen = container.hidden;
    container.hidden = !willOpen;
    toggle.setAttribute("aria-expanded", String(willOpen));
    if (willOpen && !loaded) loadComments();
    if (willOpen) container.scrollIntoView({ block: "nearest", behavior: "smooth" });
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const text = labels[currentLang()];
    const name = escapeControlText(trimText(nameInput.value || text.namePlaceholder, 40));
    const message = escapeControlText(messageInput.value.trim()).slice(0, 800);
    if (!name || !message) return;
    status.textContent = text.saving;
    try {
      const comment = { name, message, createdAt: Date.now() };
      await postComment(comment);
      comments.push(comment);
      messageInput.value = "";
      status.textContent = labels[currentLang()].saved;
      renderComments();
    } catch (error) {
      status.textContent = labels[currentLang()].error;
    }
  });

  document.querySelectorAll("[data-lang-button]").forEach((button) => {
    button.addEventListener("click", () => window.setTimeout(applyText, 0));
  });

  applyText();
})();
