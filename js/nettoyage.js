
"use strict";

// ========================================
// O P'TITES MOUETTES
// MODULE NETTOYAGE
// Planning, historique et mémorisation
// Synchronisation Firebase
// ========================================

(() => {
  const STORAGE_PREFIX = "creche_nettoyage_";
  const COLLECTION = "nettoyage";

  const frequencies = {
    "Quotidienne": 1,
    "Hebdomadaire": 7,
    "Mensuelle": 30
  };

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);
  }

  function today() {
    const date = new Date();
    const offset = date.getTimezoneOffset();
    return new Date(date.getTime() - offset * 60000)
      .toISOString().slice(0, 10);
  }

  function addDays(date, days) {
    const result = new Date(date + "T12:00:00");
    result.setDate(result.getDate() + days);
    return result.toISOString().slice(0, 10);
  }

  function formatDate(date) {
    if (!date) return "Non renseignée";
    return new Date(date + "T12:00:00").toLocaleDateString("fr-FR");
  }

  function loadLocal(key) {
    try {
      const data = JSON.parse(
        localStorage.getItem(key) || '{"tasks":[],"history":[]}'
      );

      return {
        tasks: Array.isArray(data.tasks) ? data.tasks : [],
        history: Array.isArray(data.history) ? data.history : []
      };
    } catch {
      return { tasks: [], history: [] };
    }
  }

  function saveLocal(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
  }

  function taskKey(task) {
    return [
      String(task.name || "").trim().toLowerCase(),
      String(task.zone || "").trim().toLowerCase(),
      String(task.frequency || "")
    ].join("|");
  }

  function historyKey(item) {
    return [
      String(item.name || "").trim().toLowerCase(),
      String(item.zone || "").trim().toLowerCase(),
      String(item.date || ""),
      String(item.person || "").trim().toLowerCase()
    ].join("|");
  }

  function mergeData(cloudData, localData) {
    const tasks = Array.isArray(cloudData.tasks)
      ? [...cloudData.tasks]
      : [];

    const history = Array.isArray(cloudData.history)
      ? [...cloudData.history]
      : [];

    const taskIds = new Set(
      tasks.map(task => String(task.id || ""))
    );

    const taskKeys = new Set(tasks.map(taskKey));

    localData.tasks.forEach(task => {
      const id = String(task.id || "");
      const key = taskKey(task);

      if (!taskIds.has(id) && !taskKeys.has(key)) {
        tasks.push(task);
        taskIds.add(id);
        taskKeys.add(key);
      }
    });

    const historyKeys = new Set(history.map(historyKey));

    localData.history.forEach(item => {
      const key = historyKey(item);

      if (!historyKeys.has(key)) {
        history.push(item);
        historyKeys.add(key);
      }
    });

    return { tasks, history };
  }

  async function loadCloudData(establishment, localData) {
    if (!window.db || !window.auth || !window.auth.currentUser) {
      throw new Error("Firebase ou utilisateur non connecté.");
    }

    const ref = window.db
      .collection(COLLECTION)
      .doc(establishment);

    const result = await window.db.runTransaction(async transaction => {
      const snapshot = await transaction.get(ref);

      if (!snapshot.exists) {
        transaction.set(ref, localData);
        return localData;
      }

      const cloudData = snapshot.data() || {
        tasks: [],
        history: []
      };

      const merged = mergeData(cloudData, localData);

      transaction.set(ref, merged);

      return merged;
    });

    return result;
  }

  function render(container, establishment) {
    const storageKey = STORAGE_PREFIX + establishment;

    let data = loadLocal(storageKey);
    let cloudReady = false;
    let cloudErrorDisplayed = false;
    let saveQueue = Promise.resolve();

    function save() {
      saveLocal(storageKey, data);

      if (!cloudReady) return;

      if (!window.db || !window.auth || !window.auth.currentUser) {
        if (!cloudErrorDisplayed) {
          cloudErrorDisplayed = true;
          alert("Sauvegarde locale effectuée, mais Firebase n'est pas connecté.");
        }
        return;
      }

      const snapshot = {
        tasks: data.tasks,
        history: data.history
      };

      const ref = window.db
        .collection(COLLECTION)
        .doc(establishment);

      saveQueue = saveQueue
        .catch(() => {})
        .then(() => ref.set(snapshot))
        .catch(error => {
          console.error("Erreur synchronisation Nettoyage :", error);

          if (!cloudErrorDisplayed) {
            cloudErrorDisplayed = true;
            alert(
              "La sauvegarde locale est effectuée, mais la synchronisation Firebase a échoué."
            );
          }
        });
    }

    container.innerHTML = `
      <div class="cleaning-module">

        <section class="welcome-card">
          <span class="welcome-icon">🧹</span>
          <h2>Gestion du nettoyage</h2>
          <p>Planning et suivi de l'entretien de l'établissement.</p>
        </section>

        <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:16px 0;">
          <div class="welcome-card">
            <strong id="clean-total">0</strong>
            <p>Total tâches</p>
          </div>
          <div class="welcome-card">
            <strong id="clean-pending">0</strong>
            <p>À effectuer</p>
          </div>
          <div class="welcome-card">
            <strong id="clean-late">0</strong>
            <p>En retard</p>
          </div>
        </div>

        <section class="welcome-card">
          <h2>➕ Ajouter une tâche</h2>

          <form id="clean-form">

            <label for="clean-name">Nom de la tâche</label>
            <input id="clean-name" type="text"
              list="clean-name-list"
              placeholder="Ex : Nettoyage des tables" required>
            <datalist id="clean-name-list"></datalist>

            <label for="clean-zone">Zone ou équipement</label>
            <input id="clean-zone" type="text"
              list="clean-zone-list"
              placeholder="Ex : Salle de vie" required>
            <datalist id="clean-zone-list"></datalist>

            <label for="clean-frequency">Fréquence</label>
            <select id="clean-frequency" required>
              <option value="Quotidienne">Quotidienne</option>
              <option value="Hebdomadaire">Hebdomadaire</option>
              <option value="Mensuelle">Mensuelle</option>
            </select>

            <label for="clean-date">Première date prévue</label>
            <input id="clean-date" type="date"
              value="${today()}" required>

            <button type="submit" class="primary-button">
              Ajouter la tâche
            </button>
          </form>
        </section>

        <section class="welcome-card">
          <h2>📋 Planning des tâches</h2>
          <div id="clean-task-list"></div>
        </section>

        <section class="welcome-card">
          <h2>📚 Historique des réalisations</h2>
          <div id="clean-history"></div>
        </section>

      </div>
    `;

    const taskList = container.querySelector("#clean-task-list");
    const historyList = container.querySelector("#clean-history");

    const nameInput = container.querySelector("#clean-name");
    const zoneInput = container.querySelector("#clean-zone");
    const frequencyInput = container.querySelector("#clean-frequency");

    const nameList = container.querySelector("#clean-name-list");
    const zoneList = container.querySelector("#clean-zone-list");

    function refreshSuggestions() {
      const knownTasks = [
        ...new Map(
          data.tasks.map(task => [
            task.name.trim().toLowerCase(),
            task
          ])
        ).values()
      ];

      const knownZones = [
        ...new Set(
          data.tasks
            .map(task => task.zone.trim())
            .filter(Boolean)
        )
      ];

      nameList.innerHTML = knownTasks.map(task => `
        <option value="${escapeHTML(task.name)}"></option>
      `).join("");

      zoneList.innerHTML = knownZones.map(zone => `
        <option value="${escapeHTML(zone)}"></option>
      `).join("");
    }

    nameInput.addEventListener("change", () => {
      const selected = data.tasks.find(task =>
        task.name.trim().toLowerCase() ===
        nameInput.value.trim().toLowerCase()
      );

      if (!selected) return;

      zoneInput.value = selected.zone;
      frequencyInput.value = selected.frequency;
    });

    function refresh() {
      const currentDate = today();

      const lateTasks = data.tasks.filter(task =>
        task.nextDate < currentDate
      );

      container.querySelector("#clean-total").textContent =
        data.tasks.length;

      container.querySelector("#clean-pending").textContent =
        data.tasks.length - lateTasks.length;

      container.querySelector("#clean-late").textContent =
        lateTasks.length;

      const sortedTasks = [...data.tasks].sort((a, b) =>
        a.nextDate.localeCompare(b.nextDate)
      );

      taskList.innerHTML = sortedTasks.length
        ? sortedTasks.map(task => {
            const late = task.nextDate < currentDate;

            return `
              <article class="welcome-card" style="margin:12px 0;">
                <h3>${escapeHTML(task.name)}</h3>
                <p>📍 ${escapeHTML(task.zone)}</p>
                <p>🔁 ${escapeHTML(task.frequency)}</p>
                <p>📅 Prochaine réalisation :
                  ${formatDate(task.nextDate)}
                </p>
                <p style="font-weight:bold;color:${late ? "#c0392b" : "#26845b"}">
                  ${late ? "⚠️ En retard" : "✓ À jour"}
                </p>

                <button type="button" class="primary-button"
                  data-done="${escapeHTML(task.id)}">
                  Marquer comme réalisé
                </button>

                <button type="button" class="logout-button"
                  data-delete="${escapeHTML(task.id)}">
                  Supprimer
                </button>
              </article>
            `;
          }).join("")
        : "<p>Aucune tâche enregistrée.</p>";

      const sortedHistory = [...data.history].reverse();

      historyList.innerHTML = sortedHistory.length
        ? sortedHistory.map(item => `
            <article style="padding:12px 0;border-bottom:1px solid #ddd;">
              <strong>${escapeHTML(item.name)}</strong>
              <p>📍 ${escapeHTML(item.zone)}</p>
              <p>📅 ${formatDate(item.date)}</p>
              <p>👤 Réalisé par : ${escapeHTML(item.person)}</p>
            </article>
          `).join("")
        : "<p>Aucune réalisation enregistrée.</p>";

      refreshSuggestions();
    }

    container.querySelector("#clean-form").addEventListener(
      "submit",
      event => {
        event.preventDefault();

        const name = nameInput.value.trim();
        const zone = zoneInput.value.trim();
        const frequency = frequencyInput.value;
        const date = container.querySelector("#clean-date").value;

        if (!name || !zone || !date) return;

        data.tasks.push({
          id: Date.now().toString(),
          name,
          zone,
          frequency,
          nextDate: date
        });

        save();

        event.target.reset();
        container.querySelector("#clean-date").value = today();

        refresh();
      }
    );

    taskList.addEventListener("click", event => {
      const button = event.target.closest("button");
      if (!button) return;

      const doneId = button.dataset.done;
      const deleteId = button.dataset.delete;

      if (doneId) {
        const task = data.tasks.find(item => item.id === doneId);
        if (!task) return;

        const person = prompt(
          "Nom de la personne ayant réalisé la tâche :"
        );

        if (!person || !person.trim()) return;

        const date = today();

        data.history.push({
          name: task.name,
          zone: task.zone,
          date,
          person: person.trim()
        });

        task.nextDate = addDays(
          date,
          frequencies[task.frequency]
        );

        save();
        refresh();
      }

      if (deleteId) {
        if (!confirm("Supprimer cette tâche du planning ?")) return;

        data.tasks = data.tasks.filter(
          item => item.id !== deleteId
        );

        save();
        refresh();
      }
    });

    refresh();

    // Chargement et synchronisation Firebase
    loadCloudData(establishment, data)
      .then(cloudData => {
        data = {
          tasks: cloudData.tasks,
          history: cloudData.history
        };

        saveLocal(storageKey, data);
        cloudReady = true;

        refresh();

        console.log(
          "Nettoyage synchronisé avec Firebase :",
          establishment
        );
      })
      .catch(error => {
        console.error("Chargement Firebase Nettoyage :", error);

        cloudReady = false;

        alert(
          "Synchronisation Nettoyage impossible. Les données locales sont conservées. Vérifie ta connexion."
        );
      });
  }

  window.NETTOYAGE = { render };
})();
