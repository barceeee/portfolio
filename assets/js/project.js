import { h, has, safeUrl, loadSite, initNav, renderBrand, renderFooter, setCanonical, devNote, reducedMotion, pauseHeroWhenOffscreen, loadLanguages, repoLanguages, languageBar, linkAttrs } from "./common.js";

const main = document.getElementById("main");

init().catch((err) => {
  console.error(err);
  main.replaceChildren(h("p", { class: "state" }, "Couldn’t load this case study."));
});

function currentSlug() {
  const fromPath = location.pathname.match(/^\/projects\/([^/]+)\/?$/);
  if (fromPath) return decodeURIComponent(fromPath[1]);
  return new URLSearchParams(location.search).get("slug") || "";
}

async function init() {
  initNav();
  const { profile, categories } = await loadSite();
  renderBrand(profile);
  renderFooter(profile);
  setCanonical(profile);

  const gh = await loadLanguages();
  const slug = currentSlug();
  const item = categories.filter((c) => c.caseStudies).flatMap((c) => c.items).find((i) => i.slug === slug);
  if (!item) {
    document.title = "Not found";
    main.replaceChildren(h("div", { class: "state" },
      h("h1", { class: "hero__title" }, "Not found"),
      h("p", {}, "This case study doesn’t exist (yet)."),
      h("a", { class: "btn btn--primary", href: "/" }, "Back to portfolio")));
    return;
  }
  const pageTitle = `${item.shortTitle || item.title}${profile.name ? ` — ${profile.name}` : ""}`;
  const pageDesc = item.description || item.title;
  document.title = pageTitle;
  document.querySelector('meta[name="description"]')?.setAttribute("content", pageDesc);
  document.querySelector('meta[property="og:title"]')?.setAttribute("content", pageTitle);
  document.querySelector('meta[property="og:description"]')?.setAttribute("content", pageDesc);
  if (safeUrl(item.image) && profile.siteUrl) {
    document.querySelector('meta[property="og:image"]')?.setAttribute("content", profile.siteUrl.replace(/\/$/, "") + safeUrl(item.image));
  }
  render(item, gh);
}

function render(item, gh) {
  const cs = item.caseStudy || {};
  const live = safeUrl(cs.liveUrl), repo = safeUrl(cs.repoUrl), demo = safeUrl(cs.demoUrl);
  const meta = [item._cat.title, item.role, item.client, item.date].filter(has).join(" · ");
  const missing = [
    !has(cs.problem) && "caseStudy.problem",
    !has(item.techStack) && "techStack",
    !(cs.features || []).every((f) => has(f.description)) && "caseStudy.features[].description",
    !has(cs.outcomes) && "caseStudy.outcomes",
    !has(item.date) && "date",
    !has(item.role) && "role",
  ].filter(Boolean);

  const cover = safeUrl(item.image);
  const hero = h("section", { class: `study-hero${cover ? " hero--cover" : ""}`, style: `--hue:${item._cat.hue}` },
    h("div", { class: "hero__art", "aria-hidden": "true" },
      cover ? h("img", { class: "hero__cover", src: cover, alt: "", style: /^[a-z0-9% .-]+$/i.test(item.imagePosition || "") ? `object-position:${item.imagePosition}` : null }) : null,
      h("span", { class: "hero__blob hero__blob--a" }), h("span", { class: "hero__blob hero__blob--b" })),
    h("a", { class: "back-link", href: "/" }, "← Back to portfolio"),
    h("p", { class: "hero__eyebrow reveal" }, h("b", {}, item.badge || "Case study"), meta ? ` · ${meta}` : ""),
    h("h1", { class: "hero__title reveal", style: "--delay:80ms" }, item.shortTitle || item.title),
    item.shortTitle ? h("p", { class: "hero__subtitle reveal", style: "--delay:140ms" }, item.title) : null,
    has(item.description) ? h("p", { class: "hero__desc reveal", style: "--delay:200ms" }, item.description) : null,
    (live || repo || demo) ? h("div", { class: "hero__actions reveal", style: "--delay:260ms" },
      demo ? h("a", { class: "btn btn--primary", href: demo, ...linkAttrs(demo) }, "▶ Play the demo") : null,
      live ? h("a", { class: `btn ${demo ? "btn--ghost" : "btn--primary"}`, href: live, ...linkAttrs(live) }, "Live site ↗") : null,
      repo ? h("a", { class: "btn btn--ghost", href: repo, ...linkAttrs(repo) }, "Source code ↗") : null) : null);

  // Story on the left, project details on the right (stacked on narrow screens).
  const story = [
    missing.length ? devNote(`Still empty in data/${item._cat.file}: ${missing.join(", ")}. Empty sections are hidden on the live site.`) : null,
    demo && demoBlock(item, demo, cover),
    has(cs.problem) && block("The problem", h("p", {}, cs.problem)),
    has(cs.architecture) && block("System architecture", h("ol", { class: "arch-flow" }, cs.architecture.map((step, i) =>
      h("li", { class: "reveal", style: `--delay:${i * 70}ms` },
        h("span", { class: "arch-flow__step" }, `0${i + 1}`),
        h("div", {}, h("h3", {}, step.layer), h("p", {}, step.detail)))))),
    has(cs.features) && block("Key features", h("ul", { class: "features" }, cs.features.map((f, i) =>
      h("li", { class: "reveal", style: `--delay:${i * 60}ms` }, h("h3", {}, f.title), has(f.description) ? h("p", {}, f.description) : null)))),
    has(cs.outcomes) && block("Outcomes", h("ul", { class: "outcomes" }, cs.outcomes.map((o) => h("li", {}, o)))),
    has(cs.images) && block("Gallery", h("div", { class: "gallery" }, cs.images.filter((img) => safeUrl(img.src)).map((img) =>
      h("img", { src: safeUrl(img.src), alt: img.alt || "", loading: "lazy" })))),
  ].filter(Boolean);

  const facts = [["Role", item.role], ["Client", item.client], ["Team", item.team], ["Adviser", item.adviser],
    ["School", item._cat.id === "capstone" ? item.issuer : null], ["Timeline", item.date]].filter(([, v]) => has(v));
  const details = [
    facts.length && h("section", { class: "reveal study__card" }, h("h2", {}, "Project details"),
      h("dl", { class: "facts" }, facts.flatMap(([k, v]) => [h("dt", {}, k), h("dd", {}, v)]))),
    has(item.techStack) && h("section", { class: "reveal study__card" }, h("h2", {}, "Tech stack"),
      h("ul", { class: "chips" }, item.techStack.map((t) => h("li", {}, t)))),
    item.repo && repoLanguages(gh, item.repo) && h("section", { class: "reveal study__card" }, h("h2", {}, "Languages"),
      languageBar(repoLanguages(gh, item.repo), { caption: "Share of code in the repository, as GitHub counts it" })),
  ].filter(Boolean);

  main.replaceChildren(hero, h("div", { class: `study${details.length ? " study--split" : ""}` },
    h("div", { class: "study__main" }, story),
    details.length ? h("aside", { class: "study__aside", "aria-label": "Project details" }, details) : null));
  reveal();
  pauseHeroWhenOffscreen();
}

/** Playable demo (e.g. a Unity WebGL build): one click opens it full screen and it starts by itself. */
function demoBlock(item, url, poster) {
  return h("section", { class: "reveal", id: "demo" },
    h("h2", {}, "Play the demo"),
    h("a", { class: "demo__stage", href: url, ...linkAttrs(url), "aria-label": `Play the ${item.shortTitle || item.title} demo full screen` },
      poster ? h("img", { class: "demo__poster", src: poster, alt: "" }) : null,
      h("span", { class: "demo__play" },
        h("span", { class: "demo__icon", "aria-hidden": "true" }, "▶"),
        h("span", {}, "Play in your browser"),
        h("small", {}, item.caseStudy.demoNote || "Opens full screen (one-time download). Works best on a computer."))));
}

function block(title, body) {
  return h("section", { class: "reveal" }, h("h2", {}, title), body);
}

function reveal() {
  const els = document.querySelectorAll(".reveal");
  if (reducedMotion() || !("IntersectionObserver" in window)) { els.forEach((e) => e.classList.add("is-in")); return; }
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
  }), { threshold: 0.1 });
  els.forEach((e) => io.observe(e));
}
