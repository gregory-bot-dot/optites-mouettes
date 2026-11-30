
"use strict";

// ========================================
// O P'TITES MOUETTES
// MODULE SAUVEGARDE
// Interface modernisée
// ========================================

(() => {
  const COLLECTIONS = {
    stocks: "stocks",
    pharmacie: "pharmacie",
    nettoyage: "nettoyage",
    haccp: "temps"
  };

  const ESTABLISHMENTS = ["Douarnenez", "Concarneau"];

  const style = {
    card: "background:#fff;border:1px solid #e5e7eb;border-radius:16px;padding:16px;",
    muted: "color:#64748b;font-size:13px;line-height:1.5;",
    title: "font-size:17px;font-weight:700;color:#172033;margin:0;",
    button: "width:100%;padding:15px;border:0;border-radius:12px;background:#2563eb;color:#fff;font-size:15px;font-weight:700;cursor:pointer;"
  };

  function element(tag, text, css) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (css) node.style.cssText = css;
    return node;
  }

  function render(container) {
    container.innerHTML = "";

    const page = element("div");
    page.style.cssText =
      "display:flex;flex-direction:column;gap:16px;padding-bottom:20px;";

    const header = element("div");
    header.style.cssText =
      "background:linear-gradient(135deg,#172554,#2563eb);" +
      "color:white;padding:22px;border-radius:18px;";

    const headerIcon = element("div", "💾");
    headerIcon.style.cssText = "font-size:30px;margin-bottom:10px;";

    const headerTitle = element("h3", "Sauvegarde & sécurité");
    headerTitle.style.cssText =
      "font-size:21px;font-weight:800;margin:0 0 8px;";

    const headerText = element(
      "p",
      "Protégez les données de vos deux établissements en conservant une copie sur votre appareil."
    );
    headerText.style.cssText =
      "font-size:13px;line-height:1.6;margin:0;color:#dbeafe;";

    header.append(headerIcon, headerTitle, headerText);

    const establishmentsTitle = element("h4", "Vos établissements", style.title);
    const establishmentGrid = element("div");
    establishmentGrid.style.cssText =
      "display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;";

    ESTABLISHMENTS.forEach((name, index) => {
      const card = element("div");
      card.style.cssText =
        "background:#fff;border:1px solid #e5e7eb;border-radius:14px;padding:14px;";

      const icon = element("div", "🏫");
      icon.style.cssText = "font-size:23px;margin-bottom:8px;";

      const label = element("strong", name);
      label.style.cssText = "display:block;font-size:14px;color:#172033;";

      const number = element(
        "div",
        "Établissement " + (index + 1),
        "font-size:11px;color:#64748b;margin-top:4px;"
      );

      card.append(icon, label, number);
      establishmentGrid.appendChild(card);
    });

    const dataTitle = element("h4", "Données incluses", style.title);

    const dataCard = element("div");
    dataCard.style.cssText = style.card +
      "display:grid;grid-template-columns:1fr 1fr;gap:16px;";

    const categories = [
      ["🌡️", "Hygiène & HACCP"],
      ["📦", "Gestion des stocks"],
      ["💊", "Pharmacie"],
      ["🧹", "Nettoyage"]
    ];

    categories.forEach(([icon, label]) => {
      const item = element("div");
      item.style.cssText =
        "display:flex;align-items:center;gap:9px;min-width:0;";

      const symbol = element("span", icon);
      symbol.style.cssText = "font-size:21px;";

      const name = element("span", label);
      name.style.cssText =
        "font-size:12px;font-weight:600;color:#334155;";

      item.append(symbol, name);
      dataCard.appendChild(item);
    });

    const backupCard = element("div");
    backupCard.style.cssText = style.card +
      "display:flex;flex-direction:column;gap:12px;";

    const backupTitle = element("h4", "Sauvegarde complète", style.title);

    const backupText = element(
      "p",
      "Un seul fichier JSON réunira les données de Douarnenez et Concarneau.",
      style.muted
    );

    const button = element("button", "⬇ Télécharger ma sauvegarde");
    button.type = "button";
    button.style.cssText = style.button;

    const status = element(
      "p",
      "Aucune sauvegarde effectuée pendant cette session.",
      style.muted
    );
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    status.style.margin = "0";

    button.addEventListener("click", async () => {
      if (button.disabled) return;

      button.disabled = true;
      button.style.opacity = "0.65";
      button.textContent = "Préparation en cours…";
      status.textContent = "Connexion à Firebase et récupération des données…";

      try {
        const backup = await createBackup();
        downloadBackup(backup);

        status.textContent =
          "✓ Fichier préparé. Vérifiez le téléchargement sur votre iPhone.";
      } catch (error) {
        console.error("Erreur sauvegarde :", error);
        status.textContent =
          "Échec de la sauvegarde : " +
          (error.message || "erreur inconnue");
      } finally {
        button.disabled = false;
        button.style.opacity = "1";
        button.textContent = "⬇ Télécharger ma sauvegarde";
      }
    });

    backupCard.append(backupTitle, backupText, button, status);

    const notice = element(
      "p",
      "ℹ️ Cette sauvegarde est une copie indépendante. Elle ne modifie pas les données enregistrées dans Firebase.",
      style.muted
    );
    notice.style.cssText +=
      "background:#eff6ff;padding:12px;border-radius:10px;margin:0;";

    page.append(
      header,
      establishmentsTitle,
      establishmentGrid,
      dataTitle,
      dataCard,
      backupCard,
      notice
    );

    container.appendChild(page);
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
      const data = {};

      for (const collectionName of [
        COLLECTIONS.stocks,
        COLLECTIONS.pharmacie,
        COLLECTIONS.nettoyage
      ]) {
        const document = await window.db
          .collection(collectionName)
          .doc(establishment)
          .get();

        data[collectionName] = document.exists
          ? document.data()
          : null;
      }

      const snapshot = await window.db
        .collection(COLLECTIONS.haccp)
        .where("establishment", "==", establishment)
        .get();

      data[COLLECTIONS.haccp] = snapshot.docs.map((document) => ({
        id: document.id,
        ...document.data()
      }));

      backup.establishments[establishment] = data;
    }

    return backup;
  }

  function downloadBackup(backup) {
    const blob = new Blob(
      [JSON.stringify(backup, null, 2)],
      { type: "application/json;charset=utf-8" }
    );

    const url = URL.createObjectURL(blob);
    const link = element("a");
    const date = new Date().toISOString().slice(0, 10);

    link.href = url;
    link.download = "op-tites-mouettes-sauvegarde-" + date + ".json";

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  window.SAUVEGARDE = { render };

})();
