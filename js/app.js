
"use strict";

(() => {
  const auth = window.auth;

  const loginScreen = document.getElementById("login-screen");
  const establishmentScreen = document.getElementById("establishment-screen");
  const loginForm = document.getElementById("login-form");
  const loginButton = document.getElementById("login-button");
  const loginError = document.getElementById("login-error");
  const selectionMessage = document.getElementById("selection-message");
  const cards = document.querySelectorAll("[data-establishment]");
  const logoutButton = document.getElementById("logout-button");

  // Vérification de Firebase
  if (!auth) {
    loginError.textContent =
      "Le service de connexion n'a pas pu démarrer. Recharge la page.";

    loginError.hidden = false;
    return;
  }

  // Affichage de la connexion
  function showLogin() {
    loginScreen.hidden = false;
    establishmentScreen.hidden = true;
  }

  // Affichage du choix de crèche
  function showEstablishments() {
    loginScreen.hidden = true;
    establishmentScreen.hidden = false;
  }

  // Surveillance automatique de la connexion
  auth.onAuthStateChanged((user) => {
    if (user) {
      showEstablishments();
    } else {
      showLogin();
    }
  });

  // Connexion avec les anciens comptes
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

      const messages = {
        "auth/invalid-email":
          "L'adresse e-mail n'est pas valide.",

        "auth/user-disabled":
          "Ce compte a été désactivé.",

        "auth/user-not-found":
          "Aucun compte ne correspond à cette adresse.",

        "auth/wrong-password":
          "Mot de passe incorrect.",

        "auth/invalid-credential":
          "Adresse e-mail ou mot de passe incorrect.",

        "auth/network-request-failed":
          "Connexion internet indisponible. Réessaie."
      };

      loginError.textContent =
        messages[error.code] ||
        "Connexion impossible. Vérifie tes identifiants et réessaie.";

      loginError.hidden = false;

    } finally {

      loginButton.disabled = false;
      loginButton.textContent = "Se connecter";

    }
  });

  // Choix de l'établissement
  cards.forEach((card) => {

    card.addEventListener("click", () => {

      const selected = card.dataset.establishment;

      cards.forEach((item) => {

        const active = item === card;

        item.classList.toggle("selected", active);

        item.setAttribute(
          "aria-pressed",
          String(active)
        );

      });

      localStorage.setItem(
        "creche_establishment",
        selected
      );

      selectionMessage.textContent =
        selected +
        " sélectionné. Le tableau de bord sera activé lors de la prochaine étape.";

    });

  });

  // Déconnexion
  logoutButton.addEventListener("click", async () => {

    try {

      await auth.signOut();

      localStorage.removeItem("creche_establishment");

      cards.forEach((card) => {
        card.classList.remove("selected");
        card.setAttribute("aria-pressed", "false");
      });

      selectionMessage.textContent =
        "Sélectionne un établissement pour commencer.";

    } catch (error) {

      selectionMessage.textContent =
        "La déconnexion n'a pas abouti. Réessaie.";

    }

  });

})();
