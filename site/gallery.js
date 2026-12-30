const player = document.querySelector("#player");
const views = document.querySelectorAll("[data-view]");
for (const view of views) {
  view.addEventListener("click", () => {
    for (const button of views) button.setAttribute("aria-pressed", String(button === view));
    const name = view.dataset.view;
    player.src = "assets/" + name + ".jpg";
    player.alt = view.dataset.alt;
    player.parentElement.href = player.src;
    player.parentElement.setAttribute("aria-label", "Open the " + view.textContent.trim() + " screenshot at full size");
  });
}
