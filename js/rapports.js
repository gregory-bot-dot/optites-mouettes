
"use strict";

// ========================================
// O P'TITES MOUETTES
// MODULE RAPPORTS
// Exports PDF et CSV
// Synchronisation Firebase
// Logo officiel intégré aux PDF
// ========================================

(() => {

  const COLLECTIONS = {
    stocks: "stocks",
    pharmacy: "pharmacie",
    cleaning: "nettoyage",
    haccp: "temps"
  };

  const LOGO_URL =
    "https://raw.githubusercontent.com/gregory-bot-dot/optites-mouettes/main/logo-op-tites-mouettes.png.jpg";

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

  // ========================================
  // LECTURE FIREBASE
  // ========================================

  async function loadCloudDocument(collection, establishment) {
    if (!window.db || !window.auth || !window.auth.currentUser) {
      throw new Error(
        "Connexion Firebase indisponible. Connectez-vous avant de générer le rapport."
      );
    }

    const snapshot = await window.db
      .collection(collection)
      .doc(establishment)
      .get();

    if (!snapshot.exists) {
      return {};
    }

    return snapshot.data() || {};
  }

  function normalizeProducts(document) {
    return Array.isArray(document.products)
      ? document.products
      : [];
  }

  function normalizeCleaning(document) {
    return {
      tasks: Array.isArray(document.tasks)
        ? document.tasks
        : [],
      history: Array.isArray(document.history)
        ? document.history
        : []
    };
  }

  // ========================================
  // INTERFACE
  // ========================================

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
          <p>Les données HACCP, Stocks, Pharmacie et Nettoyage sont récupérées depuis Firebase.</p>
          <p>Les rapports sont générés uniquement pour l'établissement sélectionné.</p>
          <p>Les inventaires affichent les quantités actuelles au moment de l'export.</p>
          <p>Les mouvements et réalisations sont filtrés selon la période choisie.</p>
        </section>

      </div>
    `;

    const $ = id => container.querySelector("#" + id);

    const periodSelect = $("report-period");
    const customDates = $("report-custom-dates");
    const startInput = $("report-start");
    const endInput = $("report-end");
    const message = $("report-message");

    // ========================================
    // PÉRIODES
    // ========================================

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

    // ========================================
    // RÉCUPÉRATION DES DONNÉES
    // ========================================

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

        cleaning: [],
        cleaningTasks: []
      };

      // ========================================
      // GESTION DES STOCKS
      // ========================================

      if ($("report-stocks").checked) {

        const document = await loadCloudDocument(
          COLLECTIONS.stocks,
          establishment
        );

        const products = normalizeProducts(document);

        result.stocksInventory = products.map(product => ({
          produit: product.name || "",
          categorie: product.category || "",
          quantite: product.quantity ?? 0,
          minimum: product.minimum ?? 0,
          unite: product.unit || "",
          fournisseur: product.supplier || ""
        }));

        products.forEach(product => {

          (Array.isArray(product.movements)
            ? product.movements
            : []
          ).forEach(movement => {

            if (
              inPeriod(
                movement.date,
                period.start,
                period.end
              )
            ) {
              result.stocks.push({
                produit: product.name || "",
                categorie: product.category || "",
                type: movement.type || "",
                quantite: movement.quantity ?? "",
                stock_apres: movement.stockAfter ?? "",
                unite: product.unit || "",
                date: movement.date || ""
              });
            }
          });
        });
      }

      // ========================================
      // PHARMACIE
      // ========================================

      if ($("report-pharmacy").checked) {

        const document = await loadCloudDocument(
          COLLECTIONS.pharmacy,
          establishment
        );

        const products = normalizeProducts(document);

        result.pharmacyInventory = products.map(product => ({
          produit: product.name || "",
          categorie: product.category || "",
          quantite: product.quantity ?? 0,
          minimum: product.minimum ?? 0,
          unite: product.unit || "",
          fournisseur: product.supplier || "",
          peremption: product.expiry || ""
        }));

        products.forEach(product => {

          (Array.isArray(product.movements)
            ? product.movements
            : []
          ).forEach(movement => {

            if (
              inPeriod(
                movement.date,
                period.start,
                period.end
              )
            ) {
              result.pharmacy.push({
                produit: product.name || "",
                categorie: product.category || "",
                type: movement.type || "",
                quantite: movement.quantity ?? "",
                stock_apres: movement.stockAfter ?? "",
                unite: product.unit || "",
                date: movement.date || ""
              });
            }
          });
        });
      }

      // ========================================
      // NETTOYAGE
      // ========================================

      if ($("report-cleaning").checked) {

        const document = await loadCloudDocument(
          COLLECTIONS.cleaning,
          establishment
        );

        const cleaningData = normalizeCleaning(document);

        // Tâches prévues pendant la période
        result.cleaningTasks = cleaningData.tasks
          .filter(task =>
            inPeriod(
              task.nextDate,
              period.start,
              period.end
            )
          )
          .map(task => ({
            tache: task.name || "",
            zone: task.zone || "",
            frequence: task.frequency || "",
            date_prevue: task.nextDate || ""
          }));

        // Réalisations enregistrées pendant la période
        result.cleaning = cleaningData.history
          .filter(item =>
            inPeriod(
              item.date,
              period.start,
              period.end
            )
          )
          .map(item => ({
            tache: item.name || "",
            zone: item.zone || "",
            date: item.date || "",
            personne: item.person || ""
          }));
      }

      // ========================================
      // HYGIÈNE ET HACCP
      // ========================================

      if ($("report-haccp").checked) {

        if (!window.db || !window.auth || !window.auth.currentUser) {
          throw new Error("Connexion Firebase indisponible.");
        }

        const snapshot = await window.db
          .collection(COLLECTIONS.haccp)
          .where("establishment", "==", establishment)
          .get();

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
            quantite: record.quantity ?? "",
            lot: record.lot || "",
            date_limite: record.dlc || "",
            operateur: record.operator || "",
            anomalie: record.outOfRange ? "Oui" : "Non",
            action_corrective: record.action || "",
            date: record.ts || ""
          });
        });
      }

      return result;
    }

    // ========================================
    // CONSTRUCTION DES LIGNES CSV ET PDF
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
          "Type",
          "Équipement",
          "Produit",
          "Fournisseur",
          "Température",
          "Quantité",
          "Lot",
          "DLC/DDM",
          "Opérateur",
          "Anomalie",
          "Action corrective",
          "Date"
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
        rows.push(["TÂCHES PRÉVUES SUR LA PÉRIODE"]);

        rows.push([
          "Tâche",
          "Zone",
          "Fréquence",
          "Date prévue"
        ]);

        data.cleaningTasks.forEach(item => {
          rows.push([
            item.tache,
            item.zone,
            item.frequence,
            item.date_prevue
          ]);
        });

        rows.push(["RÉALISATIONS SUR LA PÉRIODE"]);

        rows.push([
          "Tâche",
          "Zone",
          "Date de réalisation",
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
    // EXPORT PDF AVEC LOGO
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

            .report-header {
              display: flex;
              align-items: center;
              gap: 20px;
              margin-bottom: 25px;
              padding-bottom: 18px;
              border-bottom: 2px solid #dcebed;
            }

            .report-logo {
              width: 110px;
              height: 110px;
              object-fit: contain;
              flex-shrink: 0;
            }

            .report-brand h1 {
              color: #287c85;
              margin: 0 0 8px;
              font-size: 25px;
            }

            .report-brand p {
              margin: 0;
              color: #60777b;
              font-size: 13px;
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

              .report-header {
                break-inside: avoid;
              }
            }
          </style>
        </head>

        <body>

          <header class="report-header">
            <img
              class="report-logo"
              src="${LOGO_URL}"
              alt="Logo O P'tites Mouettes"
            >

            <div class="report-brand">
              <h1>O P'tites Mouettes</h1>
              <p>Rapport de gestion de l'établissement</p>
            </div>
          </header>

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

      const opened = window.open(url, "_blank");

      if (!opened) {
        URL.revokeObjectURL(url);
        throw new Error(
          "La fenêtre du rapport a été bloquée. Autorisez les fenêtres contextuelles puis réessayez."
        );
      }

      message.textContent =
        "Le rapport est prêt. Choisissez Imprimer puis Enregistrer en PDF.";

      setTimeout(() => URL.revokeObjectURL(url), 60000);
    }

    // ========================================
    // EXPORT CSV
    // ========================================

    $("report-csv").addEventListener("click", async () => {

      try {

        message.textContent = "Récupération des données Firebase...";

        const data = await collectData();

        downloadCSV(
          `rapport-${establishment}-${data.period.start}-${data.period.end}.csv`,
          buildRows(data)
        );

        message.textContent = "✅ Rapport CSV téléchargé.";

      } catch (error) {

        console.error("Erreur rapport CSV :", error);

        message.textContent = "❌ " + error.message;
      }
    });

    // ========================================
    // EXPORT PDF
    // ========================================

    $("report-pdf").addEventListener("click", async () => {

      try {

        message.textContent = "Récupération des données Firebase...";

        const data = await collectData();

        exportPDF(data);

      } catch (error) {

        console.error("Erreur rapport PDF :", error);

        message.textContent = "❌ " + error.message;
      }
    });

    updatePeriod();
  }

  window.RAPPORTS = { render };

})();
