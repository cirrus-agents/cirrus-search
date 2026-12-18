const peerMatrix = document.querySelector('.peer-matrix');
const peerBody = peerMatrix.querySelector('.peer-rows');
const metricHeadings = [...peerMatrix.tHead.rows[0].cells].slice(1);
const systemRows = [...peerMatrix.tBodies].flatMap(body => [...body.rows]);

for (const heading of metricHeadings) {
  const column = heading.cellIndex;
  const score = row => parseFloat(row.cells[column].textContent);
  const ranked = systemRows.map(score).filter(Number.isFinite).sort((a, b) => b - a);
  const lowest = ranked.at(-1);
  const range = ranked[0] - lowest;

  for (const row of systemRows) {
    const tile = row.cells[column].querySelector('.score-tile');
    if (!tile) continue;
    const value = score(row);
    const rank = ranked.indexOf(value) + 1;
    tile.classList.toggle('column-leader', rank === 1);
    const intensity = range ? (value - lowest) / range : 1;
    tile.style.setProperty('--heat-opacity', 0.035 + 0.38 * intensity ** 1.25);
    const rankLabel = 'Rank ' + rank + ' of ' + ranked.length + ' reported results';
    tile.title = tile.title ? rankLabel + ' · ' + tile.title : rankLabel;
    if (rank <= 3) {
      const badge = document.createElement('small');
      badge.textContent = '#' + rank;
      tile.append(badge);
    }
  }

  const label = heading.querySelector('span');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'peer-sort';
  button.setAttribute('aria-label', 'Sort comparison models by ' + label.textContent);
  label.replaceWith(button);
  button.append(label);
  button.addEventListener('click', () => {
    const descending = heading.getAttribute('aria-sort') !== 'descending';
    const rows = [...peerBody.rows].sort((a, b) => {
      const aScore = score(a);
      const bScore = score(b);
      if (Number.isNaN(aScore) || Number.isNaN(bScore)) {
        return Number.isNaN(aScore) - Number.isNaN(bScore);
      }
      return descending ? bScore - aScore : aScore - bScore;
    });
    peerBody.append(...rows);
    for (const other of metricHeadings) other.removeAttribute('aria-sort');
    heading.setAttribute('aria-sort', descending ? 'descending' : 'ascending');
  });
}

const projectNav = document.querySelector('.project-nav');
const navRail = projectNav.closest('.nav-rail');
const mainContent = document.querySelector('main');
const sectionList = projectNav.querySelector('.nav-links');
const sectionToggle = projectNav.querySelector('.section-toggle');
const sectionLabel = sectionToggle.querySelector('span');
const narrowViewport = window.matchMedia('(max-width: 640px)');
const sectionLinks = [...sectionList.querySelectorAll('a')];
const sections = sectionLinks.map(link => document.getElementById(link.hash.slice(1)));
// Clip the light lettering together with the dark fill so text stays legible mid-slide.
const navHighlight = document.createElement('div');
navHighlight.className = 'nav-highlight';
navHighlight.setAttribute('aria-hidden', 'true');
for (const link of sectionLinks) {
  const label = document.createElement('span');
  label.textContent = link.textContent;
  navHighlight.append(label);
}
sectionList.append(navHighlight);
let currentLink;
let framePending = false;

function closeSectionMenu() {
  sectionToggle.setAttribute('aria-expanded', 'false');
}

sectionToggle.addEventListener('click', () => {
  const open = sectionToggle.getAttribute('aria-expanded') === 'true';
  sectionToggle.setAttribute('aria-expanded', String(!open));
});
projectNav.addEventListener('keydown', event => {
  if (event.key === 'Escape' && sectionToggle.getAttribute('aria-expanded') === 'true') {
    closeSectionMenu();
    sectionToggle.focus({ preventScroll: true });
  }
});
document.addEventListener('click', event => {
  if (sectionToggle.getAttribute('aria-expanded') !== 'true') return;
  if (!projectNav.contains(event.target) || event.target.closest('a')) {
    if (sectionList.contains(event.target)) sectionToggle.focus({ preventScroll: true });
    closeSectionMenu();
  }
});
projectNav.addEventListener('focusout', event => {
  if (!projectNav.contains(event.relatedTarget)) closeSectionMenu();
});

function updateNavigation() {
  framePending = false;
  const readingLine = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) + 1;
  const tops = sections.map(section => section.getBoundingClientRect().top);
  let index = 0;
  for (let i = 1; i < tops.length; i++) {
    if (tops[i] <= readingLine) index = i;
  }
  const scrollRange = document.documentElement.scrollHeight - document.documentElement.clientHeight;
  const atBottom = scrollY > 0 && scrollY >= scrollRange - 1;
  const readingProgress = scrollRange > 0 ? Math.min(1, Math.max(0, scrollY / scrollRange)) : 0;
  navRail.style.setProperty('--reading-progress', atBottom ? 1 : readingProgress);
  if (atBottom) {
    // A short final section can leave more than one anchor visible at the scroll limit.
    const target = sectionLinks.findIndex(link => link.hash === location.hash);
    index = target > 0 && tops[target] >= readingLine - 2 ? target : sections.length - 1;
  }

  const link = sectionLinks[index];
  const progress = Math.min(1, Math.max(0, scrollY / (innerHeight * .6)));
  // The reading line stays fixed when the phone header folds into one row.
  const onPaper = tops[1] <= readingLine;
  const compact = narrowViewport.matches && onPaper;
  const focused = document.activeElement;
  const enteringCompact = compact && !navRail.classList.contains('on-paper');
  navRail.classList.toggle('on-paper', onPaper);
  projectNav.style.setProperty('--scroll-progress', progress.toFixed(3));
  // Clip the article at a shared reading edge as it scrolls up to the capsule.
  const readingEdge = projectNav.getBoundingClientRect().bottom + 10;
  const clipTop = readingEdge - mainContent.getBoundingClientRect().top;
  mainContent.style.clipPath = clipTop > 0 ? `inset(${clipTop}px -16px -16px)` : '';
  if (!compact) {
    closeSectionMenu();
    if (focused === sectionToggle) link.focus({ preventScroll: true });
    sectionList.style.setProperty('--pill-start', link.offsetLeft + 'px');
    sectionList.style.setProperty('--pill-width', link.offsetWidth + 'px');
  } else if (enteringCompact && sectionList.contains(focused)) {
    sectionToggle.focus({ preventScroll: true });
  }
  if (link !== currentLink) {
    currentLink?.removeAttribute('aria-current');
    link.setAttribute('aria-current', 'location');
    sectionLabel.textContent = link.textContent;
    sectionToggle.setAttribute('aria-label', 'Choose a section. Current section: ' + link.textContent);
    currentLink = link;
  }
}

function scheduleNavigation() {
  if (framePending) return;
  framePending = true;
  requestAnimationFrame(updateNavigation);
}

updateNavigation();
requestAnimationFrame(() => sectionList.classList.add('has-selection'));
window.addEventListener('scroll', scheduleNavigation, { passive: true });
window.addEventListener('resize', scheduleNavigation);
window.addEventListener('hashchange', scheduleNavigation);
window.addEventListener('pageshow', scheduleNavigation);
const navigationLayout = new ResizeObserver(scheduleNavigation);
navigationLayout.observe(projectNav);
navigationLayout.observe(mainContent);
document.fonts.ready.then(scheduleNavigation);
