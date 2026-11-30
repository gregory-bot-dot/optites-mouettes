
"use strict";

// ========================================
// O P'TITES MOUETTES
// RITUEL DU JOUR ET ACTIVITÉS IA
// Version séparée et modernisée
// ========================================

(() => {
  const PROXY_URL = "https://ai-hub-proxy.pasquet-gregory.workers.dev";

  // ========================================
  // CITATIONS
  // ========================================

  const QUOTES = [
    "Chaque petit progrès mérite une grande attention.",
    "Grandir, c'est découvrir le monde un petit pas après l'autre.",
    "Un sourire, une découverte, un moment partagé : voilà une belle journée.",
    "Les plus beaux apprentissages commencent souvent par le jeu.",
    "Accompagner un enfant, c'est lui donner confiance pour explorer.",
    "Chaque enfant avance à son rythme, et chaque rythme est précieux.",
    "Les petits moments d'aujourd'hui construisent les grands souvenirs de demain."
  ];

  // ========================================
  // BIBLIOTHÈQUE DES RITUELS
  // ========================================

  const RITUALS = [
    {
      title: "Les animaux en mouvement",
      summary: "Une activité corporelle et musicale pour bouger, imiter et s'amuser ensemble.",
      objective: "Développer la motricité, l'écoute, l'imitation et l'expression corporelle.",
      materials: ["Aucun matériel nécessaire."],
      steps: [
        "Installer les enfants dans un espace dégagé et sécurisé.",
        "Proposer un animal : le chat, l'éléphant, l'oiseau ou le lapin.",
        "Inviter les enfants à imiter son déplacement ou son cri.",
        "Alterner les animaux et laisser les enfants proposer leurs idées.",
        "Terminer par un retour au calme."
      ],
      variations: [
        "Pour les bébés : proposer les gestes et les sons doucement, à proximité de l'adulte.",
        "Pour les plus grands : les laisser choisir un animal et inventer son déplacement."
      ],
      vigilance: [
        "Adapter les mouvements aux capacités de chaque enfant.",
        "Garder un espace dégagé et assurer une surveillance permanente.",
        "Ne jamais forcer un enfant à participer."
      ]
    },
    {
      title: "La danse des émotions",
      summary: "Une petite danse pour découvrir les émotions avec le corps et les expressions du visage.",
      objective: "Favoriser l'expression corporelle, l'écoute et la reconnaissance des émotions.",
      materials: ["Aucun matériel nécessaire."],
      steps: [
        "Installer les enfants confortablement dans un espace libre.",
        "Proposer une émotion : joie, calme, surprise ou tristesse.",
        "Montrer une expression du visage et un geste correspondant.",
        "Inviter les enfants à reproduire ou inventer leurs propres gestes.",
        "Finir avec des mouvements doux et un temps calme."
      ],
      variations: [
        "Pour les bébés : privilégier les expressions du visage et les gestes doux.",
        "Pour les plus grands : leur demander d'inventer une façon de représenter une émotion."
      ],
      vigilance: [
        "Respecter les réactions et le rythme de chaque enfant.",
        "Ne pas imposer une émotion ou un mouvement.",
        "Maintenir une surveillance adaptée au groupe."
      ]
    },
    {
      title: "Les petits explorateurs",
      summary: "Un temps d'exploration guidée autour des sons, des gestes et de l'observation.",
      objective: "Stimuler la curiosité, l'attention et les échanges entre enfants.",
      materials: ["Aucun matériel nécessaire."],
      steps: [
        "Réunir les enfants dans un espace calme et sécurisé.",
        "Proposer d'écouter les sons autour de soi.",
        "Inviter les enfants à montrer d'où vient un son ou à le reproduire.",
        "Faire varier les sons avec la voix et les gestes.",
        "Partager les découvertes avant de terminer tranquillement."
      ],
      variations: [
        "Pour les bébés : nommer les sons et observer leurs réactions.",
        "Pour les plus grands : leur proposer d'inventer un son et de le faire deviner."
      ],
      vigilance: [
        "Éviter les sons trop forts ou soudains.",
        "Respecter la sensibilité auditive des enfants.",
        "Assurer une présence adulte constante."
      ]
    }
  ];

  // ========================================
  // OUTILS
  // ========================================

  function dayIndex(length) {
    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 0);
    const day = Math.floor((now - start) / 86400000);
    return day % length;
  }

  function makeElement(tag, className, text) {
    const node = document.createElement(tag);

    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;

    return node;
  }

  function addSection(parent, title, content) {
    const section = makeElement("section", "activity-detail-section");

    section.appendChild(makeElement("h4", "", title));

    if (Array.isArray(content)) {
      const list = makeElement("ul");

      content.forEach(item => {
        list.appendChild(makeElement("li", "", item));
      });

      section.appendChild(list);
    } else {
      section.appendChild(makeElement("p", "", content || ""));
    }

    parent.appendChild(section);
  }

  function normalizeActivity(activity) {
    if (!activity || typeof activity !== "object") {
      throw new Error("Le format de l'activité est invalide.");
    }

    const result = {
      title: String(activity.title || "").trim(),
      objective: String(activity.objective || "").trim(),
      materials: Array.isArray(activity.materials) ? activity.materials : [],
      steps: Array.isArray(activity.steps) ? activity.steps : [],
      variations: Array.isArray(activity.variations) ? activity.variations : [],
      vigilance: Array.isArray(activity.vigilance) ? activity.vigilance : []
    };

    if (
      !result.title ||
      !result.objective ||
      !result.steps.length ||
      !result.vigilance.length
    ) {
      throw new Error("L'activité reçue est incomplète.");
    }

    return result;
  }

  // ========================================
  // COMMUNICATION AVEC L'IA
  // ========================================

  function extractMessage(data) {
    const content = data &&
      data.choices &&
      data.choices[0] &&
      data.choices[0].message &&
      data.choices[0].message.content;

    if (typeof content === "string") return content;

    if (Array.isArray(content)) {
      return content
        .filter(part => part && part.type === "text")
        .map(part => part.text || "")
        .join("\n");
    }

    throw new Error("La réponse de l'IA est vide.");
  }

  function parseActivity(raw) {
    const cleaned = String(raw || "")
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "");

    const first = cleaned.indexOf("{");
    const last = cleaned.lastIndexOf("}");

    if (first === -1 || last <= first) {
      throw new Error("L'IA n'a pas renvoyé un format exploitable.");
    }

    return normalizeActivity(
      JSON.parse(cleaned.slice(first, last + 1))
    );
  }

  async function generateActivity(parameters) {
    if (!window.auth || !window.auth.currentUser) {
      throw new Error("La connexion à l'application est nécessaire.");
    }

    const token = await window.auth.currentUser.getIdToken();

    const prompt = `
Tu es un professionnel expérimenté de la petite enfance en crèche.

Prépare UNE activité d'éveil réaliste, bienveillante et adaptée aux paramètres suivants :

- Tranche d'âge : ${parameters.age}
- Nombre d'enfants : ${parameters.children}
- Durée : ${parameters.duration} minutes
- Thème : ${parameters.theme || "Libre"}
- Météo : ${parameters.weather || "Non précisée"}

L'activité doit être réalisable en crèche avec une équipe encadrante.

Adapte les propositions à l'âge et au nombre d'enfants.
Ne propose aucun petit objet pouvant être avalé.
Prends en compte les risques d'allergies, d'ingestion, de chute et de surveillance.
Ne propose pas de matériel dangereux ou inadapté.
Prévois des variantes accessibles aux enfants qui ne souhaitent pas participer.

Réponds UNIQUEMENT avec un objet JSON valide, sans introduction ni Markdown,
en respectant exactement cette structure :

{
  "title": "Titre de l'activité",
  "objective": "Objectif d'éveil",
  "materials": ["Matériel nécessaire"],
  "steps": ["Étape 1", "Étape 2", "Étape 3"],
  "variations": ["Variante adaptée aux plus jeunes", "Variante pour les plus grands"],
  "vigilance": ["Point de vigilance sur la sécurité", "Point de vigilance sur les allergies ou la surveillance"]
}
`;

    const response = await fetch(PROXY_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + token
      },
      body: JSON.stringify({
        mode: "auto",
        stream: false,
        messages: [
          {
            role: "user",
            content: prompt
          }
        ]
      })
    });

    let data;

    try {
      data = await response.json();
    } catch {
      throw new Error("Réponse du service IA illisible.");
    }

    if (!response.ok) {
      throw new Error(
        data.error || "Service IA indisponible (HTTP " + response.status + ")."
      );
    }

    return parseActivity(extractMessage(data));
  }

  // ========================================
  // AFFICHAGE DES DÉTAILS
  // ========================================

  function renderActivityDetails(parent, activity, includeSummary) {
    parent.innerHTML = "";

    parent.appendChild(
      makeElement("h3", "activity-generated-title", activity.title)
    );

    if (includeSummary && activity.summary) {
      parent.appendChild(
        makeElement("p", "activity-detail-summary", activity.summary)
      );
    }

    addSection(parent, "🎯 Objectif d'éveil", activity.objective);
    addSection(parent, "🧺 Matériel", activity.materials);
    addSection(parent, "👣 Déroulé pas à pas", activity.steps);
    addSection(parent, "🌱 Variantes selon l'âge", activity.variations);
    addSection(parent, "🛡️ Points de vigilance", activity.vigilance);
  }

  // ========================================
  // AFFICHAGE DU TABLEAU DE BORD
  // ========================================

  function renderDashboard(container) {
    if (!container) return;

    container.innerHTML = "";

    const quote = QUOTES[dayIndex(QUOTES.length)];
    const ritual = RITUALS[dayIndex(RITUALS.length)];

    const layout = makeElement("div", "daily-ritual");

    // ----------------------------------------
    // CITATION DU JOUR
    // ----------------------------------------

    const quoteCard = makeElement("section", "daily-quote-card");

    quoteCard.appendChild(
      makeElement("p", "daily-ritual-eyebrow", "✨ LA CITATION DU JOUR")
    );

    quoteCard.appendChild(
      makeElement("p", "daily-quote-text", "« " + quote + " »")
    );

    // ----------------------------------------
    // RITUEL PRÉENREGISTRÉ
    // ----------------------------------------

    const ritualCard = makeElement("section", "daily-activity-card ritual-library-card");

    ritualCard.appendChild(
      makeElement("p", "daily-ritual-eyebrow", "🌿 LE RITUEL DU JOUR")
    );

    ritualCard.appendChild(
      makeElement("h3", "daily-activity-title", ritual.title)
    );

    ritualCard.appendChild(
      makeElement("p", "daily-activity-summary", ritual.summary)
    );

    const ritualToggle = makeElement(
      "button",
      "activity-primary-button",
      "Voir le déroulement du rituel"
    );

    ritualToggle.type = "button";
    ritualToggle.setAttribute("aria-expanded", "false");

    const ritualDetails = makeElement("div", "activity-ritual-details");
    ritualDetails.hidden = true;

    renderActivityDetails(ritualDetails, ritual, false);

    ritualToggle.addEventListener("click", () => {
      ritualDetails.hidden = !ritualDetails.hidden;

      ritualToggle.textContent = ritualDetails.hidden
        ? "Voir le déroulement du rituel"
        : "Masquer le déroulement";

      ritualToggle.setAttribute(
        "aria-expanded",
        String(!ritualDetails.hidden)
      );
    });

    ritualCard.append(ritualToggle, ritualDetails);

    // ----------------------------------------
    // CRÉATION D'ACTIVITÉ AVEC L'IA
    // ----------------------------------------

    const aiCard = makeElement("section", "daily-activity-card ai-activity-card");

    aiCard.appendChild(
      makeElement("p", "daily-ritual-eyebrow", "🤖 CRÉATION D'ACTIVITÉ AVEC L'IA")
    );

    aiCard.appendChild(
      makeElement("h3", "daily-activity-title", "Imaginez une nouvelle activité")
    );

    aiCard.appendChild(
      makeElement(
        "p",
        "daily-activity-summary",
        "Préparez une activité personnalisée selon votre groupe d'enfants, la durée et vos envies."
      )
    );

    const form = makeElement("form", "activity-form");

    function addField(labelText, control) {
      const wrapper = makeElement("label", "activity-field");
      wrapper.appendChild(makeElement("span", "", labelText));
      wrapper.appendChild(control);
      form.appendChild(wrapper);
    }

    const age = makeElement("select");
    age.required = true;

    [
      ["3-12 mois", "Bébés 3–12 mois"],
      ["12-24 mois", "12–24 mois"],
      ["2-3 ans", "2–3 ans"],
      ["Groupe mixte", "Groupe mixte"]
    ].forEach(([value, label]) => {
      const option = makeElement("option", "", label);
      option.value = value;
      age.appendChild(option);
    });

    addField("Tranche d'âge", age);

    const children = makeElement("input");
    children.type = "number";
    children.min = "1";
    children.max = "30";
    children.value = "6";
    children.required = true;

    addField("Nombre d'enfants", children);

    const duration = makeElement("select");
    duration.required = true;

    [10, 15, 20, 30, 45].forEach(minutes => {
      const option = makeElement("option", "", minutes + " minutes");
      option.value = String(minutes);

      if (minutes === 15) option.selected = true;

      duration.appendChild(option);
    });

    addField("Durée de l'activité", duration);

    const theme = makeElement("input");
    theme.type = "text";
    theme.maxLength = 80;
    theme.placeholder = "Ex. : automne, animaux, couleurs…";

    addField("Thème (facultatif)", theme);

    const weather = makeElement("select");

    [
      ["", "Non précisée"],
      ["Soleil", "Soleil"],
      ["Pluie", "Pluie"],
      ["Vent", "Vent"],
      ["Froid", "Froid"],
      ["Chaud", "Chaud"]
    ].forEach(([value, label]) => {
      const option = makeElement("option", "", label);
      option.value = value;
      weather.appendChild(option);
    });

    addField("Météo (facultatif)", weather);

    const generateButton = makeElement(
      "button",
      "activity-primary-button",
      "✨ Générer mon activité"
    );

    generateButton.type = "submit";
    form.appendChild(generateButton);

    const status = makeElement("p", "activity-status");
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");

    const generatedPanel = makeElement("div", "activity-generated");
    generatedPanel.hidden = true;

    const generatedContent = makeElement("div", "activity-generated-content");

    const regenerateButton = makeElement(
      "button",
      "activity-secondary-button",
      "↻ Générer une autre activité"
    );

    regenerateButton.type = "button";
    regenerateButton.hidden = true;

    generatedPanel.append(generatedContent, regenerateButton);

    let lastParameters = null;
    let generating = false;

    async function runGeneration(parameters) {
      if (generating) return;

      generating = true;

      generateButton.disabled = true;
      regenerateButton.disabled = true;

      generateButton.textContent = "Préparation de l'activité…";
      status.textContent = "L'IA prépare une activité adaptée à votre groupe…";

      try {
        const activity = await generateActivity(parameters);

        renderActivityDetails(generatedContent, activity, false);

        generatedPanel.hidden = false;
        regenerateButton.hidden = false;

        status.textContent = "✓ Votre nouvelle activité est prête.";
      } catch (error) {
        console.warn("Génération d'activité :", error);

        status.textContent =
          "L'activité n'a pas pu être générée : " +
          (error.message || "service momentanément indisponible.");

      } finally {
        generating = false;

        generateButton.disabled = false;
        regenerateButton.disabled = false;

        generateButton.textContent = "✨ Générer mon activité";
      }
    }

    form.addEventListener("submit", event => {
      event.preventDefault();

      const count = Number(children.value);

      if (!Number.isInteger(count) || count < 1 || count > 30) {
        status.textContent =
          "Indique un nombre d'enfants compris entre 1 et 30.";
        return;
      }

      lastParameters = {
        age: age.value,
        children: count,
        duration: Number(duration.value),
        theme: theme.value.trim(),
        weather: weather.value
      };

      runGeneration(lastParameters);
    });

    regenerateButton.addEventListener("click", () => {
      if (lastParameters) {
        runGeneration(lastParameters);
      }
    });

    aiCard.append(
      form,
      status,
      generatedPanel
    );

    // ----------------------------------------
    // ASSEMBLAGE FINAL
    // ----------------------------------------

    layout.append(
      quoteCard,
      ritualCard,
      aiCard
    );

    container.appendChild(layout);
  }

  window.ACTIVITIES = {
    renderDashboard
  };

})();
