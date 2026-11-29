
"use strict";

// ========================================
// O P'TITES MOUETTES
// MODULE HYGIÈNE & HACCP
// ========================================

(() => {
  const equipment = [
    { name: "Frigo cuisine", min: 0, max: 4 },
    { name: "Frigo biberonnerie", min: 0, max: 4 },
    { name: "Congélateur", min: -40, max: -18 },
    { name: "Frigo plats témoins", min: 0, max: 3 }
  ];

  function render(container, establishment) {
    container.innerHTML = `
      <section class="welcome-card">
        <span class="welcome-icon">🌡️</span>
        <h2>Suivi des températures</h2>
        <p>Établissement de ${establishment}</p>
      </section>

      <section class="welcome-card">
        <h2>Nouveau relevé</h2>

        <form id="haccp-temp-form">

          <label for="haccp-equipment">Équipement</label>
          <select id="haccp-equipment" required>
            ${equipment.map((item, index) => `
              <option value="${index}">
                ${item.name} (${item.min} à ${item.max} °C)
              </option>
            `).join("")}
          </select>

          <label for="haccp-temperature">Température mesurée (°C)</label>
          <input
            id="haccp-temperature"
            type="number"
            step="0.1"
            required
            placeholder="Ex : 3.5"
          >

          <div id="haccp-temp-status"></div>

          <div id="haccp-corrective-wrapper" hidden>
            <label for="haccp-corrective">
              Action corrective obligatoire
            </label>
            <textarea
              id="haccp-corrective"
              rows="3"
              placeholder="Décrire l'action effectuée..."
            ></textarea>
          </div>

          <label for="haccp-operator">Nom de l'opérateur</label>
          <input
            id="haccp-operator"
            type="text"
            required
            placeholder="Nom et prénom"
          >

          <button type="submit" class="primary-button">
            Enregistrer le relevé
          </button>

          <p id="haccp-temp-message"></p>
        </form>
      </section>

      <button
        type="button"
        class="logout-button"
        id="haccp-back"
      >
        ← Retour au menu HACCP
      </button>
    `;

    const form = container.querySelector("#haccp-temp-form");
    const selector = container.querySelector("#haccp-equipment");
    const temperature = container.querySelector("#haccp-temperature");
    const status = container.querySelector("#haccp-temp-status");
    const correctiveWrapper = container.querySelector("#haccp-corrective-wrapper");
    const corrective = container.querySelector("#haccp-corrective");
    const message = container.querySelector("#haccp-temp-message");

    function checkTemperature() {
      const item = equipment[Number(selector.value)];
      const value = Number(temperature.value);

      if (temperature.value === "") {
        status.textContent = "";
        correctiveWrapper.hidden = true;
        corrective.required = false;
        return;
      }

      const normal = value >= item.min && value <= item.max;

      status.textContent = normal
        ? "✅ Température conforme"
        : "⚠️ Température hors norme";

      status.style.color = normal ? "green" : "red";

      correctiveWrapper.hidden = normal;
      corrective.required = !normal;
    }

    selector.addEventListener("change", checkTemperature);
    temperature.addEventListener("input", checkTemperature);

    form.addEventListener("submit", (event) => {
      event.preventDefault();

      checkTemperature();

      if (!form.reportValidity()) return;

      message.textContent =
        "Formulaire prêt. La sauvegarde sera activée à la prochaine étape.";
    });

    container.querySelector("#haccp-back").addEventListener("click", () => {
      window.HACCP.renderMenu(container, establishment);
    });
  }

  function renderMenu(container, establishment) {
    container.innerHTML = `
      <section class="welcome-card">
        <span class="welcome-icon">🌡️</span>
        <h2>Suivi de l'hygiène alimentaire</h2>
        <p>Établissement de ${establishment}</p>
      </section>

      <div class="dashboard-grid">
        <button class="dashboard-card" type="button" id="haccp-temperatures">
          <span class="dashboard-icon">🌡️</span>
          <strong>Températures</strong>
          <span>Contrôles et relevés</span>
        </button>

        <button class="dashboard-card" type="button" id="haccp-samples">
          <span class="dashboard-icon">🍽️</span>
          <strong>Plats témoins</strong>
          <span>Suivi et conservation</span>
        </button>
      </div>
    `;

    container.querySelector("#haccp-temperatures").addEventListener("click", () => {
      render(container, establishment);
    });
  }

  window.HACCP = {
    render: renderMenu,
    renderMenu
  };

})();
