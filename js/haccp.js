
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

  let unsubscribeTemps = null;

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  function localDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function render(container, establishment) {
    if (unsubscribeTemps) {
      unsubscribeTemps();
      unsubscribeTemps = null;
    }

    container.innerHTML = `
      <section class="welcome-card">
        <span class="welcome-icon">🌡️</span>
        <h2>Suivi des températures</h2>
        <p>Établissement de ${escapeHTML(establishment)}</p>
      </section>

      <div class="haccp-tabs">
        <button type="button" class="haccp-tab active"
          data-tab="form">
          ＋ Nouveau relevé
        </button>
        <button type="button" class="haccp-tab"
          data-tab="history">
          ☷ Historique
        </button>
      </div>

      <section class="haccp-panel" id="haccp-form-panel">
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
            <input id="haccp-temperature"
              type="number" step="0.1" required
              placeholder="Ex : 3.5">

            <div id="haccp-temp-status"></div>

            <div id="haccp-corrective-wrapper" hidden>
              <label for="haccp-corrective">
                Action corrective obligatoire
              </label>
              <textarea id="haccp-corrective" rows="3"
                placeholder="Décrire l'action effectuée..."></textarea>
            </div>

            <label for="haccp-operator">Nom de l'opérateur</label>
            <input id="haccp-operator" type="text"
              required placeholder="Nom et prénom">

            <button type="submit" class="primary-button"
              id="haccp-save-button">
              Enregistrer le relevé
            </button>

            <p id="haccp-temp-message"></p>
          </form>
        </section>
      </section>

      <section class="haccp-panel" id="haccp-history-panel" hidden>
        <section class="welcome-card">
          <h2>📋 Historique des relevés</h2>

          <div class="haccp-filters">
            <button type="button" data-filter="today" class="primary-button">
              Aujourd'hui
            </button>
            <button type="button" data-filter="week" class="logout-button">
              7 jours
            </button>
            <button type="button" data-filter="all" class="logout-button">
              Tout
            </button>
          </div>

          <div id="haccp-temp-list">Chargement des relevés...</div>
        </section>
      </section>

      <button type="button" class="logout-button" id="haccp-back">
        ← Retour au menu HACCP
      </button>
    `;

    const form = container.querySelector("#haccp-temp-form");
    const selector = container.querySelector("#haccp-equipment");
    const temperature = container.querySelector("#haccp-temperature");
    const status = container.querySelector("#haccp-temp-status");
    const correctiveWrapper = container.querySelector("#haccp-corrective-wrapper");
    const corrective = container.querySelector("#haccp-corrective");
    const operator = container.querySelector("#haccp-operator");
    const message = container.querySelector("#haccp-temp-message");
    const saveButton = container.querySelector("#haccp-save-button");
    const list = container.querySelector("#haccp-temp-list");
    const filterButtons = container.querySelectorAll("[data-filter]");
    const tabButtons = container.querySelectorAll("[data-tab]");
    const formPanel = container.querySelector("#haccp-form-panel");
    const historyPanel = container.querySelector("#haccp-history-panel");

    let allRecords = [];
    let activeFilter = "today";

    // NAVIGATION ENTRE LES ONGLETS
    tabButtons.forEach(button => {
      button.addEventListener("click", () => {
        const tab = button.dataset.tab;

        tabButtons.forEach(item => {
          item.classList.toggle("active", item === button);
        });

        formPanel.hidden = tab !== "form";
        historyPanel.hidden = tab !== "history";
      });
    });

    // CONTRÔLE DES TEMPÉRATURES
    function checkTemperature() {
      const item = equipment[Number(selector.value)];

      if (temperature.value === "") {
        status.textContent = "";
        correctiveWrapper.hidden = true;
        corrective.required = false;
        return;
      }

      const value = Number(temperature.value);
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

    // AFFICHAGE DE L'HISTORIQUE
    function displayRecords() {
      const now = new Date();
      const todayKey = localDateKey(now);

      const weekStart = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - 6
      );

      const filtered = allRecords.filter(record => {
        if (!record.ts) return activeFilter === "all";

        const recordDate = new Date(record.ts);

        if (Number.isNaN(recordDate.getTime())) return false;

        if (activeFilter === "today") {
          return localDateKey(recordDate) === todayKey;
        }

        if (activeFilter === "week") {
          return recordDate >= weekStart && recordDate <= now;
        }

        return true;
      });

      filterButtons.forEach(button => {
        const active = button.dataset.filter === activeFilter;
        button.className = active ? "primary-button" : "logout-button";
      });

      if (!filtered.length) {
        list.textContent = "Aucun relevé pour cette période.";
        return;
      }

      list.innerHTML = filtered.map(record => {
        const date = record.ts
          ? new Date(record.ts).toLocaleString("fr-FR")
          : "Date inconnue";

        return `
          <div class="haccp-record">
            <strong>${escapeHTML(record.equip || record.label || "Contrôle")}</strong>
            <p><strong>${escapeHTML(record.value)} °C</strong></p>
            <p>${escapeHTML(date)}</p>
            <p>Opérateur : ${escapeHTML(record.operator)}</p>
            <p>${record.outOfRange
              ? "⚠️ Hors norme"
              : "✅ Conforme"}</p>
            ${record.action
              ? `<p>Action : ${escapeHTML(record.action)}</p>`
              : ""}
          </div>
        `;
      }).join("");
    }

    filterButtons.forEach(button => {
      button.addEventListener("click", () => {
        activeFilter = button.dataset.filter;
        displayRecords();
      });
    });

    // HISTORIQUE FIREBASE
    if (!window.db) {
      list.textContent = "Connexion à Firebase indisponible.";
    } else {
      unsubscribeTemps = window.db
        .collection("temps")
        .where("establishment", "==", establishment)
        .onSnapshot(snapshot => {
          allRecords = [];

          snapshot.forEach(doc => {
            allRecords.push({ id: doc.id, ...doc.data() });
          });

          allRecords.sort((a, b) =>
            new Date(b.ts).getTime() - new Date(a.ts).getTime()
          );

          displayRecords();
        }, error => {
          console.error("Erreur historique HACCP :", error);
          list.textContent = "Impossible de charger les relevés.";
        });
    }

    // ENREGISTREMENT FIREBASE
    form.addEventListener("submit", async event => {
      event.preventDefault();
      checkTemperature();

      if (!form.reportValidity()) return;

      if (!window.db) {
        message.textContent = "Erreur : Firebase indisponible.";
        return;
      }

      const item = equipment[Number(selector.value)];
      const value = Number(temperature.value);
      const outOfRange = value < item.min || value > item.max;

      const record = {
        establishment,
        ts: new Date().toISOString(),
        label: "Température quotidienne",
        equip: item.name,
        value,
        operator: operator.value.trim(),
        outOfRange,
        action: corrective.value.trim() || null,
        photo: null
      };

      saveButton.disabled = true;
      saveButton.textContent = "Enregistrement...";

      try {
        await window.db.collection("temps").add(record);

        message.textContent = "✅ Relevé enregistré avec succès.";

        temperature.value = "";
        corrective.value = "";
        operator.value = "";
        checkTemperature();

      } catch (error) {
        console.error("Erreur sauvegarde HACCP :", error);
        message.textContent =
          "❌ Erreur d'enregistrement : " + error.message;
      } finally {
        saveButton.disabled = false;
        saveButton.textContent = "Enregistrer le relevé";
      }
    });

    container.querySelector("#haccp-back").addEventListener("click", () => {
      renderMenu(container, establishment);
    });
  }

  function renderMenu(container, establishment) {
    if (unsubscribeTemps) {
      unsubscribeTemps();
      unsubscribeTemps = null;
    }

    container.innerHTML = `
      <section class="welcome-card">
        <span class="welcome-icon">🌡️</span>
        <h2>Suivi de l'hygiène alimentaire</h2>
        <p>Établissement de ${escapeHTML(establishment)}</p>
      </section>

      <div class="dashboard-grid">
        <button class="dashboard-card" type="button"
          id="haccp-temperatures">
          <span class="dashboard-icon">🌡️</span>
          <strong>Températures</strong>
          <span>Contrôles et relevés</span>
        </button>

        <button class="dashboard-card" type="button"
          id="haccp-samples">
          <span class="dashboard-icon">🍽️</span>
          <strong>Plats témoins</strong>
          <span>Suivi et conservation</span>
        </button>
      </div>
    `;

    container.querySelector("#haccp-temperatures")
      .addEventListener("click", () => {
        render(container, establishment);
      });
  }

  window.HACCP = {
    render: renderMenu,
    renderMenu
  };

})();
