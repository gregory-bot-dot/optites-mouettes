
"use strict";

(() => {
  const auth = window.auth;

  const loginScreen = document.getElementById("login-screen");
  const establishmentScreen = document.getElementById("establishment-screen");
  const dashboardScreen = document.getElementById("dashboard-screen");
  const moduleScreen = document.getElementById("module-screen");

  const loginForm = document.getElementById("login-form");
  const loginButton = document.getElementById("login-button");
  const loginError = document.getElementById("login-error");

  const selectionMessage = document.getElementById("selection-message");
  const dashboardEstablishment = document.getElementById("dashboard-establishment");
  const ritualContainer = document.getElementById("daily-ritual-container");

  const moduleTitle = document.getElementById("module-title");
  const moduleEstablishment = document.getElementById("module-establishment");
  const moduleIcon = document.getElementById("module-icon");
  const moduleHeading = document.getElementById("module-heading");
  const moduleDescription = document.getElementById("module-description");
  const moduleContent = document.getElementById("module-content");

  const cards = document.querySelectorAll("[data-establishment]");
  const logoutButton = document.getElementById("logout-button");
  const backButton = document.getElementById("back-establishments");
  const backDashboardButton = document.getElementById("back-dashboard");

  const STORAGE_KEY = "creche_establishment";

  const modules = {
    haccp: {
      title: "Hygiène & HACCP",
      icon: "🌡️",
      description: "Températures, réceptions et contrôles."
    },
    stocks: {
      title: "Gestion des stocks",
      icon: "📦",
      description: "Alimentation, couches et fournitures."
    },
    pharmacie: {
      title: "Pharmacie",
      icon: "💊",
      description: "Gestion des produits, stocks et péremptions."
    },
    nettoyage: {
      title: "Nettoyage",
      icon: "🧹",
      description: "Planning et suivi des tâches d'entretien."
    },
    rapports: {
      title: "Rapports",
      icon: "📊",
      description: "Exports hebdomadaires et mensuels PDF et CSV."
    },
    sauvegarde: {
      title: "Sauvegarde",
      icon: "💾",
      description: "Export et protection des données des établissements."
    }
  };

  if (!auth) {
    loginError.textContent = "Le service de connexion n'a pas pu démarrer.";
    loginError.hidden = false;
    return;
  }

  function hideAllScreens() {
    loginScreen.hidden = true;
    establishmentScreen.hidden = true;
    dashboardScreen.hidden = true;
    moduleScreen.hidden = true;
  }

  function showLogin() {
    hideAllScreens();
    loginScreen.hidden = false;
  }

  function showEstablishments() {
    hideAllScreens();
    establishmentScreen.hidden = false;
  }

  function showDashboard(establishment) {
    hideAllScreens();
    dashboardScreen.hidden = false;

    dashboardEstablishment.textContent =
      "Établissement de " + establishment;

    if (ritualContainer && window.ACTIVITIES) {
      window.ACTIVITIES.renderDashboard(ritualContainer);
    }
  }

  function showModule(moduleKey) {
    const module = modules[moduleKey];
    const establishment = localStorage.getItem(STORAGE_KEY);

    if (!module || !establishment) {
      return;
    }

    moduleTitle.textContent = module.title;
    moduleEstablishment.textContent =
      "Établissement de " + establishment;

    moduleIcon.textContent = module.icon;
    moduleHeading.textContent = module.title;
    moduleDescription.textContent = module.description;

    moduleContent.innerHTML = "";

    if (moduleKey === "haccp" && window.HACCP) {
      window.HACCP.render(moduleContent, establishment);
    } else if (moduleKey === "stocks" && window.STOCKS) {
      window.STOCKS.render(moduleContent, establishment);
    } else if (moduleKey === "pharmacie" && window.PHARMACIE) {
      window.PHARMACIE.render(moduleContent, establishment);
    } else if (moduleKey === "nettoyage" && window.NETTOYAGE) {
      window.NETTOYAGE.render(moduleContent, establishment);
    } else if (moduleKey === "rapports" && window.RAPPORTS) {
      window.RAPPORTS.render(moduleContent, establishment);
    } else if (moduleKey === "sauvegarde" && window.SAUVEGARDE) {
      window.SAUVEGARDE.render(moduleContent, establishment);
    } else {
      moduleContent.textContent =
        "Ce module n'est pas encore disponible.";
    }

    hideAllScreens();
    moduleScreen.hidden = false;
  }

  function selectEstablishment(establishment) {
    localStorage.setItem(STORAGE_KEY, establishment);

    cards.forEach((card) => {
      const active = card.dataset.establishment === establishment;
      card.classList.toggle("selected", active);
      card.setAttribute("aria-pressed", String(active));
    });

    selectionMessage.textContent = establishment + " sélectionné.";
    showDashboard(establishment);
  }

  auth.onAuthStateChanged((user) => {
    if (!user) {
      localStorage.removeItem(STORAGE_KEY);
      showLogin();
      return;
    }

    const savedEstablishment = localStorage.getItem(STORAGE_KEY);

    if (
      savedEstablishment === "Douarnenez" ||
      savedEstablishment === "Concarneau"
    ) {
      showDashboard(savedEstablishment);
    } else {
      showEstablishments();
    }
  });

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    loginError.hidden = true;
    loginError.textContent = "";

    loginButton.disabled = true;
    loginButton.textContent = "Connexion en cours…";

    try {
      await auth.signInWithEmailAndPassword(email, password);
    } catch (error) {
      loginError.textContent = "Erreur Firebase : " + error.code;
      loginError.hidden = false;
    } finally {
      loginButton.disabled = false;
      loginButton.textContent = "Se connecter";
    }
  });

  cards.forEach((card) => {
    card.addEventListener("click", () => {
      selectEstablishment(card.dataset.establishment);
    });
  });

  if (backButton) {
    backButton.addEventListener("click", () => {
      localStorage.removeItem(STORAGE_KEY);
      showEstablishments();
    });
  }

  if (backDashboardButton) {
    backDashboardButton.addEventListener("click", () => {
      const establishment = localStorage.getItem(STORAGE_KEY);

      if (establishment) {
        showDashboard(establishment);
      } else {
        showEstablishments();
      }
    });
  }

  if (logoutButton) {
    logoutButton.addEventListener("click", async () => {
      try {
        localStorage.removeItem(STORAGE_KEY);
        await auth.signOut();
        showLogin();
      } catch (error) {
        selectionMessage.textContent =
          "La déconnexion n'a pas abouti. Réessaie.";
      }
    });
  }

  document.querySelectorAll("[data-module]").forEach((button) => {
    button.addEventListener("click", () => {
      showModule(button.dataset.module);
    });
  });

})();
