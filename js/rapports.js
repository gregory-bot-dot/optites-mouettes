
"use strict";

// ========================================
// O P'TITES MOUETTES
// MODULE RAPPORTS
// Exports PDF et CSV
// ========================================

(() => {
  const STOCK_PREFIX = "creche_stocks_";
  const PHARMACY_PREFIX = "creche_pharmacie_";
  const CLEANING_PREFIX = "creche_nettoyage_";

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);
  }

  function localDate(date) {
    if (!date) return "";

    const value = String(date);

    // Les dates sans heure ne doivent pas changer de jour.
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return value;
    }

    const d = new Date(date);

    if (Number.isNaN(d.getTime())) return "";

    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");

    return `${y}-${m}-${day}`;
  }

  function readStorage(key, fallback) {
    try {
      return JSON.parse(
        localStorage.getItem(key) || JSON.stringify(fallback)
      );
    } catch {
      return fallback;
    }
  }

  function csvCell(value) {
    return '"' + String(value ?? "").replace(/"/g, '""') + '"';
  }

  function downloadCSV(filename, rows) {
    const content = "\uFEFF" + rows
      .map(row => row.map(csvCell).join(";"))
      .join("\r\n");

    const blob = new Blob([content], {
      type: "text/csv;charset=utf-8;"
    });

    downloadBlob(filename, blob);
  }

  function downloadBlob(filename, blob) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = filename;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function inPeriod(date, start, end) {
    if (!date) return false;

    const day = localDate(date);

    return day >= start && day <= end;
  }

  function render(container, establishment) {
    container.innerHTML = `
      <div class="reports-module">

        <section class="welcome-card">
          <h2>📊 Centre des rapports</h2>
          <p>Consultez et exportez les données de votre établissement.</p>
          <p><strong>${escapeHTML(establishment)}</strong></p>
        </section>

        <section class="welcome-card">
          <h3>📅 Période du rapport</h3>

          <label for="report-period">Période</label>
          <select id="report-period">
            <option value="week">Cette semaine</option>
            <option value="month">Ce mois</option>
            <option value="custom">Dates personnalisées</option>
          </select>

          <div id="report-custom-dates" hidden>
            <label for="report-start">Date de début</label>
            <input id="report-start" type="date">

            <label for="report-end">Date de fin</label>
            <input id="report-end" type="date">
          </div>

          <p id="report-period-label"></p>
        </section>

        <section class="welcome-card">
          <h3>📁 Choisir les données</h3>

          <label>
            <input type="checkbox" id="report-haccp" checked>
            Hygiène & HACCP
          </label>

          <label>
            <input type="checkbox" id="report-stocks" checked>
            Gestion des stocks
          </label>

          <label>
            <input type="checkbox" id="report-pharmacy" checked>
            Pharmacie
          </label>

          <label>
            <input type="checkbox" id="report-cleaning" checked>
            Nettoyage
          </label>
        </section>

        <section class="welcome-card">
          <h3>📄 Exporter les rapports</h3>

          <button type="button" class="primary-button"
            id="report-csv">
            Télécharger le rapport CSV
          </button>

          <button type="button" class="primary-button"
            id="report-pdf">
            Télécharger le rapport PDF
          </button>

          <p id="report-message" aria-live="polite"></p>
        </section>

        <section class="welcome-card">
          <h3>ℹ️ Informations</h3>
          <p>Les données HACCP sont récupérées depuis Firebase.</p>
          <p>Les données Stocks, Pharmacie et Nettoyage sont récupérées depuis le stockage de cet appareil.</p>
          <p>Les rapports sont générés pour l'établissement sélectionné.</p>
          <p>Les inventaires affichent les quantités actuelles au moment de l'export.</p>
        </section>

      </div>
    `;

    const $ = id => container.querySelector("#" + id);

    const periodSelect = $("report-period");
    const customDates = $("report-custom-dates");
    const startInput = $("report-start");
    const endInput = $("report-end");
    const message = $("report-message");

    function getPeriod() {
      const now = new Date();
      let start;
      let end = localDate(now);

      if (periodSelect.value === "week") {
        const day = (now.getDay() + 6) % 7;
        const monday = new Date(now);

        monday.setDate(now.getDate() - day);
        start = localDate(monday);

      } else if (periodSelect.value === "month") {
        start = localDate(
          new Date(now.getFullYear(), now.getMonth(), 1)
        );

      } else {
        start = startInput.value;
        end = endInput.value;
      }

      return { start, end };
    }

    function updatePeriod() {
      customDates.hidden = periodSelect.value !== "custom";

      const period = getPeriod();

      $("report-period-label").textContent =
        period.start && period.end
          ? `Période : du ${period.start} au ${period.end}`
          : "Veuillez choisir les deux dates.";
    }

    periodSelect.addEventListener("change", updatePeriod);
    startInput.addEventListener("change", updatePeriod);
    endInput.addEventListener("change", updatePeriod);

    async function collectData() {
      const period = getPeriod();

      if (
        !period.start ||
        !period.end ||
        period.start > period.end
      ) {
        throw new Error("Veuillez vérifier les dates du rapport.");
      }

      const result = {
        establishment,
        period,
        haccp: [],
        stocks: [],
        stocksInventory: [],
        pharmacy: [],
        pharmacyInventory: [],
        cleaning: []
      };

      // ========================================
      // GESTION DES STOCKS
      // ========================================

      if ($("report-stocks").checked) {
        const products = readStorage(
          STOCK_PREFIX + establishment,
          []
        );

        // Inventaire actuel
        result.stocksInventory = products.map(product => ({
          produit: product.name,
          categorie: product.category,
          quantite: product.quantity,
          minimum: product.minimum,
          unite: product.unit,
          fournisseur: product.supplier
        }));

        // Mouvements sur la période
        products.forEach(product => {
          (product.movements || []).forEach(movement => {
            if (
              inPeriod(
                movement.date,
                period.start,
                period.end
              )
            ) {
              result.stocks.push({
                produit: product.name,
                categorie: product.category,
                type: movement.type,
                quantite: movement.quantity,
                stock_apres: movement.stockAfter,
                unite: product.unit,
                date: movement.date
              });
            }
          });
        });
      }

      // ========================================
      // PHARMACIE
      // ========================================

      if ($("report-pharmacy").checked) {
        const products = readStorage(
          PHARMACY_PREFIX + establishment,
          []
        );

        // Inventaire actuel
        result.pharmacyInventory = products.map(product => ({
          produit: product.name,
          categorie: product.category,
          quantite: product.quantity,
          minimum: product.minimum,
          unite: product.unit,
          fournisseur: product.supplier,
          peremption: product.expiry
        }));

        // Mouvements sur la période
        products.forEach(product => {
          (product.movements || []).forEach(movement => {
            if (
              inPeriod(
                movement.date,
                period.start,
                period.end
              )
            ) {
              result.pharmacy.push({
                produit: product.name,
                categorie: product.category,
                type: movement.type,
                quantite: movement.quantity,
                stock_apres: movement.stockAfter,
                unite: product.unit,
                date: movement.date
              });
            }
          });
        });
      }

      // ========================================
      // NETTOYAGE
      // ========================================

      if ($("report-cleaning").checked) {
        const data = readStorage(
          CLEANING_PREFIX + establishment,
          { tasks: [], history: [] }
        );

        result.cleaning = (data.history || [])
          .filter(item =>
            inPeriod(item.date, period.start, period.end)
          )
          .map(item => ({
            tache: item.name,
            zone: item.zone,
            date: item.date,
            personne: item.person
          }));
      }

      // ========================================
      // HYGIÈNE ET HACCP
      // ========================================

      if ($("report-haccp").checked) {
        if (!window.db) {
          throw new Error("Connexion Firebase indisponible.");
        }

        const snapshot = await window.db
          .collection("temps")
          .where("establishment", "==", establishment)
          .get();

        result.haccp = [];

        snapshot.forEach(doc => {
          const record = doc.data();

          if (
            !inPeriod(
              record.ts,
              period.start,
              period.end
            )
          ) {
            return;
          }

          result.haccp.push({
            type: record.type || "",
            equipement: record.equip || "",
            produit: record.product || "",
            fournisseur: record.supplier || "",
            temperature: record.value ?? "",
            quantite: record.quantity || "",
            lot: record.lot || "",
            date_limite: record.dlc || "",
            operateur: record.operator || "",
            anomalie: record.outOfRange ? "Oui" : "Non",
            action_corrective: record.action || "",
            date: record.ts
          });
        });
      }

      return result;
    }

    // ========================================
    // CONSTRUCTION DES DONNÉES À EXPORTER
    // ========================================

    function buildRows(data) {
      const rows = [
        ["RAPPORT O P'TITES MOUETTES"],
        ["Établissement", data.establishment],
        ["Du", data.period.start],
        ["Au", data.period.end],
        []
      ];

      // ========================================
      // HACCP
      // ========================================

      if ($("report-haccp").checked) {
        rows.push(["HYGIÈNE ET HACCP"]);

        rows.push([
          "Type", "Équipement", "Produit", "Fournisseur",
          "Température", "Quantité", "Lot", "DLC/DDM",
          "Opérateur", "Anomalie", "Action corrective", "Date"
        ]);

        data.haccp.forEach(item => {
          rows.push([
            item.type,
            item.equipement,
            item.produit,
            item.fournisseur,
            item.temperature,
            item.quantite,
            item.lot,
            item.date_limite,
            item.operateur,
            item.anomalie,
            item.action_corrective,
            item.date
          ]);
        });

        rows.push([]);
      }

      // ========================================
      // STOCKS
      // ========================================

      if ($("report-stocks").checked) {
        rows.push(["GESTION DES STOCKS"]);

        rows.push(["INVENTAIRE ACTUEL"]);

        rows.push([
          "Produit",
          "Catégorie",
          "Quantité disponible",
          "Stock minimum",
          "Unité",
          "Fournisseur"
        ]);

        data.stocksInventory.forEach(item => {
          rows.push([
            item.produit,
            item.categorie,
            item.quantite,
            item.minimum,
            item.unite,
            item.fournisseur
          ]);
        });

        rows.push(["MOUVEMENTS SUR LA PÉRIODE"]);

        rows.push([
          "Produit",
          "Catégorie",
          "Mouvement",
          "Quantité",
          "Stock après mouvement",
          "Unité",
          "Date"
        ]);

        data.stocks.forEach(item => {
          rows.push([
            item.produit,
            item.categorie,
            item.type,
            item.quantite,
            item.stock_apres,
            item.unite,
            item.date
          ]);
        });

        rows.push([]);
      }

      // ========================================
      // PHARMACIE
      // ========================================

      if ($("report-pharmacy").checked) {
        rows.push(["PHARMACIE"]);

        rows.push(["INVENTAIRE ACTUEL"]);

        rows.push([
          "Produit",
          "Catégorie",
          "Quantité disponible",
          "Stock minimum",
          "Unité",
          "Fournisseur",
          "Péremption"
        ]);

        data.pharmacyInventory.forEach(item => {
          rows.push([
            item.produit,
            item.categorie,
            item.quantite,
            item.minimum,
            item.unite,
            item.fournisseur,
            item.peremption
          ]);
        });

        rows.push(["MOUVEMENTS SUR LA PÉRIODE"]);

        rows.push([
          "Produit",
          "Catégorie",
          "Mouvement",
          "Quantité",
          "Stock après mouvement",
          "Unité",
          "Date"
        ]);

        data.pharmacy.forEach(item => {
          rows.push([
            item.produit,
            item.categorie,
            item.type,
            item.quantite,
            item.stock_apres,
            item.unite,
            item.date
          ]);
        });

        rows.push([]);
      }

      // ========================================
      // NETTOYAGE
      // ========================================

      if ($("report-cleaning").checked) {
        rows.push(["NETTOYAGE"]);

        rows.push([
          "Tâche",
          "Zone",
          "Date",
          "Personne"
        ]);

        data.cleaning.forEach(item => {
          rows.push([
            item.tache,
            item.zone,
            item.date,
            item.personne
          ]);
        });
      }

      return rows;
    }

    // ========================================
    // EXPORT PDF
    // ========================================

    function exportPDF(data) {
      const rows = buildRows(data);

      const html = `
        <!doctype html>
        <html lang="fr">
        <head>
          <meta charset="utf-8">

          <title>Rapport ${escapeHTML(establishment)}</title>

          <style>
            body {
              font-family: Arial, sans-serif;
              padding: 25px;
              color: #263b40;
            }

            h1 {
              color: #287c85;
            }

            h2 {
              margin-top: 28px;
              color: #287c85;
              border-bottom: 1px solid #ddd;
              padding-bottom: 7px;
            }

            table {
              width: 100%;
              border-collapse: collapse;
              margin-bottom: 20px;
              font-size: 10px;
            }

            th, td {
              border: 1px solid #ddd;
              padding: 6px;
              text-align: left;
              overflow-wrap: anywhere;
            }

            th {
              background: #eaf7f8;
            }

            @media print {
              button {
                display: none;
              }

              body {
                padding: 0;
              }
            }
          </style>
        </head>

        <body>
          <h1>O P'tites Mouettes</h1>

          <p>
            <strong>Établissement :</strong>
            ${escapeHTML(establishment)}
          </p>

          <p>
            <strong>Période :</strong>
            ${escapeHTML(data.period.start)}
            au
            ${escapeHTML(data.period.end)}
          </p>

          ${rowsToHTML(rows)}

          <button onclick="window.print()">
            Imprimer ou enregistrer en PDF
          </button>
        </body>
        </html>
      `;

      const blob = new Blob(
        [html],
        { type: "text/html;charset=utf-8" }
      );

      const url = URL.createObjectURL(blob);

      window.open(url, "_blank");

      message.textContent =
        "Le rapport est prêt. Choisissez Imprimer puis Enregistrer en PDF.";
    }

    // ========================================
    // TRANSFORMATION DES LIGNES EN HTML
    // ========================================

    function rowsToHTML(rows) {
      let html = "";
      let tableOpen = false;

      rows.forEach(row => {
        if (!row.length) {
          if (tableOpen) {
            html += "</tbody></table>";
          }

          tableOpen = false;
          return;
        }

        if (row.length === 1) {
          if (tableOpen) {
            html += "</tbody></table>";
          }

          tableOpen = false;

          html += `<h2>${escapeHTML(row[0])}</h2>`;
          return;
        }

        if (!tableOpen) {
          html += "<table><thead><tr>";

          row.forEach(cell => {
            html += `<th>${escapeHTML(cell)}</th>`;
          });

          html += "</tr></thead><tbody>";
          tableOpen = true;

        } else {
          html += "<tr>";

          row.forEach(cell => {
            html += `<td>${escapeHTML(cell)}</td>`;
          });

          html += "</tr>";
        }
      });

      if (tableOpen) {
        html += "</tbody></table>";
      }

      return html;
    }

    // ========================================
    // BOUTON EXPORT CSV
    // ========================================

    $("report-csv").addEventListener("click", async () => {
      try {
        message.textContent = "Préparation du rapport...";

        const data = await collectData();

        downloadCSV(
          `rapport-${establishment}-${data.period.start}-${data.period.end}.csv`,
          buildRows(data)
        );

        message.textContent = "✅ Rapport CSV téléchargé.";

      } catch (error) {
        message.textContent = "❌ " + error.message;
      }
    });

    // ========================================
    // BOUTON EXPORT PDF
    // ========================================

    $("report-pdf").addEventListener("click", async () => {
      try {
        message.textContent = "Préparation du rapport...";

        const data = await collectData();

        exportPDF(data);

      } catch (error) {
        message.textContent = "❌ " + error.message;
      }
    });

    updatePeriod();
  }

  window.RAPPORTS = { render };
})();
