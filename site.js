const themeSwitch = document.querySelector(".theme-switch");
const themeIcon = themeSwitch.querySelector(".theme-icon");

function storedTheme() {
  try {
    return localStorage.getItem("portfolio-theme");
  } catch {
    return null;
  }
}

function applyTheme(theme) {
  const isLight = theme === "light";
  const label = isLight ? "Switch to dark theme" : "Switch to light theme";
  document.documentElement.dataset.theme = theme;
  themeSwitch.setAttribute("aria-label", label);
  themeSwitch.title = label;
  themeIcon.textContent = isLight ? "☾" : "☼";
  document.querySelector('meta[name="theme-color"]').content = isLight ? "#f6f5f0" : "#161717";
}

applyTheme(storedTheme() === "light" ? "light" : "dark");
themeSwitch.hidden = false;
themeSwitch.addEventListener("click", () => {
  const theme = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  applyTheme(theme);
  try {
    localStorage.setItem("portfolio-theme", theme);
  } catch {
    // Theme switching remains available when the browser blocks storage.
  }
});

function setupBenchmark(benchmark) {
  const controls = benchmark.querySelector(".coverage-controls");
  const buttons = [...controls.querySelectorAll("button")];
  const rankings = [...benchmark.querySelectorAll("[data-model-coverage]")];
  const note = benchmark.querySelector(".benchmark-note");

  function showRanking(minimumCoverage) {
    let rank = 0;
    for (const row of rankings) {
      const qualifies = Number(row.dataset.modelCoverage) >= minimumCoverage;
      row.hidden = !qualifies || rank >= 3;
      if (!row.hidden) {
        rank += 1;
        row.cells[0].textContent = rank;
      }
    }
    for (const button of buttons) {
      button.setAttribute("aria-pressed", Number(button.dataset.coverage) === minimumCoverage);
    }
    note.textContent = minimumCoverage === 100
      ? "33 models have results for all five benchmarks."
      : "52 models qualify at 65% minimum coverage.";
  }

  for (const button of buttons) {
    button.addEventListener("click", () => showRanking(Number(button.dataset.coverage)));
  }
  controls.hidden = false;
}

function setupCollection(collection) {
  const search = collection.querySelector("[data-search]");
  const empty = collection.querySelector("[data-empty]");
  const entries = Array.from(collection.querySelectorAll("[data-item]"), (element) => ({
    element,
    text: element.textContent.toLowerCase().replace(/\s+/g, " "),
  }));
  const viewButtons = [...collection.querySelectorAll("[data-view]")];

  search.addEventListener("input", () => {
    const terms = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    let anyMatches = false;
    for (const entry of entries) {
      const matches = terms.every((term) => entry.text.includes(term));
      entry.element.hidden = !matches;
      anyMatches ||= matches;
    }
    empty.hidden = anyMatches;
  });

  for (const button of viewButtons) {
    button.addEventListener("click", () => {
      collection.dataset.mode = button.dataset.view;
      for (const option of viewButtons) {
        option.setAttribute("aria-pressed", option === button);
      }
    });
  }
  collection.querySelector("[data-collection-tools]").hidden = false;
}

document.querySelectorAll(".benchmark").forEach(setupBenchmark);
document.querySelectorAll("[data-collection]").forEach(setupCollection);

function playSiteIntro(dialog) {
  if (!dialog.showModal || location.hash || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const seenKey = "portfolio-intro-seen-v2";
  try {
    if (sessionStorage.getItem(seenKey)) return;
  } catch {
    // The intro still works when storage is disabled.
  }

  dialog.showModal();
  const signature = dialog.querySelector(".intro-signature");
  const heading = document.getElementById("name");

  function alignTitle() {
    if (!dialog.open) return;
    const frame = dialog.getBoundingClientRect();
    const target = heading.getBoundingClientRect();
    const scale = parseFloat(getComputedStyle(heading).fontSize) / parseFloat(getComputedStyle(signature).fontSize);
    signature.style.setProperty("--intro-title-x", `${target.left - frame.left - signature.offsetLeft}px`);
    signature.style.setProperty("--intro-title-y", `${target.top - frame.top - signature.offsetTop}px`);
    signature.style.setProperty("--intro-title-scale", scale);
  }

  alignTitle();
  document.fonts?.ready.then(alignTitle);
  window.addEventListener("resize", alignTitle);
  try {
    sessionStorage.setItem(seenKey, "1");
  } catch {
    // Skip and automatic dismissal remain available.
  }

  const fallback = setTimeout(() => dialog.close(), 5300);
  dialog.addEventListener("animationend", (event) => {
    if (event.target === dialog && event.animationName === "intro-dissolve") dialog.close();
  });
  dialog.addEventListener("close", () => {
    clearTimeout(fallback);
    window.removeEventListener("resize", alignTitle);
  }, { once: true });
}

const siteIntro = document.querySelector(".site-intro");
if (siteIntro) {
  if (document.hidden) {
    document.addEventListener("visibilitychange", () => playSiteIntro(siteIntro), { once: true });
  } else {
    playSiteIntro(siteIntro);
  }
}
