const player = document.querySelector("#player");
const views = document.querySelectorAll("[data-view]");
for (const view of views) {
  view.addEventListener("click", () => {
    for (const button of views) button.setAttribute("aria-pressed", String(button === view));
    const name = view.dataset.view;
    player.src = "assets/" + name + ".png";
    player.alt = view.dataset.alt;
    player.parentElement.href = player.src;
    player.parentElement.setAttribute("aria-label", "Open the " + view.textContent.trim() + " screenshot at full size");
  });
}

const viewer = document.querySelector(".viewer");
if (viewer.showModal) {
  const image = viewer.querySelector("img");
  const title = viewer.querySelector("#viewer-title");
  for (const link of document.querySelectorAll('main a[href^="assets/"][href$=".png"]')) {
    link.setAttribute("aria-haspopup", "dialog");
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      title.textContent = (link.closest("article")?.querySelector("h2, h3")
        ?? document.querySelector('[data-view][aria-pressed="true"]')).textContent.trim();
      image.alt = link.querySelector("img")?.alt ?? title.textContent + " in DS Audio";
      image.src = link.href;
      viewer.showModal();
    });
  }
  viewer.querySelector("button").addEventListener("click", () => viewer.close());
  viewer.addEventListener("click", event => {
    if (event.target === viewer) viewer.close();
  });
}

const carousel = document.querySelector(".carousel");
const track = carousel.querySelector(".highlights");
const controls = carousel.querySelector(".carousel-controls");
const positions = controls.querySelector(".positions");
const cards = [...track.children];

function stride() {
  return cards[1].offsetLeft - cards[0].offsetLeft;
}

function updatePosition() {
  const index = Math.round(track.scrollLeft / stride());
  for (const [i, dot] of [...positions.children].entries()) {
    dot.classList.toggle("active", i === index);
  }
}

function move(step) {
  const count = positions.childElementCount;
  const current = Math.round(track.scrollLeft / stride());
  const next = (current + step + count) % count;
  track.scrollTo({ left: next * stride() });
}

for (const button of controls.querySelectorAll("button")) {
  button.addEventListener("click", () => move(Number(button.dataset.step)));
}
carousel.addEventListener("keydown", event => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  move(event.key === "ArrowRight" ? 1 : -1);
});
track.addEventListener("scroll", updatePosition, { passive: true });
new ResizeObserver(() => {
  const count = 1 + Math.round((track.scrollWidth - track.clientWidth) / stride());
  positions.replaceChildren(...Array.from({ length: count }, () => document.createElement("span")));
  controls.hidden = count < 2;
  updatePosition();
}).observe(track);
