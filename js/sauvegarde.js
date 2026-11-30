
"use strict";

// ========================================
// O P'TITES MOUETTES
// MODULE SAUVEGARDE
// Export complet des données Firebase
// ========================================

(() => {
  const COLLECTIONS = {
    stocks: "stocks",
    pharmacie: "pharmacie",
    nettoyage: "nettoyage",
    haccp: "temps"
  };

  const ESTABLISHMENTS = [
    "Douarnenez",
    "Concarneau"
  ];

  function createElement(tag, text) {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function render(container) {
    container.innerHTML = "";

    const section = createElement("div");
    section.style.cssText =
      "display:flex;flex-direction:column;gap:16px;";

    const intro = createElement("div");
    intro.style.cssText =
      "padding:16px;border-radius:12px;background:var(--card-bg,#f3f4f6);";

    const heading = createElement("h3", "Sauvegarde des données");
    const description = createElement(
      "p",
      "Télécharge une copie de sécurité des données des deux établissements."
    );

    description.style.cssText = "margin:8px 0 0;";

    intro.append(heading, description);

    const details = createElement("div");
    details.style.cssText =
      "padding:16px;border:1px solid var(--border-color,#ddd);border-radius:12px;";

    const detailsTitle = createElement("strong", "Contenu de la sauvegarde");
    const list = createElement("ul");

    [
      "Relevés et réceptions HACCP",
      "Inventaires et mouvements des stocks",
      "Inventaires et mouvements de pharmacie",
      "Planning et historique du nettoyage",
      "Données de Douarnenez et Concarneau"
    ].forEach((item) => {
      list.appendChild(createElement("li", item));
    });

    details.append(detailsTitle, list);

    const button = createElement(
      "button",
      "Télécharger la sauvegarde complète"
    );

    button.type = "button";
    button.style.cssText =
      "padding:14px 18px;border:0;border-radius:10px;" +
      "background:#2563eb;color:white;font-weight:600;" +
      "font-size:15px;cursor:pointer;";

    const status = createElement(
      "p",
      "La sauvegarde ne modifie aucune donnée dans Firebase."
    );

    status.setAttribute("role", "status");
    status.style.cssText = "margin:0;font-size:14px;";

    button.addEventListener("click", async () => {
      if (button.disabled) return;

      button.disabled = true;
      button.textContent = "Préparation de la sauvegarde…";
      status.textContent = "Récupération des données Firebase…";

      try {
        const backup = await createBackup();
        downloadBackup(backup);

        status.textContent =
          "Sauvegarde préparée. Vérifie que le fichier JSON a bien été téléchargé.";
      } catch (error) {
        console.error("Erreur sauvegarde :", error);

        status.textContent =
          "La sauvegarde a échoué : " +
          (error.message || "erreur inconnue");
      } finally {
        button.disabled = false;
        button.textContent = "Télécharger la sauvegarde complète";
      }
    });

    section.append(intro, details, button, status);
    container.appendChild(section);
  }

  async function createBackup() {
    if (!window.db || !window.auth || !window.auth.currentUser) {
      throw new Error("Tu dois être connecté à Firebase.");
    }

    const backup = {
      application: "O P'tites Mouettes",
      formatVersion: 1,
      exportedAt: new Date().toISOString(),
      establishments: {}
    };

    for (const establishment of ESTABLISHMENTS) {
      const establishmentData = {};

      const collections = [
        COLLECTIONS.stocks,
        COLLECTIONS.pharmacie,
        COLLECTIONS.nettoyage
      ];

      for (const collectionName of collections) {
        const document = await window.db
          .collection(collectionName)
          .doc(establishment)
          .get();

        establishmentData[collectionName] = document.exists
          ? document.data()
          : null;
      }

      const haccpSnapshot = await window.db
        .collection(COLLECTIONS.haccp)
        .where("establishment", "==", establishment)
        .get();

      establishmentData[COLLECTIONS.haccp] =
        haccpSnapshot.docs.map((document) => ({
          id: document.id,
          ...document.data()
        }));

      backup.establishments[establishment] = establishmentData;
    }

    return backup;
  }

  function downloadBackup(backup) {
    const content = JSON.stringify(backup, null, 2);

    const blob = new Blob(
      [content],
      { type: "application/json;charset=utf-8" }
    );

    const url = URL.createObjectURL(blob);
    const link = createElement("a");

    const date = new Date().toISOString().slice(0, 10);

    link.href = url;
    link.download = "op-tites-mouettes-sauvegarde-" + date + ".json";

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  window.SAUVEGARDE = {
    render
  };

})();
