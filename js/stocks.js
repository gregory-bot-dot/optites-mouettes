
"use strict";

// ========================================
// O P'TITES MOUETTES
// MODULE STOCKS — VERSION MODERNISÉE
// Firebase / Firestore
// ========================================

(() => {
  const STORAGE_PREFIX = "creche_stocks_";
  const COLLECTION = "stocks";

  function render(container, establishment) {
    const storageKey = STORAGE_PREFIX + establishment;

    let products = [];
    let saveQueue = Promise.resolve();
    let cloudErrorShown = false;
    let cloudReady = false;
    let activeTab = "overview";
    let searchTerm = "";

    try {
      products = JSON.parse(localStorage.getItem(storageKey) || "[]");
      products = normalizeProducts(products);
    } catch (error) {
      products = [];
    }

    function escapeHTML(value) {
      return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
      })[char]);
    }

    function normalizeProducts(list) {
      if (!Array.isArray(list)) return [];

      return list.map(p => ({
        ...p,
        quantity: Number(p.quantity) || 0,
        minimum: Number(p.minimum) || 0,
        movements: Array.isArray(p.movements) ? p.movements : []
      }));
    }

    function formatDate(date) {
      const parsed = new Date(date);
      if (Number.isNaN(parsed.getTime())) return "Date inconnue";

      return parsed.toLocaleString("fr-FR", {
        dateStyle: "short",
        timeStyle: "short"
      });
    }

    function unique(values) {
      return [...new Set(values.filter(Boolean))];
    }

    function productKey(p) {
      return [
        String(p.name || "").trim().toLowerCase(),
        String(p.category || "").trim().toLowerCase(),
        String(p.unit || "").trim().toLowerCase()
      ].join("|");
    }

    function getAlerts() {
      return products.filter(p => p.quantity <= p.minimum);
    }

    function getOrderQuantity(p) {
      return Math.max(
        0,
        Math.max(p.minimum * 2, p.minimum + 1) - p.quantity
      );
    }

    // ========================================
    // FIREBASE
    // ========================================

    async function loadCloudData() {
      if (!window.db) {
        throw new Error("Firebase Firestore indisponible.");
      }

      if (!window.auth || !window.auth.currentUser) {
        throw new Error("Utilisateur non connecté.");
      }

      const ref = window.db.collection(COLLECTION).doc(establishment);
      const localProducts = normalizeProducts(products);

      const result = await window.db.runTransaction(async transaction => {
        const snapshot = await transaction.get(ref);

        if (!snapshot.exists) {
          transaction.set(ref, {
            establishment,
            products: localProducts,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
          });

          return localProducts;
        }

        const cloudProducts = normalizeProducts(snapshot.data().products);
        const existingKeys = new Set(cloudProducts.map(productKey));

        const missingLocalProducts = localProducts.filter(p => {
          const key = productKey(p);
          if (existingKeys.has(key)) return false;
          existingKeys.add(key);
          return true;
        });

        if (missingLocalProducts.length) {
          const merged = [...cloudProducts, ...missingLocalProducts];

          transaction.set(ref, {
            establishment,
            products: merged,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
          });

          return merged;
        }

        return cloudProducts;
      });

      products = normalizeProducts(result);
      localStorage.setItem(storageKey, JSON.stringify(products));
      cloudReady = true;
    }

    function save() {
      localStorage.setItem(storageKey, JSON.stringify(products));

      if (!cloudReady) return;

      const snapshot = JSON.parse(JSON.stringify(products));

      saveQueue = saveQueue.then(async () => {
        await window.db.collection(COLLECTION).doc(establishment).set({
          establishment,
          products: snapshot,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
      }).catch(error => {
        console.error("Erreur synchronisation stocks :", error);

        if (!cloudErrorShown) {
          cloudErrorShown = true;
          alert(
            "La sauvegarde locale est effectuée, mais la synchronisation Firebase a échoué. Vérifie ta connexion Internet."
          );
        }
      });

      return saveQueue;
    }

    // ========================================
    // STRUCTURE DE L'INTERFACE
    // ========================================

    function display() {
      const alerts = getAlerts();
      const categories = [
        "Alimentation",
        "Couches et hygiène",
        "Produits d'entretien",
        "Fournitures",
        "Autres"
      ];

      const knownProducts = unique(products.map(p => p.name));
      const knownSuppliers = unique(products.map(p => p.supplier));

      const filteredProducts = products
        .map((product, index) => ({ product, index }))
        .filter(item => {
          const p = item.product;
          const text = [
            p.name,
            p.category,
            p.supplier,
            p.unit
          ].join(" ").toLowerCase();

          return text.includes(searchTerm.toLowerCase());
        });

      container.innerHTML = `
        <div class="stock-module">

          <!-- EN-TÊTE COMPACT -->
          <header class="stock-header">
            <div class="stock-header-main">
              <span class="stock-main-icon">📦</span>
              <div>
                <h2>Gestion des stocks</h2>
                <p>${escapeHTML(establishment)}</p>
              </div>
            </div>
            <span class="stock-cloud-status" id="stock-sync-status">
              ☁️ Synchronisé
            </span>
          </header>

          <!-- NAVIGATION INTERNE -->
          <nav class="stock-navigation" aria-label="Navigation des stocks">
            <button type="button" data-stock-tab="overview"
              class="${activeTab === "overview" ? "active" : ""}">
              Vue d'ensemble
            </button>
            <button type="button" data-stock-tab="add"
              class="${activeTab === "add" ? "active" : ""}">
              + Ajouter
            </button>
            <button type="button" data-stock-tab="inventory"
              class="${activeTab === "inventory" ? "active" : ""}">
              Inventaire
            </button>
            <button type="button" data-stock-tab="orders"
              class="${activeTab === "orders" ? "active" : ""}">
              Réapprovisionnement
              ${alerts.length ? `<span class="stock-nav-count">${alerts.length}</span>` : ""}
            </button>
          </nav>

          <!-- VUE D'ENSEMBLE -->
          <section class="stock-panel"
            data-stock-panel="overview"
            ${activeTab !== "overview" ? "hidden" : ""}>

            <div class="stock-section-heading">
              <div>
                <h3>Vue d'ensemble</h3>
                <p>État actuel de votre inventaire</p>
              </div>
            </div>

            <div class="stock-stat-grid">
              <article class="stock-stat-card">
                <span class="stock-stat-icon">📦</span>
                <strong>${products.length}</strong>
                <span>Produits enregistrés</span>
              </article>

              <article class="stock-stat-card ${alerts.length ? "warning" : ""}">
                <span class="stock-stat-icon">⚠️</span>
                <strong>${alerts.length}</strong>
                <span>Alertes de stock faible</span>
              </article>
            </div>

            <div class="stock-shortcut-card">
              <div>
                <strong>Ajouter un produit</strong>
                <p>Enregistrer une nouvelle référence dans l'inventaire.</p>
              </div>
              <button type="button" data-go-tab="add">+ Ajouter</button>
            </div>

            <div class="stock-shortcut-card">
              <div>
                <strong>Consulter l'inventaire</strong>
                <p>Retrouver les produits et leurs quantités disponibles.</p>
              </div>
              <button type="button" data-go-tab="inventory">Voir</button>
            </div>

            <div class="stock-shortcut-card">
              <div>
                <strong>Réapprovisionnement</strong>
                <p>${alerts.length
                  ? `${alerts.length} produit(s) à vérifier.`
                  : "Aucun réapprovisionnement nécessaire."}</p>
              </div>
              <button type="button" data-go-tab="orders">Consulter</button>
            </div>
          </section>

          <!-- AJOUTER UN PRODUIT -->
          <section class="stock-panel"
            data-stock-panel="add"
            ${activeTab !== "add" ? "hidden" : ""}>

            <div class="stock-section-heading">
              <div>
                <h3>Ajouter un produit</h3>
                <p>Compléter les informations du produit.</p>
              </div>
            </div>

            <form id="stock-form" class="stock-form">

              <div class="stock-field">
                <label for="stock-name">Nom du produit</label>
                <input id="stock-name" list="known-products"
                  required placeholder="Ex : Couches taille 4">
                <datalist id="known-products">
                  ${knownProducts.map(p =>
                    `<option value="${escapeHTML(p)}"></option>`
                  ).join("")}
                </datalist>
              </div>

              <div class="stock-field">
                <label for="stock-category">Catégorie</label>
                <select id="stock-category" required>
                  ${categories.map(c =>
                    `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`
                  ).join("")}
                </select>
              </div>

              <div class="stock-field-row">
                <div class="stock-field">
                  <label for="stock-quantity">Quantité actuelle</label>
                  <input id="stock-quantity" type="number"
                    min="0" step="0.01" required placeholder="0">
                </div>

                <div class="stock-field">
                  <label for="stock-minimum">Stock minimum</label>
                  <input id="stock-minimum" type="number"
                    min="0" step="0.01" value="1" required>
                </div>
              </div>

              <div class="stock-field">
                <label for="stock-unit">Unité</label>
                <input id="stock-unit" required
                  placeholder="Paquets, litres, pièces...">
              </div>

              <div class="stock-field">
                <label for="stock-supplier">Fournisseur</label>
                <input id="stock-supplier" list="known-suppliers"
                  placeholder="Nom du fournisseur">
                <datalist id="known-suppliers">
                  ${knownSuppliers.map(s =>
                    `<option value="${escapeHTML(s)}"></option>`
                  ).join("")}
                </datalist>
              </div>

              <button type="submit" class="stock-primary-button">
                Enregistrer le produit
              </button>
            </form>
          </section>

          <!-- INVENTAIRE -->
          <section class="stock-panel"
            data-stock-panel="inventory"
            ${activeTab !== "inventory" ? "hidden" : ""}>

            <div class="stock-section-heading">
              <div>
                <h3>Inventaire</h3>
                <p>${products.length} produit(s) enregistré(s)</p>
              </div>
            </div>

            <div class="stock-search">
              <input id="stock-search" type="search"
                placeholder="🔎 Rechercher un produit..."
                value="${escapeHTML(searchTerm)}">
            </div>

            <div class="stock-product-list">
              ${
                filteredProducts.length
                  ? filteredProducts.map(({ product: p, index }) => `
                    <article class="stock-product-card">
                      <div class="stock-product-top">
                        <div>
                          <h4>${escapeHTML(p.name)}</h4>
                          <span class="stock-product-category">
                            ${escapeHTML(p.category)}
                          </span>
                        </div>
                        <span class="stock-product-status ${p.quantity <= p.minimum ? "low" : "good"}">
                          ${p.quantity <= p.minimum ? "Stock faible" : "Disponible"}
                        </span>
                      </div>

                      <div class="stock-product-numbers">
                        <div>
                          <span>Disponible</span>
                          <strong>${p.quantity} ${escapeHTML(p.unit)}</strong>
                        </div>
                        <div>
                          <span>Minimum</span>
                          <strong>${p.minimum} ${escapeHTML(p.unit)}</strong>
                        </div>
                      </div>

                      <p class="stock-product-supplier">
                        Fournisseur : ${escapeHTML(p.supplier || "Non renseigné")}
                      </p>

                      <div class="stock-product-actions">
                        <button type="button" data-entry="${index}">
                          + Entrée
                        </button>
                        <button type="button" data-exit="${index}">
                          − Sortie
                        </button>
                        <button type="button" data-history="${index}">
                          Historique
                        </button>
                        <button type="button" data-delete="${index}"
                          class="stock-delete-button">
                          Supprimer
                        </button>
                      </div>

                      <div class="stock-history" id="history-${index}" hidden>
                        <strong>Historique des mouvements</strong>
                        ${
                          p.movements.length
                            ? [...p.movements].reverse().map(m => `
                              <div class="stock-history-item">
                                <span>
                                  ${m.type === "initial" ? "🔵 Stock initial" :
                                    m.type === "entry" ? "🟢 Entrée" : "🔴 Sortie"}
                                </span>
                                <strong>${m.quantity} ${escapeHTML(p.unit)}</strong>
                                <small>Stock après opération : ${m.stockAfter ?? "Non renseigné"} ${escapeHTML(p.unit)}</small>
                                <small>${formatDate(m.date)}</small>
                              </div>
                            `).join("")
                            : "<p>Aucun mouvement enregistré.</p>"
                        }
                      </div>
                    </article>
                  `).join("")
                  : `<p class="stock-empty">${products.length
                      ? "Aucun produit ne correspond à cette recherche."
                      : "Aucun produit enregistré pour le moment."}</p>`
              }
            </div>
          </section>

          <!-- RÉAPPROVISIONNEMENT -->
          <section class="stock-panel"
            data-stock-panel="orders"
            ${activeTab !== "orders" ? "hidden" : ""}>

            <div class="stock-section-heading">
              <div>
                <h3>Réapprovisionnement</h3>
                <p>Produits ayant atteint leur seuil minimum.</p>
              </div>
            </div>

            ${
              alerts.length
                ? alerts.map(p => `
                  <article class="stock-order-card">
                    <div class="stock-product-top">
                      <strong>${escapeHTML(p.name)}</strong>
                      <span class="stock-product-status low">À commander</span>
                    </div>
                    <div class="stock-product-numbers">
                      <div>
                        <span>Stock actuel</span>
                        <strong>${p.quantity} ${escapeHTML(p.unit)}</strong>
                      </div>
                      <div>
                        <span>Stock minimum</span>
                        <strong>${p.minimum} ${escapeHTML(p.unit)}</strong>
                      </div>
                    </div>
                    <div class="stock-order-quantity">
                      Quantité conseillée à commander :
                      <strong>${getOrderQuantity(p)} ${escapeHTML(p.unit)}</strong>
                    </div>
                    <p>Fournisseur : ${escapeHTML(p.supplier || "À renseigner")}</p>
                  </article>
                `).join("")
                : `<div class="stock-empty stock-success">
                    <span>✅</span>
                    <strong>Aucun réapprovisionnement nécessaire.</strong>
                    <p>Tous les stocks sont au-dessus de leur seuil minimum.</p>
                  </div>`
            }
          </section>

        </div>
      `;

      bindEvents();
    }

    // ========================================
    // NAVIGATION ET ÉVÉNEMENTS
    // ========================================

    function switchTab(tab) {
      activeTab = tab;
      display();
    }

    function bindEvents() {
      container.querySelectorAll("[data-stock-tab]").forEach(button => {
        button.addEventListener("click", () => {
          switchTab(button.dataset.stockTab);
        });
      });

      container.querySelectorAll("[data-go-tab]").forEach(button => {
        button.addEventListener("click", () => {
          switchTab(button.dataset.goTab);
        });
      });

      const nameInput = container.querySelector("#stock-name");

      nameInput?.addEventListener("change", () => {
        const previous = products.find(p =>
          String(p.name).toLowerCase() === nameInput.value.trim().toLowerCase()
        );

        if (previous) {
          container.querySelector("#stock-category").value = previous.category;
          container.querySelector("#stock-unit").value = previous.unit;
          container.querySelector("#stock-supplier").value = previous.supplier || "";
          container.querySelector("#stock-minimum").value = previous.minimum;
        }
      });

      container.querySelector("#stock-form")?.addEventListener("submit", event => {
        event.preventDefault();

        const name = nameInput.value.trim();
        const category = container.querySelector("#stock-category").value;
        const quantity = Number(container.querySelector("#stock-quantity").value);
        const minimum = Number(container.querySelector("#stock-minimum").value);
        const unit = container.querySelector("#stock-unit").value.trim();
        const supplier = container.querySelector("#stock-supplier").value.trim();

        if (!name || !unit ||
            !Number.isFinite(quantity) || quantity < 0 ||
            !Number.isFinite(minimum) || minimum < 0) {
          alert("Vérifie les informations saisies.");
          return;
        }

        products.push({
          name,
          category,
          quantity,
          minimum,
          unit,
          supplier,
          movements: [{
            type: "initial",
            quantity,
            stockAfter: quantity,
            date: new Date().toISOString()
          }]
        });

        save();
        searchTerm = "";
        activeTab = "inventory";
        display();
      });

      container.querySelector("#stock-search")?.addEventListener("input", event => {
        const position = event.target.selectionStart;
        searchTerm = event.target.value;
        display();

        const newSearch = container.querySelector("#stock-search");
        if (newSearch) {
          newSearch.focus();
          newSearch.setSelectionRange(position, position);
        }
      });

      container.querySelectorAll("[data-entry]").forEach(button => {
        button.addEventListener("click", () => {
          moveStock(Number(button.dataset.entry), "entry");
        });
      });

      container.querySelectorAll("[data-exit]").forEach(button => {
        button.addEventListener("click", () => {
          moveStock(Number(button.dataset.exit), "exit");
        });
      });

      container.querySelectorAll("[data-history]").forEach(button => {
        button.addEventListener("click", () => {
          const history = container.querySelector(
            "#history-" + Number(button.dataset.history)
          );

          if (history) {
            history.hidden = !history.hidden;
            button.textContent = history.hidden
              ? "Historique"
              : "Masquer";
          }
        });
      });

      container.querySelectorAll("[data-delete]").forEach(button => {
        button.addEventListener("click", () => {
          const index = Number(button.dataset.delete);

          if (!products[index]) return;

          if (confirm("Supprimer ce produit et son historique ?")) {
            products.splice(index, 1);
            save();
            display();
          }
        });
      });
    }

    // ========================================
    // MOUVEMENTS DE STOCK
    // ========================================

    function moveStock(index, type) {
      const product = products[index];
      if (!product) return;

      const quantity = Number(prompt(
        type === "entry"
          ? "Quantité reçue :"
          : "Quantité utilisée ou sortie :"
      ));

      if (!Number.isFinite(quantity) || quantity <= 0) return;

      if (type === "exit" && quantity > product.quantity) {
        alert("Stock insuffisant.");
        return;
      }

      product.quantity += type === "entry" ? quantity : -quantity;

      product.movements.push({
        type,
        quantity,
        stockAfter: product.quantity,
        date: new Date().toISOString()
      });

      save();
      display();
    }

    // ========================================
    // DÉMARRAGE
    // ========================================

    container.innerHTML = `
      <div class="stock-loading">
        <span>📦</span>
        <p>Chargement de l'inventaire...</p>
      </div>
    `;

    loadCloudData()
      .then(() => {
        display();
      })
      .catch(error => {
        console.error("Chargement Firebase stocks :", error);

        container.innerHTML = `
          <div class="stock-error">
            <h3>⚠️ Synchronisation impossible</h3>
            <p>Les données du module Stocks n'ont pas pu être chargées depuis Firebase.</p>
            <p>Vérifie ta connexion Internet puis recharge le module.</p>
            <p>Les anciennes données locales sont conservées.</p>
            <button type="button" id="stock-retry">Réessayer</button>
          </div>
        `;

        container.querySelector("#stock-retry")?.addEventListener("click", () => {
          render(container, establishment);
        });
      });
  }

  window.STOCKS = { render };
})();
