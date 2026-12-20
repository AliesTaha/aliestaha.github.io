(() => {
  const buttons = Array.from(document.querySelectorAll("[data-filter]"));
  const posts = Array.from(document.querySelectorAll("[data-category]"));
  const postList = document.querySelector("#post-list");
  const bodyPanel = document.querySelector("#body-panel");
  const status = document.querySelector("#filter-status");
  const sections = { mind: "technical", soul: "personal", body: null };
  const aliases = { technical: "mind", personal: "soul", heart: "soul", health: "body" };
  if (!buttons.length || !postList || !bodyPanel) return;

  const tabs = Array.from(bodyPanel.querySelectorAll(".body-switch [role=tab]"));
  const viewFromHash = () => location.hash.toLowerCase() === "#vitals" ? "vitals" : "strength";

  function setBodyView(view) {
    tabs.forEach(tab => {
      const id = tab.getAttribute("aria-controls");
      const active = id === view;
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
      document.getElementById(id).hidden = !active;
    });
  }

  function selectTab(tab) {
    if (tab.getAttribute("aria-selected") === "true") return;
    const view = tab.getAttribute("aria-controls");
    // Make the selected view shareable without scrolling away from the switch.
    history.replaceState(null, "", "#" + view);
    setBodyView(view);
    bodyPanel.dispatchEvent(new Event("bodyviewchange"));
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => selectTab(tab));
    tab.addEventListener("keydown", event => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === "Home" ? tabs[0] : event.key === "End" ? tabs.at(-1) : tabs[1 - index];
      selectTab(next);
      next.focus({ preventScroll: true });
    });
  });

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
    if (isBody) setBodyView(updateUrl ? "strength" : viewFromHash());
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
    if (section !== "body" || bodyPanel.hidden) return applySection(section);
    const view = viewFromHash();
    if (document.getElementById(view).hidden) {
      setBodyView(view);
      bodyPanel.dispatchEvent(new Event("bodyviewchange"));
      if (location.hash === "#" + view) document.getElementById(view).scrollIntoView();
    }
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
