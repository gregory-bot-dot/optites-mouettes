
"use strict";

// ========================================
// O P'TITES MOUETTES
// MODULE PHARMACIE
// Synchronisation Firebase / Firestore
// ========================================

(() => {
  const STORAGE_PREFIX = "creche_pharmacie_";
  const COLLECTION = "pharmacie";

  function render(container, establishment) {
    const storageKey = STORAGE_PREFIX + establishment;

    let products = [];
    let saveQueue = Promise.resolve();
    let cloudReady = false;
    let cloudErrorShown = false;

    try {
      products = JSON.parse(localStorage.getItem(storageKey) || "[]");
      products = products.map(p => ({
        ...p,
        movements: Array.isArray(p.movements) ? p.movements : []
      }));
    } catch (error) {
      products = [];
    }

    container.innerHTML = `
      <section class="welcome-card">
        <h2>💊 Pharmacie</h2>
        <p>Chargement des données...</p>
      </section>
    `;

    // ========================================
    // OUTILS
    // ========================================

    function escapeHTML(value) {
      return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
      })[char]);
    }

    function unique(values) {
      return [...new Set(values.filter(Boolean))];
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

    function productKey(p) {
      return [
        String(p.name || "").trim().toLowerCase(),
            String(p.category || "").trim().toLowerCase(),
            String(p.unit || "").trim().toLowerCase()
      ].join("|");
    }

    // ========================================
    // CHARGEMENT FIREBASE ET MIGRATION
    // ========================================

    async function loadCloudData() {
      if (!window.db) {
        throw new Error("Firebase Firestore indisponible.");
      }

      if (!window.auth || !window.auth.currentUser) {
        throw new Error("Utilisateur non connecté.");
      }

      const ref = window.db
        .collection(COLLECTION)
        .doc(establishment);

      const localProducts = normalizeProducts(products);

      const result = await window.db.runTransaction(async transaction => {
        const snapshot = await transaction.get(ref);

        // Première synchronisation :
        // transfert des données locales vers Firebase.
        if (!snapshot.exists) {
          transaction.set(ref, {
            establishment,
            products: localProducts,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
          });

          return localProducts;
        }

        // Document Firebase existant :
        // Firebase devient la source de référence.
        const cloudProducts = normalizeProducts(
          snapshot.data().products
        );

        // Ajouter les produits locaux absents du cloud,
        // sans créer de doublons.
        const existingKeys = new Set(
          cloudProducts.map(productKey)
        );

        const missingLocalProducts = localProducts.filter(p => {
          const key = productKey(p);

          if (existingKeys.has(key)) return false;

          existingKeys.add(key);
          return true;
        });

        if (missingLocalProducts.length) {
          const merged = [
            ...cloudProducts,
            ...missingLocalProducts
          ];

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

    // ========================================
    // SAUVEGARDE LOCALE ET FIREBASE
    // ========================================

    function save() {
      // Sauvegarde locale immédiate
      localStorage.setItem(storageKey, JSON.stringify(products));

      // Pas de sauvegarde cloud avant le chargement initial
      if (!cloudReady) return;

      const snapshot = JSON.parse(JSON.stringify(products));

      saveQueue = saveQueue.then(async () => {
        await window.db
          .collection(COLLECTION)
          .doc(establishment)
          .set({
            establishment,
            products: snapshot,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
          });
      }).catch(error => {
        console.error("Erreur synchronisation pharmacie :", error);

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
    // ALERTES
    // ========================================

    function getAlerts() {
      return products.filter(p => p.quantity <= p.minimum);
    }

    function getExpiring() {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const limit = new Date(today);
      limit.setDate(limit.getDate() + 60);

      return products.filter(p => {
        if (!p.expiry) return false;

        const date = new Date(p.expiry + "T00:00:00");

        return date <= limit;
      });
    }

    // ========================================
    // AFFICHAGE
    // ========================================

    function display() {
      const categories = [
        "Désinfectants",
        "Antiseptiques",
        "Pansements et compresses",
        "Gants et protections",
        "Sérum physiologique",
        "Matériel médical",
        "Autres"
      ];

      const knownProducts = unique(products.map(p => p.name));
      const knownSuppliers = unique(products.map(p => p.supplier));

      const alerts = getAlerts();
      const expiring = getExpiring();

      container.innerHTML = `
        <section class="welcome-card">
          <h2>💊 Pharmacie</h2>
          <p>Gestion de l'inventaire et des dates de péremption.</p>
          <p><strong>Établissement : ${escapeHTML(establishment)}</strong></p>
          <p id="pharmacy-sync-status">
            ☁️ Synchronisation Firebase activée
          </p>
        </section>

        <section class="welcome-card">
          <h3>Vue d'ensemble</h3>
          <p>Produits enregistrés : <strong>${products.length}</strong></p>
          <p>Alertes de stock : <strong>${alerts.length}</strong></p>
          <p>Dates de péremption à surveiller :
            <strong>${expiring.length}</strong>
          </p>
        </section>

        <section class="welcome-card">
          <h3>⚠️ Alertes de stock</h3>
          ${
            alerts.length
              ? alerts.map(p => `
                <p><strong>${escapeHTML(p.name)}</strong> :
                  ${p.quantity} ${escapeHTML(p.unit)}
                  (minimum : ${p.minimum})
                </p>
              `).join("")
              : "<p>✅ Aucun stock faible.</p>"
          }
        </section>

        <section class="welcome-card">
          <h3>📅 Péremptions à surveiller</h3>
          ${
            expiring.length
              ? expiring.map(p => `
                <p><strong>${escapeHTML(p.name)}</strong> :
                  ${new Date(p.expiry + "T00:00:00").toLocaleDateString("fr-FR")}
                </p>
              `).join("")
              : "<p>✅ Aucune péremption dans les 60 prochains jours.</p>"
          }
        </section>

        <section class="welcome-card">
          <h3>Ajouter un produit</h3>

          <form id="pharmacy-form">
            <label>Nom du produit</label>
            <input id="pharmacy-name" list="known-pharmacy-products"
              required placeholder="Ex : Sérum physiologique">

            <datalist id="known-pharmacy-products">
              ${knownProducts.map(p =>
                `<option value="${escapeHTML(p)}"></option>`
              ).join("")}
            </datalist>

            <label>Catégorie</label>
            <select id="pharmacy-category" required>
              ${categories.map(c => `<option>${c}</option>`).join("")}
            </select>

            <label>Quantité actuelle</label>
            <input id="pharmacy-quantity" type="number"
              min="0" step="0.01" required>

            <label>Stock minimum</label>
            <input id="pharmacy-minimum" type="number"
              min="0" step="0.01" value="1" required>

            <label>Unité</label>
            <input id="pharmacy-unit" required
              placeholder="Ex : boîtes, flacons, paquets">

            <label>Date de péremption (facultatif)</label>
            <input id="pharmacy-expiry" type="date">

            <label>Fournisseur (facultatif)</label>
            <input id="pharmacy-supplier" list="known-pharmacy-suppliers"
              placeholder="Nom du fournisseur">

            <datalist id="known-pharmacy-suppliers">
              ${knownSuppliers.map(s =>
                `<option value="${escapeHTML(s)}"></option>`
              ).join("")}
            </datalist>

            <button type="submit">Enregistrer le produit</button>
          </form>
        </section>

        <section class="welcome-card">
          <h3>Inventaire de la pharmacie</h3>
          <div>
            ${
              products.length
                ? products.map((p, index) => `
                  <article style="border-bottom:1px solid #ddd;padding:12px 0;">
                    <strong>${escapeHTML(p.name)}</strong>
                    <p>${escapeHTML(p.category)}</p>

                    <p>Disponible :
                      <strong>${p.quantity} ${escapeHTML(p.unit)}</strong>
                    </p>

                    <p>Stock minimum : ${p.minimum} ${escapeHTML(p.unit)}</p>

                    <p>Péremption :
                      ${p.expiry
                        ? new Date(p.expiry + "T00:00:00").toLocaleDateString("fr-FR")
                        : "Non renseignée"}
                    </p>

                    <p>Fournisseur :
                      ${escapeHTML(p.supplier || "Non renseigné")}
                    </p>

                    <p>${p.quantity <= p.minimum
                      ? "⚠️ Stock faible"
                      : "✅ Stock suffisant"}</p>

                    <button type="button" data-entry="${index}">
                      Entrée de stock
                    </button>

                    <button type="button" data-exit="${index}">
                      Sortie de stock
                    </button>

                    <button type="button" data-history="${index}">
                      Voir l'historique
                    </button>

                    <button type="button" data-delete="${index}">
                      Supprimer
                    </button>

                    <div id="pharmacy-history-${index}" hidden>
                      <strong>Historique des mouvements</strong>

                      ${
                        p.movements.length
                          ? [...p.movements].reverse().map(m => `
                            <p>
                              ${m.type === "initial" ? "Stock initial" :
                                m.type === "entry" ? "Entrée" : "Sortie"}
                              : ${m.quantity} ${escapeHTML(p.unit)}
                              <br>Stock après opération :
                              ${m.stockAfter ?? "Non renseigné"}
                              ${escapeHTML(p.unit)}
                              <br><small>${new Date(m.date).toLocaleString("fr-FR")}</small>
                            </p>
                          `).join("")
                          : "<p>Aucun mouvement.</p>"
                      }
                    </div>
                  </article>
                `).join("")
                : "<p>Aucun produit enregistré.</p>"
            }
          </div>
        </section>
      `;

      // ========================================
      // MÉMOIRE PRODUITS / FOURNISSEURS
      // ========================================

      const nameInput = container.querySelector("#pharmacy-name");
      const categoryInput = container.querySelector("#pharmacy-category");
      const unitInput = container.querySelector("#pharmacy-unit");
      const minimumInput = container.querySelector("#pharmacy-minimum");
      const supplierInput = container.querySelector("#pharmacy-supplier");

      nameInput.addEventListener("change", () => {
        const previous = products.find(p =>
          p.name.toLowerCase() === nameInput.value.trim().toLowerCase()
        );

        if (previous) {
          categoryInput.value = previous.category;
          unitInput.value = previous.unit;
          minimumInput.value = previous.minimum;
          supplierInput.value = previous.supplier || "";
        }
      });

      // ========================================
      // AJOUT PRODUIT
      // ========================================

      container.querySelector("#pharmacy-form")
        .addEventListener("submit", event => {
          event.preventDefault();

          const name = nameInput.value.trim();
          const category = categoryInput.value;
          const quantity = Number(
            container.querySelector("#pharmacy-quantity").value
          );
          const minimum = Number(minimumInput.value);
          const unit = unitInput.value.trim();
          const expiry = container.querySelector("#pharmacy-expiry").value;
          const supplier = supplierInput.value.trim();

          if (!name || !unit || quantity < 0 || minimum < 0) return;

          products.push({
            name,
            category,
            quantity,
            minimum,
            unit,
            expiry,
            supplier,
            movements: [{
              type: "initial",
              quantity,
              stockAfter: quantity,
              date: new Date().toISOString()
            }]
          });

          save();
          display();
        });

      // ========================================
      // ENTRÉES DE STOCK
      // ========================================

      container.querySelectorAll("[data-entry]").forEach(button => {
        button.addEventListener("click", () =>
          moveStock(Number(button.dataset.entry), "entry")
        );
      });

      // ========================================
      // SORTIES DE STOCK
      // ========================================

      container.querySelectorAll("[data-exit]").forEach(button => {
        button.addEventListener("click", () =>
          moveStock(Number(button.dataset.exit), "exit")
        );
      });

      // ========================================
      // HISTORIQUE
      // ========================================

      container.querySelectorAll("[data-history]").forEach(button => {
        button.addEventListener("click", () => {
          const index = Number(button.dataset.history);
          const history = container.querySelector("#pharmacy-history-" + index);

          if (history) {
            history.hidden = !history.hidden;
            button.textContent = history.hidden
              ? "Voir l'historique"
              : "Masquer l'historique";
          }
        });
      });

      // ========================================
      // SUPPRESSION
      // ========================================

      container.querySelectorAll("[data-delete]").forEach(button => {
        button.addEventListener("click", () => {
          const index = Number(button.dataset.delete);

          if (confirm("Supprimer ce produit et son historique ?")) {
            products.splice(index, 1);
            save();
            display();
          }
        });
      });
    }

    // ========================================
    // MOUVEMENTS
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

      product.quantity += type === "entry"
        ? quantity
        : -quantity;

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
    // INITIALISATION
    // ========================================

    loadCloudData()
      .then(() => {
        display();
      })
      .catch(error => {
        console.error("Chargement Firebase pharmacie :", error);

        container.innerHTML = `
          <section class="welcome-card">
            <h2>⚠️ Synchronisation impossible</h2>
            <p>Les données de la pharmacie n'ont pas pu être chargées depuis Firebase.</p>
            <p>Vérifie ta connexion Internet puis recharge le module.</p>
            <p>Les données locales sont conservées.</p>
          </section>
        `;
      });
  }

  window.PHARMACIE = { render };
})();
