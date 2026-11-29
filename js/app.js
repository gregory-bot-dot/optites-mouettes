
"use strict";

(() => {
  const auth = window.auth;

  const loginScreen = document.getElementById("login-screen");
  const establishmentScreen = document.getElementById("establishment-screen");
  const dashboardScreen = document.getElementById("dashboard-screen");

  const loginForm = document.getElementById("login-form");
  const loginButton = document.getElementById("login-button");
  const loginError = document.getElementById("login-error");

  const selectionMessage = document.getElementById("selection-message");
  const dashboardEstablishment = document.getElementById("dashboard-establishment");

  const cards = document.querySelectorAll("[data-establishment]");
  const logoutButton = document.getElementById("logout-button");
  const backButton = document.getElementById("back-establishments");

  const STORAGE_KEY = "creche_establishment";

  if (!auth) {
    loginError.textContent = "Le service de connexion n'a pas pu démarrer.";
    loginError.hidden = false;
    return;
  }

  function showLogin() {
    loginScreen.hidden = false;
    establishmentScreen.hidden = true;
    dashboardScreen.hidden = true;
  }

  function showEstablishments() {
    loginScreen.hidden = true;
    establishmentScreen.hidden = false;
    dashboardScreen.hidden = true;
  }

  function showDashboard(establishment) {
    loginScreen.hidden = true;
    establishmentScreen.hidden = true;
    dashboardScreen.hidden = false;

    dashboardEstablishment.textContent =
      "Établissement de " + establishment;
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
      const module = button.dataset.module;

      alert(
        "Le module « " + module +
        " » sera activé lors d'une prochaine étape."
      );
    });
  });

})();
