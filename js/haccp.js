
"use strict";

// ========================================
// O P'TITES MOUETTES
// MODULE HYGIÈNE & HACCP
// ========================================

(() => {
  const equipment = [
    { name: "Frigo cuisine", min: 0, max: 4 },
    { name: "Frigo biberonnerie", min: 0, max: 4 },
    { name: "Congélateur", min: -40, max: -18 }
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

    if (!values.some(item =>
      item.toLowerCase() === name.toLowerCase()
    )) {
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
          data-tab="delivery">🚚 Réceptions</button>

        <button type="button" class="haccp-tab"
          data-tab="history">☷ Historique</button>
      </div>

      <!-- TEMPÉRATURES -->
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

            <label for="haccp-temperature">
              Température mesurée (°C)
            </label>

            <input id="haccp-temperature" type="number"
              step="0.1" required placeholder="Ex : 3.5">

            <div id="haccp-temp-status"></div>

            <div id="haccp-corrective-wrapper" hidden>
              <label for="haccp-corrective">
                Action corrective obligatoire
              </label>

              <textarea id="haccp-corrective" rows="3"
                placeholder="Décrire l'action effectuée..."></textarea>
            </div>

            <label for="haccp-operator">Nom de l'opérateur</label>

            <input id="haccp-operator" required
              placeholder="Nom et prénom">

            <button type="submit" class="primary-button"
              id="haccp-save-button">
              Enregistrer le relevé
            </button>

            <p id="haccp-temp-message"></p>
          </form>
        </section>
      </section>

      <!-- RÉCEPTIONS -->
      <section class="haccp-panel" id="haccp-delivery-panel" hidden>

        <section class="welcome-card">
          <h2>🚚 Réception des repas et achats</h2>

          <label for="haccp-reception-type">
            Type de réception
          </label>

          <select id="haccp-reception-type">
            <option value="meal">🍽️ Repas du prestataire</option>
            <option value="purchase">🛒 Achat alimentaire</option>
          </select>

          <form id="haccp-delivery-form">

            <label for="haccp-supplier">Fournisseur / prestataire</label>

            <input id="haccp-supplier" list="haccp-suppliers"
              required placeholder="Choisir ou ajouter">

            <datalist id="haccp-suppliers"></datalist>

            <!-- INFORMATIONS REPAS -->
            <div id="haccp-meal-fields">

              <label for="haccp-menu">Menu / repas livré</label>

              <input id="haccp-menu"
                placeholder="Ex : déjeuner du jour">

              <label for="haccp-arrival-time">
                Heure d'arrivée
              </label>

              <input id="haccp-arrival-time" type="time" required>

              <label for="haccp-packaging">
                État des emballages
              </label>

              <select id="haccp-packaging">
                <option value="good">Conformes et intacts</option>
                <option value="damaged">Emballages endommagés</option>
                <option value="dirty">Emballages souillés</option>
              </select>

              <label for="haccp-cold-chain">
                État de la chaîne du froid
              </label>

              <select id="haccp-cold-chain">
                <option value="good">Semble respectée</option>
                <option value="doubt">Doute / anomalie constatée</option>
              </select>

              <label for="haccp-meal-temperature">
                Température du repas à réception (°C)
              </label>

              <input id="haccp-meal-temperature"
                type="number" step="0.1" required
                placeholder="Ex : 2.8">

              <div id="haccp-meal-status"></div>
            </div>

            <!-- INFORMATIONS ACHATS -->
            <div id="haccp-purchase-fields" hidden>

              <label for="haccp-product">Produit / ingrédient</label>

              <input id="haccp-product" list="haccp-products"
                placeholder="Choisir ou ajouter un produit">

              <datalist id="haccp-products"></datalist>

              <label for="haccp-product-type">
                Catégorie de conservation
              </label>

              <select id="haccp-product-type">
                <option value="ambient">
                  Température ambiante
                </option>
                <option value="fresh">
                  Produit frais (seuil de contrôle 4 °C)
                </option>
                <option value="frozen">
                  Produit surgelé (seuil de contrôle -18 °C)
                </option>
              </select>

              <div id="haccp-purchase-temperature-fields">
                <label for="haccp-delivery-temperature">
                  Température à réception (°C)
                </label>

                <input id="haccp-delivery-temperature"
                  type="number" step="0.1"
                  placeholder="Ex : 3.2">

                <div id="haccp-delivery-status"></div>
              </div>

              <label for="haccp-quantity">Quantité reçue</label>

              <input id="haccp-quantity"
                placeholder="Ex : 5 kg, 12 paquets, 3 boîtes">

              <label for="haccp-lot">Numéro de lot</label>

              <input id="haccp-lot" placeholder="Facultatif">

              <label for="haccp-dlc">DLC / DDM</label>

              <input id="haccp-dlc" type="date">
            </div>

            <!-- ANOMALIES -->
            <div id="haccp-delivery-corrective-wrapper" hidden>
              <label for="haccp-delivery-corrective">
                Anomalie et action corrective obligatoire
              </label>

              <textarea id="haccp-delivery-corrective" rows="3"
                placeholder="Décrire l'anomalie et l'action effectuée..."></textarea>
            </div>

            <label for="haccp-delivery-operator">
              Nom de l'opérateur
            </label>

            <input id="haccp-delivery-operator" required
              placeholder="Nom et prénom">

            <button type="submit" class="primary-button"
              id="haccp-delivery-save">
              Enregistrer la réception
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

          <div id="haccp-temp-list">
            Chargement des relevés...
          </div>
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

    // NAVIGATION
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

    // TEMPÉRATURES DES ÉQUIPEMENTS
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

    // TYPES DE RÉCEPTION
    const receptionType = $("haccp-reception-type");
    const mealFields = $("haccp-meal-fields");
    const purchaseFields = $("haccp-purchase-fields");

    const mealTemperature = $("haccp-meal-temperature");
    const purchaseType = $("haccp-product-type");
    const purchaseTemperature = $("haccp-delivery-temperature");

    const packaging = $("haccp-packaging");
    const coldChain = $("haccp-cold-chain");

    const deliveryCorrective = $("haccp-delivery-corrective");
    const deliveryCorrectiveWrapper =
      $("haccp-delivery-corrective-wrapper");

    const mealStatus = $("haccp-meal-status");
    const purchaseStatus = $("haccp-delivery-status");

    function updateReceptionType() {
      const isMeal = receptionType.value === "meal";

      mealFields.hidden = !isMeal;
      purchaseFields.hidden = isMeal;

      $("haccp-menu").required = isMeal;
      $("haccp-arrival-time").required = isMeal;
      mealTemperature.required = isMeal;

      $("haccp-product").required = !isMeal;
      purchaseTemperature.required = !isMeal &&
        purchaseType.value !== "ambient";

      checkReception();
    }

    function getPurchaseLimit() {
      if (purchaseType.value === "fresh") return 4;
      if (purchaseType.value === "frozen") return -18;
      return null;
    }

    function checkReception() {
      const isMeal = receptionType.value === "meal";

      let anomaly = false;
      let messages = [];

      if (isMeal) {
        const value = mealTemperature.value;

        if (value !== "") {
          anomaly = Number(value) > 3;

          mealStatus.textContent = anomaly
            ? "⚠️ Température supérieure à 3 °C"
            : "✅ Température conforme";

          mealStatus.style.color = anomaly ? "red" : "green";
        } else {
          mealStatus.textContent = "";
        }

        if (packaging.value !== "good") {
          anomaly = true;
          messages.push("Anomalie concernant les emballages");
        }

        if (coldChain.value !== "good") {
          anomaly = true;
          messages.push("Doute sur la chaîne du froid");
        }

        if (mealTemperature.value !== "" &&
            Number(mealTemperature.value) > 3) {
          messages.push("Température supérieure à 3 °C");
        }

      } else {
        const limit = getPurchaseLimit();

        purchaseTemperature.required = limit !== null;
        $("haccp-purchase-temperature-fields").hidden =
          limit === null;

        if (limit === null) {
          purchaseStatus.textContent = "";
        } else if (purchaseTemperature.value !== "") {
          const value = Number(purchaseTemperature.value);
          anomaly = value > limit;

          purchaseStatus.textContent = anomaly
            ? "⚠️ Température hors seuil"
            : "✅ Température conforme";

          purchaseStatus.style.color = anomaly ? "red" : "green";

          if (anomaly) {
            messages.push("Température hors seuil");
          }
        }
      }

      deliveryCorrectiveWrapper.hidden = !anomaly;
      deliveryCorrective.required = anomaly;

      return { anomaly, messages };
    }

    receptionType.addEventListener("change", updateReceptionType);
    purchaseType.addEventListener("change", checkReception);
    mealTemperature.addEventListener("input", checkReception);
    purchaseTemperature.addEventListener("input", checkReception);
    packaging.addEventListener("change", checkReception);
    coldChain.addEventListener("change", checkReception);

    // LISTES DE SAISIE RAPIDE
    fillDatalist(container, "haccp-suppliers",
      getSavedNames(establishment, "suppliers"));

    fillDatalist(container, "haccp-products",
      getSavedNames(establishment, "products"));

    // HISTORIQUE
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
          const isMeal = record.receptionType === "meal";

          if (isMeal) {
            return `
              <div class="haccp-record">
                <strong>🍽️ Repas du prestataire</strong>
                <p>Prestataire : ${escapeHTML(record.supplier)}</p>
                <p>Menu : ${escapeHTML(record.menu || "Non renseigné")}</p>
                <p>Arrivée : ${escapeHTML(record.arrivalTime || "")}</p>
                <p>Température : ${escapeHTML(record.value)} °C</p>
                <p>Emballages : ${escapeHTML(record.packagingLabel || "")}</p>
                <p>Chaîne du froid : ${escapeHTML(record.coldChainLabel || "")}</p>
                <p>${escapeHTML(date)}</p>
                <p>Opérateur : ${escapeHTML(record.operator)}</p>
                <p>${record.outOfRange ? "⚠️ Non conforme" : "✅ Conforme"}</p>
                ${record.action ? `<p>Action : ${escapeHTML(record.action)}</p>` : ""}
              </div>
            `;
          }

          const categoryLabels = {
            ambient: "Température ambiante",
            fresh: "Produit frais",
            frozen: "Produit surgelé"
          };

          return `
            <div class="haccp-record">
              <strong>🛒 Achat alimentaire — ${escapeHTML(record.product)}</strong>
              <p>Fournisseur : ${escapeHTML(record.supplier)}</p>
              <p>Catégorie : ${escapeHTML(categoryLabels[record.productType] || "")}</p>
              ${record.value !== null && record.value !== undefined
                ? `<p>Température : ${escapeHTML(record.value)} °C</p>`
                : ""}
              ${record.quantity ? `<p>Quantité : ${escapeHTML(record.quantity)}</p>` : ""}
              ${record.lot ? `<p>Lot : ${escapeHTML(record.lot)}</p>` : ""}
              ${record.dlc ? `<p>DLC / DDM : ${escapeHTML(record.dlc)}</p>` : ""}
              <p>${escapeHTML(date)}</p>
              <p>Opérateur : ${escapeHTML(record.operator)}</p>
              <p>${record.outOfRange ? "⚠️ Non conforme" : "✅ Conforme"}</p>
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

    // ENREGISTREMENT DES RÉCEPTIONS
    $("haccp-delivery-form").addEventListener("submit", async event => {
      event.preventDefault();

      const result = checkReception();

      if (!event.target.reportValidity()) return;

      if (result.anomaly && !deliveryCorrective.value.trim()) {
        deliveryCorrective.reportValidity();
        return;
      }

      if (!window.db) {
        $("haccp-delivery-message").textContent =
          "Erreur : Firebase indisponible.";
        return;
      }

      const isMeal = receptionType.value === "meal";
      const supplier = $("haccp-supplier").value.trim();

      const value = isMeal
        ? Number(mealTemperature.value)
        : purchaseType.value === "ambient"
          ? null
          : Number(purchaseTemperature.value);

      const product = isMeal
        ? "Repas prestataire"
        : $("haccp-product").value.trim();

      const record = {
        establishment,
        type: "delivery",
        receptionType: isMeal ? "meal" : "purchase",
        ts: new Date().toISOString(),
        label: isMeal ? "Réception repas prestataire" : "Achat alimentaire",
        supplier,
        product,
        value,
        operator: $("haccp-delivery-operator").value.trim(),
        outOfRange: result.anomaly,
        action: deliveryCorrective.value.trim() || null
      };

      if (isMeal) {
        record.productType = "cold_meal";
        record.menu = $("haccp-menu").value.trim();
        record.arrivalTime = $("haccp-arrival-time").value;
        record.packaging = packaging.value;
        record.packagingLabel = packaging.options[packaging.selectedIndex].text;
        record.coldChain = coldChain.value;
        record.coldChainLabel = coldChain.options[coldChain.selectedIndex].text;
      } else {
        record.productType = purchaseType.value;
        record.quantity = $("haccp-quantity").value.trim() || null;
        record.lot = $("haccp-lot").value.trim() || null;
        record.dlc = $("haccp-dlc").value || null;
      }

      const button = $("haccp-delivery-save");
      button.disabled = true;
      button.textContent = "Enregistrement...";

      try {
        await window.db.collection("temps").add(record);

        saveName(establishment, "suppliers", supplier);

        if (!isMeal) {
          saveName(establishment, "products", product);
        }

        fillDatalist(container, "haccp-suppliers",
          getSavedNames(establishment, "suppliers"));

        fillDatalist(container, "haccp-products",
          getSavedNames(establishment, "products"));

        $("haccp-delivery-message").textContent =
          "✅ Réception enregistrée avec succès.";

        $("haccp-delivery-form").reset();
        updateReceptionType();

      } catch (error) {
        console.error("Erreur sauvegarde réception :", error);
        $("haccp-delivery-message").textContent =
          "❌ Erreur d'enregistrement : " + error.message;
      } finally {
        button.disabled = false;
        button.textContent = "Enregistrer la réception";
      }
    });

    updateReceptionType();

    $("haccp-back").addEventListener("click", () => {
      renderMenu(container, establishment);
    });
  }

  // MENU HACCP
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
          <strong>Températures & réceptions</strong>
          <span>Contrôles et livraisons</span>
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
