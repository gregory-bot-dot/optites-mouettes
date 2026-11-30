
"use strict";

// ========================================
// O P'TITES MOUETTES
// MODULE PHARMACIE
// Mémoire produits et fournisseurs
// ========================================

(() => {
  const STORAGE_PREFIX = "creche_pharmacie_";

  function render(container, establishment) {
    const storageKey = STORAGE_PREFIX + establishment;

    let products = [];

    try {
      products = JSON.parse(localStorage.getItem(storageKey) || "[]");
      products = products.map(p => ({
        ...p,
        movements: Array.isArray(p.movements) ? p.movements : []
      }));
    } catch (error) {
      products = [];
    }

    function save() {
      localStorage.setItem(storageKey, JSON.stringify(products));
    }

    function escapeHTML(value) {
      return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
      })[char]);
    }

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

    function unique(values) {
      return [...new Set(values.filter(Boolean))];
    }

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
                              <br>Stock après opération : ${m.stockAfter ?? "Non renseigné"}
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

      container.querySelector("#pharmacy-form")
        .addEventListener("submit", event => {
          event.preventDefault();

          const name = nameInput.value.trim();
          const category = categoryInput.value;
          const quantity = Number(container.querySelector("#pharmacy-quantity").value);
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

      container.querySelectorAll("[data-entry]").forEach(button => {
        button.addEventListener("click", () =>
          moveStock(Number(button.dataset.entry), "entry")
        );
      });

      container.querySelectorAll("[data-exit]").forEach(button => {
        button.addEventListener("click", () =>
          moveStock(Number(button.dataset.exit), "exit")
        );
      });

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

    function moveStock(index, type) {
      const product = products[index];
      if (!product) return;

      const quantity = Number(prompt(
        type === "entry" ? "Quantité reçue :" : "Quantité utilisée ou sortie :"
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

    save();
    display();
  }

  window.PHARMACIE = { render };
})();
