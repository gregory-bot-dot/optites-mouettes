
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

  // LISTES DE SAISIE RAPIDE
  function getSavedNames(establishment, category) {
    try {
      const key = `opm_haccp_${establishment}_${category}`;
      const values = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(values) ? values : [];
    } catch (error) {
      return [];
    }
  }

  function saveName(establishment, category, value) {
    const name = value.trim();
    if (!name) return;

    const values = getSavedNames(establishment, category);

    if (!values.some(item => item.toLowerCase() === name.toLowerCase())) {
      values.push(name);
      values.sort((a, b) => a.localeCompare(b, "fr"));

      const key = `opm_haccp_${establishment}_${category}`;
      localStorage.setItem(key, JSON.stringify(values));
    }
  }

  function fillDatalist(container, id, values) {
    const datalist = container.querySelector("#" + id);
    if (!datalist) return;

    datalist.innerHTML = values.map(value =>
      `<option value="${escapeHTML(value)}"></option>`
    ).join("");
  }

  function render(container, establishment) {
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

      <div class="haccp-tabs">
        <button type="button" class="haccp-tab active"
          data-tab="daily">🌡️ Températures</button>
        <button type="button" class="haccp-tab"
          data-tab="delivery">🚚 Livraisons</button>
        <button type="button" class="haccp-tab"
          data-tab="history">☷ Historique</button>
      </div>

      <!-- TEMPÉRATURES QUOTIDIENNES -->
      <section class="haccp-panel" id="haccp-daily-panel">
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
            <input id="haccp-temperature" type="number"
              step="0.1" required placeholder="Ex : 3.5">

            <div id="haccp-temp-status"></div>

            <div id="haccp-corrective-wrapper" hidden>
              <label for="haccp-corrective">Action corrective obligatoire</label>
              <textarea id="haccp-corrective" rows="3"
                placeholder="Décrire l'action effectuée..."></textarea>
            </div>

            <label for="haccp-operator">Nom de l'opérateur</label>
            <input id="haccp-operator" required
              placeholder="Nom et prénom">

            <button type="submit" class="primary-button"
              id="haccp-save-button">Enregistrer le relevé</button>

            <p id="haccp-temp-message"></p>
          </form>
        </section>
      </section>

      <!-- RÉCEPTION DES LIVRAISONS -->
      <section class="haccp-panel" id="haccp-delivery-panel" hidden>
        <section class="welcome-card">
          <h2>🚚 Contrôle d'une livraison</h2>

          <form id="haccp-delivery-form">

            <label for="haccp-supplier">Fournisseur</label>
            <input id="haccp-supplier" list="haccp-suppliers"
              required placeholder="Choisir ou ajouter un fournisseur">
            <datalist id="haccp-suppliers"></datalist>

            <label for="haccp-product">Produit / ingrédient</label>
            <input id="haccp-product" list="haccp-products"
              required placeholder="Choisir ou ajouter un produit">
            <datalist id="haccp-products"></datalist>

            <label for="haccp-product-type">Type de produit</label>
            <select id="haccp-product-type" required>
              <option value="fresh">Produit frais (maximum 4 °C)</option>
              <option value="frozen">Produit surgelé (maximum -18 °C)</option>
            </select>

            <label for="haccp-delivery-temperature">
              Température à réception (°C)
            </label>
            <input id="haccp-delivery-temperature"
              type="number" step="0.1" required placeholder="Ex : 3.2">

            <div id="haccp-delivery-status"></div>

            <label for="haccp-lot">Numéro de lot (facultatif)</label>
            <input id="haccp-lot" placeholder="Numéro de lot">

            <label for="haccp-dlc">DLC / DDM</label>
            <input id="haccp-dlc" type="date">

            <div id="haccp-delivery-corrective-wrapper" hidden>
              <label for="haccp-delivery-corrective">
                Action corrective obligatoire
              </label>
              <textarea id="haccp-delivery-corrective" rows="3"
                placeholder="Décrire le refus, la réserve ou l'action effectuée..."></textarea>
            </div>

            <label for="haccp-delivery-operator">Nom de l'opérateur</label>
            <input id="haccp-delivery-operator" required
              placeholder="Nom et prénom">

            <button type="submit" class="primary-button"
              id="haccp-delivery-save">
              Enregistrer la livraison
            </button>

            <p id="haccp-delivery-message"></p>
          </form>
        </section>
      </section>

      <!-- HISTORIQUE -->
      <section class="haccp-panel" id="haccp-history-panel" hidden>
        <section class="welcome-card">
          <h2>📋 Historique des contrôles</h2>

          <div class="haccp-filters">
            <button type="button" data-filter="today"
              class="primary-button">Aujourd'hui</button>
            <button type="button" data-filter="week"
              class="logout-button">7 jours</button>
            <button type="button" data-filter="all"
              class="logout-button">Tout</button>
          </div>

          <div id="haccp-temp-list">Chargement des relevés...</div>
        </section>
      </section>

      <button type="button" class="logout-button" id="haccp-back">
        ← Retour au menu HACCP
      </button>
    `;

    const $ = id => container.querySelector("#" + id);

    const tabButtons = container.querySelectorAll("[data-tab]");
    const panels = {
      daily: $("haccp-daily-panel"),
      delivery: $("haccp-delivery-panel"),
      history: $("haccp-history-panel")
    };

    let allRecords = [];
    let activeFilter = "today";

    // NAVIGATION ENTRE LES TROIS ONGLETS
    tabButtons.forEach(button => {
      button.addEventListener("click", () => {
        const tab = button.dataset.tab;

        tabButtons.forEach(item => {
          item.classList.toggle("active", item === button);
        });

        Object.entries(panels).forEach(([key, panel]) => {
          panel.hidden = key !== tab;
        });
      });
    });

    // CONTRÔLES DE TEMPÉRATURE QUOTIDIENS
    const selector = $("haccp-equipment");
    const temperature = $("haccp-temperature");
    const status = $("haccp-temp-status");
    const corrective = $("haccp-corrective");
    const correctiveWrapper = $("haccp-corrective-wrapper");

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

    // CONTRÔLE DES LIVRAISONS
    const productType = $("haccp-product-type");
    const deliveryTemperature = $("haccp-delivery-temperature");
    const deliveryStatus = $("haccp-delivery-status");
    const deliveryCorrective = $("haccp-delivery-corrective");
    const deliveryCorrectiveWrapper =
      $("haccp-delivery-corrective-wrapper");

    function checkDeliveryTemperature() {
      if (deliveryTemperature.value === "") {
        deliveryStatus.textContent = "";
        deliveryCorrectiveWrapper.hidden = true;
        deliveryCorrective.required = false;
        return;
      }

      const value = Number(deliveryTemperature.value);
      const limit = productType.value === "fresh" ? 4 : -18;
      const normal = value <= limit;

      deliveryStatus.textContent = normal
        ? "✅ Température conforme"
        : "⚠️ Température hors norme";

      deliveryStatus.style.color = normal ? "green" : "red";
      deliveryCorrectiveWrapper.hidden = normal;
      deliveryCorrective.required = !normal;
    }

    productType.addEventListener("change", checkDeliveryTemperature);
    deliveryTemperature.addEventListener("input", checkDeliveryTemperature);

    // CHARGEMENT DES LISTES DE SAISIE RAPIDE
    fillDatalist(container, "haccp-suppliers",
      getSavedNames(establishment, "suppliers"));

    fillDatalist(container, "haccp-products",
      getSavedNames(establishment, "products"));

    // HISTORIQUE ET FILTRES
    const list = $("haccp-temp-list");
    const filterButtons = container.querySelectorAll("[data-filter]");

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

        const date = new Date(record.ts);
        if (Number.isNaN(date.getTime())) return false;

        if (activeFilter === "today") {
          return localDateKey(date) === todayKey;
        }

        if (activeFilter === "week") {
          return date >= weekStart && date <= now;
        }

        return true;
      });

      filterButtons.forEach(button => {
        button.className =
          button.dataset.filter === activeFilter
            ? "primary-button"
            : "logout-button";
      });

      if (!filtered.length) {
        list.textContent = "Aucun contrôle pour cette période.";
        return;
      }

      list.innerHTML = filtered.map(record => {
        const date = record.ts
          ? new Date(record.ts).toLocaleString("fr-FR")
          : "Date inconnue";

        if (record.type === "delivery") {
          return `
            <div class="haccp-record">
              <strong>🚚 Livraison — ${escapeHTML(record.product)}</strong>
              <p>Fournisseur : ${escapeHTML(record.supplier)}</p>
              <p>Type : ${record.productType === "fresh" ? "Frais" : "Surgelé"}</p>
              <p><strong>${escapeHTML(record.value)} °C</strong></p>
              <p>${escapeHTML(date)}</p>
              ${record.lot ? `<p>Lot : ${escapeHTML(record.lot)}</p>` : ""}
              ${record.dlc ? `<p>DLC / DDM : ${escapeHTML(record.dlc)}</p>` : ""}
              <p>Opérateur : ${escapeHTML(record.operator)}</p>
              <p>${record.outOfRange ? "⚠️ Hors norme" : "✅ Conforme"}</p>
              ${record.action ? `<p>Action : ${escapeHTML(record.action)}</p>` : ""}
            </div>
          `;
        }

        return `
          <div class="haccp-record">
            <strong>🌡️ ${escapeHTML(record.equip || record.label || "Contrôle")}</strong>
            <p><strong>${escapeHTML(record.value)} °C</strong></p>
            <p>${escapeHTML(date)}</p>
            <p>Opérateur : ${escapeHTML(record.operator)}</p>
            <p>${record.outOfRange ? "⚠️ Hors norme" : "✅ Conforme"}</p>
            ${record.action ? `<p>Action : ${escapeHTML(record.action)}</p>` : ""}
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

    // ÉCOUTE FIREBASE
    if (!window.db) {
      list.textContent = "Connexion à Firebase indisponible.";
    } else {
      unsubscribeTemps = window.db.collection("temps")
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

    // ENREGISTREMENT TEMPÉRATURE QUOTIDIENNE
    $("haccp-temp-form").addEventListener("submit", async event => {
      event.preventDefault();
      checkTemperature();

      if (!event.target.reportValidity()) return;

      if (!window.db) {
        $("haccp-temp-message").textContent =
          "Erreur : Firebase indisponible.";
        return;
      }

      const item = equipment[Number(selector.value)];
      const value = Number(temperature.value);
      const outOfRange = value < item.min || value > item.max;

      const record = {
        establishment,
        type: "daily",
        ts: new Date().toISOString(),
        label: "Température quotidienne",
        equip: item.name,
        value,
        operator: $("haccp-operator").value.trim(),
        outOfRange,
        action: corrective.value.trim() || null,
        photo: null
      };

      const button = $("haccp-save-button");
      button.disabled = true;
      button.textContent = "Enregistrement...";

      try {
        await window.db.collection("temps").add(record);

        $("haccp-temp-message").textContent =
          "✅ Relevé enregistré avec succès.";

        temperature.value = "";
        corrective.value = "";
        $("haccp-operator").value = "";
        checkTemperature();

      } catch (error) {
        console.error("Erreur sauvegarde HACCP :", error);
        $("haccp-temp-message").textContent =
          "❌ Erreur d'enregistrement : " + error.message;
      } finally {
        button.disabled = false;
        button.textContent = "Enregistrer le relevé";
      }
    });

    // ENREGISTREMENT D'UNE LIVRAISON
    $("haccp-delivery-form").addEventListener("submit", async event => {
      event.preventDefault();
      checkDeliveryTemperature();

      if (!event.target.reportValidity()) return;

      if (!window.db) {
        $("haccp-delivery-message").textContent =
          "Erreur : Firebase indisponible.";
        return;
      }

      const supplier = $("haccp-supplier").value.trim();
      const product = $("haccp-product").value.trim();
      const value = Number(deliveryTemperature.value);
      const limit = productType.value === "fresh" ? 4 : -18;
      const outOfRange = value > limit;

      const record = {
        establishment,
        type: "delivery",
        ts: new Date().toISOString(),
        label: "Réception livraison",
        supplier,
        product,
        productType: productType.value,
        value,
        operator: $("haccp-delivery-operator").value.trim(),
        lot: $("haccp-lot").value.trim() || null,
        dlc: $("haccp-dlc").value || null,
        outOfRange,
        action: deliveryCorrective.value.trim() || null
      };

      const button = $("haccp-delivery-save");
      button.disabled = true;
      button.textContent = "Enregistrement...";

      try {
        await window.db.collection("temps").add(record);

        // Mémorisation locale des choix déjà utilisés
        saveName(establishment, "suppliers", supplier);
        saveName(establishment, "products", product);

        fillDatalist(container, "haccp-suppliers",
          getSavedNames(establishment, "suppliers"));

        fillDatalist(container, "haccp-products",
          getSavedNames(establishment, "products"));

        $("haccp-delivery-message").textContent =
          "✅ Livraison enregistrée avec succès.";

        $("haccp-delivery-form").reset();
        checkDeliveryTemperature();

      } catch (error) {
        console.error("Erreur sauvegarde livraison :", error);
        $("haccp-delivery-message").textContent =
          "❌ Erreur d'enregistrement : " + error.message;
      } finally {
        button.disabled = false;
        button.textContent = "Enregistrer la livraison";
      }
    });

    $("haccp-back").addEventListener("click", () => {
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
          <strong>Températures & livraisons</strong>
          <span>Contrôles et réceptions</span>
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
