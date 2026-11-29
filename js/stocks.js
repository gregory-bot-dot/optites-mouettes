
"use strict";

// ========================================
// O P'TITES MOUETTES
// MODULE STOCKS
// Mémoire produits et fournisseurs
// ========================================

(() => {
  const STORAGE_PREFIX = "creche_stocks_";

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

    function formatDate(date) {
      return new Date(date).toLocaleString("fr-FR", {
        dateStyle: "short",
        timeStyle: "short"
      });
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

    function unique(values) {
      return [...new Set(values.filter(Boolean))];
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

      const knownProducts = unique(products.map(p => p.name));
      const knownSuppliers = unique(products.map(p => p.supplier));

      container.innerHTML = `
        <section class="welcome-card">
          <h2>📦 Gestion des stocks</h2>
          <p>Suivi des produits et des quantités disponibles.</p>
          <p><strong>Établissement : ${escapeHTML(establishment)}</strong></p>
        </section>

        <section class="welcome-card">
          <h3>Vue d'ensemble</h3>
          <p>Produits enregistrés : <strong>${products.length}</strong></p>
          <p>Alertes de stock faible : <strong>${alerts.length}</strong></p>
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
                  <p>À commander :
                    <strong>${getOrderQuantity(p)} ${escapeHTML(p.unit)}</strong>
                  </p>
                  <p>Fournisseur : ${escapeHTML(p.supplier || "À renseigner")}</p>
                </article>
              `).join("")
              : "<p>✅ Aucun réapprovisionnement nécessaire.</p>"
          }
        </section>

        <section class="welcome-card">
          <h3>Ajouter un produit</h3>

          <form id="stock-form">

            <label>Nom du produit</label>
            <input id="stock-name" list="known-products"
              required placeholder="Ex : Couches taille 4">
            <datalist id="known-products">
              ${knownProducts.map(p =>
                `<option value="${escapeHTML(p)}"></option>`
              ).join("")}
            </datalist>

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

            <label>Fournisseur</label>
            <input id="stock-supplier" list="known-suppliers"
              placeholder="Nom du fournisseur">
            <datalist id="known-suppliers">
              ${knownSuppliers.map(s =>
                `<option value="${escapeHTML(s)}"></option>`
              ).join("")}
            </datalist>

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
                    <p>Stock minimum : ${p.minimum} ${escapeHTML(p.unit)}</p>
                    <p>Fournisseur : ${escapeHTML(p.supplier || "Non renseigné")}</p>
                    <p>${p.quantity <= p.minimum
                      ? "⚠️ Stock faible"
                      : "✅ Stock suffisant"}</p>

                    <button type="button" data-entry="${index}">Entrée de stock</button>
                    <button type="button" data-exit="${index}">Sortie de stock</button>
                    <button type="button" data-history="${index}">Voir l'historique</button>
                    <button type="button" data-delete="${index}">Supprimer</button>

                    <div id="history-${index}" hidden
                      style="margin-top:12px;padding:10px;background:#f5f5f5;border-radius:8px;">
                      <strong>Historique des mouvements</strong>
                      ${
                        p.movements.length
                          ? [...p.movements].reverse().map(m => `
                            <p style="border-bottom:1px solid #ddd;padding:8px 0;">
                              ${m.type === "initial" ? "🔵 Stock initial" :
                                m.type === "entry" ? "🟢 Entrée" : "🔴 Sortie"}
                              : ${m.quantity} ${escapeHTML(p.unit)}
                              <br>Stock après opération :
                              <strong>${m.stockAfter ?? "Non renseigné"} ${escapeHTML(p.unit)}</strong>
                              <br><small>${formatDate(m.date)}</small>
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

      const nameInput = container.querySelector("#stock-name");
      const categoryInput = container.querySelector("#stock-category");
      const unitInput = container.querySelector("#stock-unit");
      const supplierInput = container.querySelector("#stock-supplier");
      const minimumInput = container.querySelector("#stock-minimum");

      nameInput.addEventListener("change", () => {
        const previous = products.find(p =>
          p.name.toLowerCase() === nameInput.value.trim().toLowerCase()
        );

        if (previous) {
          categoryInput.value = previous.category;
          unitInput.value = previous.unit;
          supplierInput.value = previous.supplier || "";
          minimumInput.value = previous.minimum;
        }
      });

      container.querySelector("#stock-form").addEventListener("submit", event => {
        event.preventDefault();

        const name = nameInput.value.trim();
        const category = categoryInput.value;
        const quantity = Number(container.querySelector("#stock-quantity").value);
        const minimum = Number(minimumInput.value);
        const unit = unitInput.value.trim();
        const supplier = supplierInput.value.trim();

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
          const history = container.querySelector(
            "#history-" + Number(button.dataset.history)
          );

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

  window.STOCKS = { render };
})();
