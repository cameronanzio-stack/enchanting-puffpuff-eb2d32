// ─── FLAVOUR DATA ───────────────────────────────────────────────────────────
// Background colours are the LOCKED brand accents (one accent per product).
const flavours = [
  {
    name: "Hibiscus",
    image: "./portraits/hibiscus.webp",
    bg: "#ED0A6F",           // signature fuchsia
    textLight: true,
    tagline: "The original. The reason we exist.",
    desc: "Tart, bright, deeply floral — hibiscus on its own terms. This is where it all started, and it still holds its own.",
    note: "Tea · Syrup · Jam"
  },
  {
    name: "Orange",
    image: "./portraits/orange.webp",
    bg: "#FF5A1F",
    textLight: true,
    tagline: "Sun-forward. No artificial anything.",
    desc: "Orange that tastes like orange. Not orange-flavoured. Not orange-adjacent. Just citrus, done with integrity.",
    note: "Tea · Iced Tea · Syrup"
  },
  {
    name: "Mint",
    image: "./portraits/mint.webp",
    bg: "#00E5C7",
    textLight: false,
    tagline: "Cool. Clean. Cuts right through.",
    desc: "The palate reset. Mint that wakes you up rather than reminding you of toothpaste. Works hot or stone cold.",
    note: "Tea · Iced Tea · Syrup"
  },
  {
    name: "Lavender",
    image: "./portraits/lavender.webp",
    bg: "#8B3DFF",
    textLight: true,
    tagline: "Soft but not shy.",
    desc: "Floral without being fussy. The one that surprises people who thought they wouldn't like it.",
    note: "Tea · Syrup"
  },
  {
    name: "Lemongrass",
    image: "./portraits/lemongrass.webp",
    bg: "#B6FF1A",
    textLight: false,           // acid lime is bright — dark text reads best
    tagline: "Aromatic. A little unexpected.",
    desc: "Citrusy and aromatic, with a freshness that lingers. Pairs with food, conversation, or absolutely nothing at all.",
    note: "Tea · Iced Tea · Syrup"
  },
  {
    name: "Liquorice & Star Anise",
    image: "./portraits/liquorice.webp",
    bg: "#1A1A2E",
    textLight: true,
    tagline: "Not for the timid.",
    desc: "Bold, aniseed, deeply warming. Once you're converted, you stay converted. Dark tea drinkers — this one's yours.",
    note: "Tea · Syrup"
  },
  {
    name: "Fig",
    image: "./portraits/fig.webp",
    bg: "#9B1B6E",              // berry-purple — separated from the fuchsia signature
    textLight: true,
    tagline: "Dark, jammy, earthy.",
    desc: "Fig brings depth. Especially good as a jam — we're just saying. Complex enough to deserve a second cup.",
    note: "Tea · Jam · Syrup"
  },
  {
    name: "Galangal",
    image: "./portraits/galangal.webp",
    bg: "#FFB400",
    textLight: false,
    tagline: "Sharper than ginger. Bolder than expected.",
    desc: "Cousin of ginger, with more to say. An acquired taste that tends to stay acquired — our most adventurous flavour.",
    note: "Tea · Syrup"
  }
];

// ─── BUILD FLAVOUR CARDS ────────────────────────────────────────────────────
function buildFlavourCards() {
  const grid = document.getElementById('flavours-grid');
  if (!grid) return;

  grid.innerHTML = flavours.map((f, i) => `
    <article class="flavour-card" style="--card-bg:${f.bg}; --card-text:${f.textLight ? '#fff' : '#1a1a2e'};" data-index="${i}">
      <div class="flavour-card__img-zone" style="background:${f.bg}">
        <img src="${f.image}" alt="${f.name} — HiBiscuit" loading="lazy">
      </div>
      <div class="flavour-card__body">
        <p class="flavour-card__note">${f.note}</p>
        <h3 class="flavour-card__name">${f.name}</h3>
        <p class="flavour-card__tagline">${f.tagline}</p>
        <p class="flavour-card__desc">${f.desc}</p>
        <a href="https://wa.me/27665407234?text=HiBiscuit.%20I'd%20like%20to%20order%20the%20${encodeURIComponent(f.name)}%20range."
           class="flavour-card__cta" target="_blank" rel="noopener">
          Order this flavour →
        </a>
      </div>
    </article>
  `).join('');
}

// ─── TAB SWITCHING ──────────────────────────────────────────────────────────
function initTabs() {
  const allTabs   = document.querySelectorAll('[data-tab]');
  const allPanels = document.querySelectorAll('.tab-panel');
  const navTabs   = document.querySelectorAll('.nav__tab');

  function switchTo(tabId) {
    allPanels.forEach(p => p.classList.remove('active'));
    navTabs.forEach(t => t.classList.remove('active'));
    const panel = document.getElementById('tab-' + tabId);
    const tab   = document.querySelector(`.nav__tab[data-tab="${tabId}"]`);
    if (panel) panel.classList.add('active');
    if (tab)   tab.classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    document.getElementById('nav-tabs')?.classList.remove('open');
  }

  allTabs.forEach(el => {
    el.addEventListener('click', () => {
      const target = el.dataset.tab;
      if (target) switchTo(target);
    });
  });
}

// ─── MOBILE HAMBURGER ───────────────────────────────────────────────────────
function initHamburger() {
  const btn  = document.getElementById('hamburger');
  const menu = document.getElementById('nav-tabs');
  btn?.addEventListener('click', () => {
    const open = menu?.classList.toggle('open');
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
}

// ─── NAV SCROLL BEHAVIOUR ───────────────────────────────────────────────────
function initNavScroll() {
  const nav = document.getElementById('nav');
  window.addEventListener('scroll', () => {
    nav.classList.toggle('scrolled', window.scrollY > 40);
  }, { passive: true });
}

// ─── INIT ───────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  buildFlavourCards();
  initTabs();
  initHamburger();
  initNavScroll();
});
