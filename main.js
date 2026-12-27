// Ties the page to the valley: each [data-shot] section is a place to stand,
// and scrolling walks the camera from one to the next.
import { createWorld, blend, SHOTS, smooth, clamp } from "/world.js";

const root = document.documentElement;
const canvas = document.querySelector(".valley");
const stops = [...document.querySelectorAll("[data-shot]")];
const words = [...document.querySelectorAll("[data-pool]")];
const films = [...document.querySelectorAll(".film")];
const paper = document.querySelector(".paper");
const volcano = document.querySelector(".volcano");
const reticle = document.querySelector(".reticle");
const top = document.querySelector(".top");
const ruler = document.querySelector(".ruler");
const still = matchMedia("(prefers-reduced-motion: reduce)");

// the matrix3d that lays a w by h box over four points on the page
function pin(w, h, [a, b, c, d]) {
  const dx1 = b[0] - c[0], dx2 = d[0] - c[0], sx = a[0] - b[0] + c[0] - d[0];
  const dy1 = b[1] - c[1], dy2 = d[1] - c[1], sy = a[1] - b[1] + c[1] - d[1];
  const den = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / den, k = (dx1 * sy - sx * dy1) / den;
  return `matrix3d(${[
    (b[0] - a[0] + g * b[0]) / w, (b[1] - a[1] + g * b[1]) / w, 0, g / w,
    (d[0] - a[0] + k * d[0]) / h, (d[1] - a[1] + k * d[1]) / h, 0, k / h,
    0, 0, 1, 0, a[0], a[1], 0, 1].join()})`;
}

function start() {
  let world;
  try { world = createWorld(canvas, { onload: () => { dirty = true; } }); } catch (error) { console.error(error); }
  if (!world) { root.classList.remove("scenic"); return; }

  let cell = innerWidth < 700 ? 2 : 3, dirty = true, width = 0, height = 0, centres = [];
  let place = null, clock = 8, before = 0, slow = 0, frame = 0;
  const look = [0, 0], lean = [0, 0];

  const inner = document.body.classList.contains("inner"); // there the picture scrolls away with the page

  function measure() {
    width = root.clientWidth; height = ruler.offsetHeight;
    world.resize(width, height, cell);
    centres = stops.map((s) => { const r = s.getBoundingClientRect(); return r.top + scrollY + r.height / 2; });
    dirty = true;
  }
  // 0 is the first stop, 1 the second; the camera lingers at each one
  function wanted() {
    const y = scrollY + innerHeight / 2;
    let i = 0;
    while (i < centres.length - 1 && y > centres[i + 1]) i++;
    if (i >= centres.length - 1) return centres.length - 1;
    const t = smooth(0.24, 0.8, (y - centres[i]) / (centres[i + 1] - centres[i]));
    return still.matches ? i + Math.round(t) : i + t;
  }

  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min((now - before) / 1000, 0.1); before = now;
    if (document.hidden || (paper && paper.getBoundingClientRect().top <= 0)) return;
    const goal = wanted();
    if (still.matches) { if (goal !== place) dirty = true; place = goal; } else {
      place = place === null ? goal : goal + (place - goal) * Math.exp(-dt * 7);
      if (Math.abs(goal - place) < 0.0004) place = goal;
      clock += dt; dirty = true;
      for (const k of [0, 1]) look[k] += (lean[k] - look[k]) * (1 - Math.exp(-dt * 3));
      // coarser pixels if this device can't keep up
      if (dt > 0.03 && dt < 0.1) slow++; else slow = Math.max(0, slow - 0.5);
      if (slow > 50 && cell < 4) { cell++; slow = 0; measure(); }
    }
    const i = Math.min(Math.floor(place), stops.length - 1), j = Math.min(i + 1, stops.length - 1), t = place - i;
    const shot = blend(stops[i].dataset.shot, stops[j].dataset.shot, t), hour = shot.hour;
    const day = hour > 0.93;

    const pools = [], down = inner ? scrollY : 0;
    for (const el of words) {
      const r = el.getBoundingClientRect();
      if (r.bottom < -120 || r.top > height + 120) continue;
      const kind = el.dataset.pool;
      if (kind === "bar") continue;
      const veil = inner ? 0 : 104 - r.top; // words dissolve before they reach the menu
      el.style.maskImage = veil > 0 ? `linear-gradient(transparent ${veil - 44}px, #000 ${veil}px)` : "";
      const leaving = 1 - clamp((r.bottom + down) / 150); // let go of the picture as the words scroll off
      pools.push({ x: r.left - 6, y: r.top + down - 4, w: r.width + 12, h: r.height + 8, tone: kind === "pale" ? 0.5 : 0.19 * leaving });
    }
    const menu = top.getBoundingClientRect().top;
    pools.push({ x: 0, y: menu + down - 40, w: width, h: 62, tone: day ? 2.5 : 2 });
    if (still.matches) { // redraw when only the text has moved
      const key = pools.map((p) => p.y | 0).join();
      if (key !== tick.key) { tick.key = key; dirty = true; }
    }
    if (!dirty) return;
    dirty = false;
    root.classList.toggle("day", day);
    const view = world.draw({ shot, hour, time: clock, look, pools });

    for (const film of films) {
      const at = stops.indexOf(film.closest("[data-shot]")), away = Math.abs(place - at);
      const on = 1 - smooth(0.02, 0.1, away);
      film.style.opacity = on; film.style.visibility = on > 0 ? "visible" : "hidden";
      if (on > 0) film.style.transform = pin(film.offsetWidth, film.offsetHeight, world.SCREENS[film.dataset.film].corners.map(view.project));
    }
    const here = stops[Math.round(place)].dataset.shot, settled = Math.abs(place - Math.round(place)) < 0.2;
    if (volcano) {
      const [x, y, w] = view.project(world.CRATER);
      volcano.hidden = !(settled && w > 0 && ["dusk", "sky", "cloud", "dawn"].includes(here) && x > 0 && x < width && y > 40);
      volcano.style.transform = `translate(${x}px, ${y}px) translate(-50%, -42%)`;
    }
    if (reticle) {
      const e = view.camera.eye, [x, y] = view.project(world.ODD.map((v, k) => e[k] + v * 900));
      reticle.style.opacity = here === "sky" && settled ? 1 : 0;
      reticle.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
    }
    if (!frame++) root.classList.add("live");
  }

  measure();
  addEventListener("resize", measure);
  addEventListener("load", measure);
  document.fonts?.ready.then(measure);
  if (matchMedia("(hover: hover)").matches) addEventListener("pointermove", (e) => {
    lean[0] = (e.clientX / innerWidth - 0.5) * 2.2; lean[1] = (e.clientY / innerHeight - 0.5) * 1.2;
  }, { passive: true });
  volcano?.addEventListener("click", () => {
    if (!still.matches) world.erupt();
  });
  still.addEventListener("change", () => { dirty = true; });
  canvas.addEventListener("webglcontextlost", () => root.classList.remove("scenic", "live"));
  requestAnimationFrame((now) => { before = now; tick(now); });
}

// Alysis Benchmark: the top three at a chosen minimum coverage
for (const table of document.querySelectorAll(".benchmark")) {
  const buttons = [...table.querySelectorAll("button")], rows = [...table.querySelectorAll("[data-model-coverage]")];
  const note = table.querySelector(".note");
  for (const button of buttons) button.addEventListener("click", () => {
    const least = Number(button.dataset.coverage);
    let rank = 0;
    for (const row of rows) {
      row.hidden = Number(row.dataset.modelCoverage) < least || rank >= 3;
      if (!row.hidden) row.cells[0].textContent = ++rank;
    }
    for (const other of buttons) other.setAttribute("aria-pressed", other === button);
    note.textContent = least === 100 ? "33 models have results for all five benchmarks." : "52 models qualify at 65% minimum coverage.";
  });
  table.querySelector(".coverage").hidden = false;
}

// let the text and the still picture paint first
if (canvas) requestAnimationFrame(() => setTimeout(start, 0));
