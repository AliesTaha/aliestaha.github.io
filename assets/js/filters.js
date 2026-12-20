(() => {
  const buttons = Array.from(document.querySelectorAll("[data-filter]"));
  const posts = Array.from(document.querySelectorAll("[data-category]"));
  const postList = document.querySelector("#post-list");
  const bodyPanel = document.querySelector("#body-panel");
  const status = document.querySelector("#filter-status");
  const sections = { mind: "technical", soul: "personal", body: null };
  const aliases = { technical: "mind", personal: "soul", heart: "soul", health: "body" };
  if (!buttons.length || !postList || !bodyPanel) return;

  const sectionFromHash = () => {
    const hash = window.location.hash.slice(1).toLowerCase();
    if (hash === "strength" || hash === "vitals") return "body";
    const section = aliases[hash] || hash;
    return Object.hasOwn(sections, section) ? section : "mind";
  };

  const applySection = (section, updateUrl = false) => {
    document.querySelector(".site-shell").dataset.section = section;
    buttons.forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.filter === section));
    });
    const isBody = section === "body";
    postList.hidden = isBody;
    bodyPanel.hidden = !isBody;
    if (isBody) {
      // Inline SVG images load even in hidden sections. Fetch them on the first visit.
      bodyPanel.querySelectorAll("image[data-src]").forEach(image => {
        image.setAttribute("href", image.dataset.src);
        image.removeAttribute("data-src");
      });
    }
    const visible = posts.filter(post => post.dataset.category === sections[section]);
    posts.forEach(post => { post.hidden = !visible.includes(post); });
    visible.forEach((post, index) => { post.dataset.side = index % 2 === 0 ? "left" : "right"; });
    if (status) {
      status.hidden = isBody;
      status.textContent = `${visible.length} ${visible.length === 1 ? "post" : "posts"}`;
    }
    if (updateUrl && window.location.hash !== `#${section}`) {
      history.pushState(null, "", `#${section}`);
    }
    document.dispatchEvent(new CustomEvent("site:sectionchange", { detail: { section } }));
  };

  buttons.forEach(button => button.addEventListener("click", () => applySection(button.dataset.filter, true)));
  window.addEventListener("hashchange", () => {
    const section = sectionFromHash();
    if (section !== "body" || bodyPanel.hidden) applySection(section);
  });
  applySection(sectionFromHash());
  const hash = window.location.hash.slice(1).toLowerCase();
  // The initial browser fragment jump can run while the charts are still hidden.
  if (hash === "strength" || hash === "vitals") {
    const target = document.getElementById(hash);
    const observer = new MutationObserver(scrollWhenReady);
    function scrollWhenReady() {
      if (bodyPanel.querySelector(".lifting-panel[aria-busy]") || target.hasAttribute("aria-busy")) return;
      observer.disconnect();
      if (location.hash.slice(1) === hash) target.scrollIntoView({ behavior: "instant" });
    }
    observer.observe(bodyPanel, { attributes: true, attributeFilter: ["aria-busy"], subtree: true });
    scrollWhenReady();
  }
  if (aliases[hash]) history.replaceState(null, "", `#${aliases[hash]}`);
})();
