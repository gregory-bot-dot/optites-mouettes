
"use strict";

// ========================================
// O P'TITES MOUETTES
// MODULE GESTION DES STOCKS
// Alertes et réapprovisionnement
// ========================================

(() => {
  const STORAGE_PREFIX = "creche_stocks_";

  function render(container, establishment) {
    const storageKey = STORAGE_PREFIX + establishment;

    let products = [];

    try {
      products = JSON.parse(localStorage.getItem(storageKey) || "[]");
      products = products.map(product => ({
        ...product,
        movements: Array.isArray(product.movements)
          ? product.movements
          : []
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

    function formatDate(date) {
      return new Date(date).toLocaleString("fr-FR", {
        dateStyle: "short",
        timeStyle: "short"
      });
    }

    function getAlerts() {
      return products.filter(p => p.quantity <= p.minimum);
    }

    function getOrderQuantity(product) {
      const target = Math.max(product.minimum * 2, product.minimum + 1);
      return Math.max(0, target - product.quantity);
    }

    function display() {
      const categories = [
        "Alimentation",
        "Couches et hygiène",
        "Produits d'entretien",
        "Fournitures",
        "Autres"
      ];

      const alerts = getAlerts();
      const total = products.length;

      container.innerHTML = `
        <section class="welcome-card">
          <h2>📦 Gestion des stocks</h2>
          <p>Suivi des produits et des quantités disponibles.</p>
          <p><strong>Établissement : ${escapeHTML(establishment)}</strong></p>
        </section>

        <section class="welcome-card">
          <h3>Vue d'ensemble</h3>
          <p>Produits enregistrés : <strong>${total}</strong></p>
          <p>Alertes de stock faible :
            <strong>${alerts.length}</strong>
          </p>
        </section>

        <section class="welcome-card">
          <h3>⚠️ Réapprovisionnement</h3>

          ${
            alerts.length
              ? alerts.map(p => `
                <article style="border-bottom:1px solid #ddd;padding:12px 0;">
                  <strong>${escapeHTML(p.name)}</strong>
                  <p>Stock actuel : ${p.quantity} ${escapeHTML(p.unit)}</p>
                  <p>Seuil minimum : ${p.minimum} ${escapeHTML(p.unit)}</p>
                  <p>Quantité conseillée à commander :
                    <strong>${getOrderQuantity(p)} ${escapeHTML(p.unit)}</strong>
                  </p>
                  <p>Fournisseur :
                    ${escapeHTML(p.supplier || "À renseigner")}
                  </p>
                </article>
              `).join("")
              : "<p>✅ Aucun réapprovisionnement nécessaire.</p>"
          }
        </section>

        <section class="welcome-card">
          <h3>Ajouter un produit</h3>

          <form id="stock-form">
            <label>Nom du produit</label>
            <input id="stock-name" required
              placeholder="Ex : Couches taille 4">

            <label>Catégorie</label>
            <select id="stock-category" required>
              ${categories.map(c =>
                `<option>${c}</option>`
              ).join("")}
            </select>

            <label>Quantité actuelle</label>
            <input id="stock-quantity" type="number"
              min="0" step="0.01" required>

            <label>Stock minimum souhaité</label>
            <input id="stock-minimum" type="number"
              min="0" step="0.01" value="1" required>

            <label>Unité</label>
            <input id="stock-unit" required
              placeholder="Ex : paquets, litres, pièces">

            <label>Fournisseur (facultatif)</label>
            <input id="stock-supplier"
              placeholder="Nom du fournisseur">

            <button type="submit">Enregistrer le produit</button>
          </form>
        </section>

        <section class="welcome-card">
          <h3>Inventaire</h3>

          <div id="stock-list">
            ${
              products.length
                ? products.map((p, index) => `
                  <article style="border-bottom:1px solid #ddd;padding:12px 0;">
                    <strong>${escapeHTML(p.name)}</strong>
                    <p>${escapeHTML(p.category)}</p>

                    <p>Disponible :
                      <strong>${p.quantity} ${escapeHTML(p.unit)}</strong>
                    </p>

                    <p>Stock minimum :
                      ${p.minimum} ${escapeHTML(p.unit)}
                    </p>

                    <p>Fournisseur :
                      ${escapeHTML(p.supplier || "Non renseigné")}
                    </p>

                    <p>${p.quantity <= p.minimum
                      ? "⚠️ Stock faible"
                      : "✅ Stock suffisant"}
                    </p>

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

                    <div id="history-${index}" hidden
                      style="margin-top:12px;padding:10px;background:#f5f5f5;border-radius:8px;">

                      <strong>Historique des mouvements</strong>

                      ${
                        p.movements.length
                          ? [...p.movements].reverse().map(m => `
                            <p style="border-bottom:1px solid #ddd;padding:8px 0;">
                              ${m.type === "initial"
                                ? "🔵 Stock initial"
                                : m.type === "entry"
                                  ? "🟢 Entrée"
                                  : "🔴 Sortie"}
                              : ${m.quantity} ${escapeHTML(p.unit)}
                              <br>
                              Stock après opération :
                              <strong>${m.stockAfter ?? "Non renseigné"}
                                ${escapeHTML(p.unit)}</strong>
                              <br>
                              <small>${formatDate(m.date)}</small>
                            </p>
                          `).join("")
                          : "<p>Aucun mouvement enregistré.</p>"
                      }
                    </div>
                  </article>
                `).join("")
                : "<p>Aucun produit enregistré pour le moment.</p>"
            }
          </div>
        </section>
      `;

      container.querySelector("#stock-form").addEventListener("submit", event => {
        event.preventDefault();

        const name = container.querySelector("#stock-name").value.trim();
        const category = container.querySelector("#stock-category").value;
        const quantity = Number(container.querySelector("#stock-quantity").value);
        const minimum = Number(container.querySelector("#stock-minimum").value);
        const unit = container.querySelector("#stock-unit").value.trim();
        const supplier = container.querySelector("#stock-supplier").value.trim();

        if (!name || !unit || quantity < 0 || minimum < 0) return;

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
        display();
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
          const index = Number(button.dataset.history);
          const history = container.querySelector("#history-" + index);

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

    save();
    display();
  }

  window.STOCKS = { render };
})();
