
"use strict";

// ========================================
// O P'TITES MOUETTES
// MODULE HYGIÈNE & HACCP
// ========================================

(() => {
  function render(container, establishment) {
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

      <div id="haccp-section" class="welcome-card">
        <h2>Bienvenue dans le module HACCP</h2>
        <p>Choisissez une rubrique pour commencer.</p>
      </div>
    `;
  }

  window.HACCP = { render };
})();
