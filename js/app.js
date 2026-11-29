
"use strict";

(() => {
  const cards = document.querySelectorAll("[data-establishment]");
  const message = document.getElementById("selection-message");

  let selectedEstablishment = "";

  cards.forEach((card) => {
    card.addEventListener("click", () => {
      selectedEstablishment = card.dataset.establishment;

      cards.forEach((item) => {
        const active = item === card;

        item.classList.toggle("selected", active);
        item.setAttribute("aria-pressed", String(active));
      });

      message.textContent =
        selectedEstablishment +
        " sélectionné. Cet espace sera activé lors de la prochaine étape.";
    });
  });
})();
