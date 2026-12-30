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
