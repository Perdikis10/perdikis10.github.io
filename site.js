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

const controls = document.querySelector(".coverage-controls");
const coverageButtons = [...controls.querySelectorAll("button")];
const rankings = [...document.querySelectorAll("[data-model-coverage]")];
const coverageNote = document.querySelector(".benchmark-note");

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
  for (const button of coverageButtons) {
    button.setAttribute("aria-pressed", Number(button.dataset.coverage) === minimumCoverage);
  }
  coverageNote.textContent = minimumCoverage === 100
    ? "33 models have results for all five benchmarks."
    : "52 models qualify at 65% minimum coverage.";
}

for (const button of coverageButtons) {
  button.addEventListener("click", () => showRanking(Number(button.dataset.coverage)));
}
controls.hidden = false;
