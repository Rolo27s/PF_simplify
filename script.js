const RNG_MIN = 0;
const RNG_MAX = 100;
const DEFAULT_INTERVAL_SECONDS = 15;

const rngValue = document.querySelector("#rng-value");
const rngInterval = document.querySelector("#rng-interval");
const rngRefresh = document.querySelector("#rng-refresh");
const themeToggle = document.querySelector("#theme-toggle");
const rangesGrid = document.querySelector("#ranges-grid");
const rangeTemplate = document.querySelector("#range-template");
const statusMessage = document.querySelector("#status");

let rngTimer;
let zoomedRangeCard = null;

function generateRandomNumber() {
  const value = new Uint32Array(1);
  crypto.getRandomValues(value);
  rngValue.value = String(
    RNG_MIN + Math.floor((value[0] / 2 ** 32) * (RNG_MAX - RNG_MIN + 1)),
  );
}

function getIntervalMilliseconds() {
  const seconds = Number(rngInterval.value);
  if (!Number.isFinite(seconds) || seconds < Number(rngInterval.min)) {
    return DEFAULT_INTERVAL_SECONDS * 1000;
  }

  return Math.min(seconds, Number(rngInterval.max)) * 1000;
}

function scheduleRng() {
  window.clearInterval(rngTimer);
  rngTimer = window.setInterval(generateRandomNumber, getIntervalMilliseconds());
}

function updateThemeButton() {
  const isDark = document.documentElement.dataset.theme === "dark";
  themeToggle.setAttribute(
    "aria-label",
    isDark ? "Cambiar a modo día" : "Cambiar a modo noche",
  );
}

function toggleTheme() {
  const isDark = document.documentElement.dataset.theme === "dark";
  const nextTheme = isDark ? "light" : "dark";
  document.documentElement.dataset.theme = nextTheme;
  localStorage.setItem("theme", nextTheme);
  updateThemeButton();
}

function setSavedTheme() {
  const savedTheme = localStorage.getItem("theme");
  if (savedTheme === "light" || savedTheme === "dark") {
    document.documentElement.dataset.theme = savedTheme;
  }
  updateThemeButton();
}

function createRangeCard(range) {
  const card = rangeTemplate.content.cloneNode(true);
  const article = card.querySelector("article");
  const image = card.querySelector("img");

  card.querySelector("h3").textContent = range.title;
  if (typeof range.blockStyle === "string" && range.blockStyle.trim() !== "") {
    article.classList.add(`range-card--${range.blockStyle.trim()}`);
  }
  article.tabIndex = 0;
  article.setAttribute("role", "button");
  article.setAttribute("aria-pressed", "false");
  article.setAttribute("aria-label", `Ampliar rango ${range.title}`);
  image.src = range.src;
  image.alt = range.alt || `Visualización del rango ${range.title}`;
  return card;
}

function updateRangeCardAccessibility(card, isZoomed) {
  const title = card.querySelector("h3")?.textContent?.trim() || "rango";
  card.setAttribute("aria-pressed", String(isZoomed));
  card.setAttribute(
    "aria-label",
    isZoomed ? `Reducir rango ${title}` : `Ampliar rango ${title}`,
  );
}

function closeZoomedRange() {
  if (!zoomedRangeCard) {
    return;
  }
  zoomedRangeCard.classList.remove("range-card--zoomed");
  updateRangeCardAccessibility(zoomedRangeCard, false);
  zoomedRangeCard = null;
  document.body.classList.remove("zoom-active");
}

function toggleRangeZoom(card) {
  if (zoomedRangeCard && zoomedRangeCard !== card) {
    zoomedRangeCard.classList.remove("range-card--zoomed");
    updateRangeCardAccessibility(zoomedRangeCard, false);
  }

  const isNowZoomed = !card.classList.contains("range-card--zoomed");
  card.classList.toggle("range-card--zoomed", isNowZoomed);
  updateRangeCardAccessibility(card, isNowZoomed);
  zoomedRangeCard = isNowZoomed ? card : null;
  document.body.classList.toggle("zoom-active", Boolean(zoomedRangeCard));
}

async function loadRanges() {
  try {
    const response = await fetch("assets/ranges.json");
    if (!response.ok) {
      throw new Error(`No se pudo cargar el manifiesto (${response.status}).`);
    }

    const manifest = await response.json();
    if (!Array.isArray(manifest.ranges)) {
      throw new TypeError('El manifiesto debe incluir una lista "ranges".');
    }

    for (const range of manifest.ranges) {
      if (
        typeof range.title !== "string" ||
        typeof range.src !== "string" ||
        range.title.trim() === "" ||
        range.src.trim() === ""
      ) {
        throw new Error('Cada rango debe incluir "title" y "src".');
      }
      rangesGrid.append(createRangeCard(range));
    }

    statusMessage.hidden = true;
    if (manifest.ranges.length === 0) {
      statusMessage.hidden = false;
      statusMessage.textContent = "Aún no hay rangos configurados en assets/ranges.json.";
    }
  } catch (error) {
    statusMessage.hidden = false;
    statusMessage.classList.add("error");
    statusMessage.textContent = error instanceof Error
      ? error.message
      : "No se pudieron cargar los rangos.";
  }
}

rngRefresh.addEventListener("click", generateRandomNumber);
rngInterval.addEventListener("change", scheduleRng);
rngInterval.addEventListener("input", () => {
  if (rngInterval.validity.valid) {
    scheduleRng();
  }
});
themeToggle.addEventListener("click", toggleTheme);
rangesGrid.addEventListener("click", (event) => {
  const card = event.target.closest(".range-card");
  if (!card || !rangesGrid.contains(card)) {
    return;
  }
  toggleRangeZoom(card);
});
rangesGrid.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" && event.key !== " ") {
    return;
  }
  const card = event.target.closest(".range-card");
  if (!card || !rangesGrid.contains(card)) {
    return;
  }
  event.preventDefault();
  toggleRangeZoom(card);
});
document.addEventListener("click", (event) => {
  if (!zoomedRangeCard) {
    return;
  }
  if (event.target.closest(".range-card--zoomed")) {
    return;
  }
  closeZoomedRange();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeZoomedRange();
  }
});

setSavedTheme();
generateRandomNumber();
scheduleRng();
await loadRanges();
