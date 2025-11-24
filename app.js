const WEIGHT_CLASSES = [
  "106",
  "113",
  "120",
  "126",
  "132",
  "138",
  "144",
  "150",
  "157",
  "165",
  "175",
  "190",
  "215/HWT",
];

const STORAGE_KEY = "wrestlingEvents";
let events = [];
let activeEventId = null;
let tournamentRosterBuffer = [];

document.addEventListener("DOMContentLoaded", () => {
  loadEvents();
  wireButtons();
  renderDualRosterInputs();
  renderHistoryList();
  showView("homeView");
});

function wireButtons() {
  qs("#createDualBtn").addEventListener("click", () => showView("dualSetupView"));
  qs("#createTournamentBtn").addEventListener("click", () =>
    showView("tournamentSetupView")
  );
  qs("#viewHistoryBtn").addEventListener("click", () => {
    renderHistoryList();
    showView("historyView");
  });

  document.querySelectorAll('button[data-action="backHome"]').forEach((btn) => {
    btn.addEventListener("click", () => showView("homeView"));
  });

  qs("#startDualBtn").addEventListener("click", startDual);
  qs("#startTournamentBtn").addEventListener("click", startTournament);
  qs("#addTournamentWrestlerBtn").addEventListener("click", addTournamentWrestler);
  qs("#tournamentRosterBody").addEventListener("click", handleTournamentRemove);
  qs("#wrestlerList").addEventListener("click", handleStatButton);
  qs("#wrestlerList").addEventListener("submit", handleMatchFormSubmit);
}

function showView(viewId) {
  document.querySelectorAll("main > section").forEach((section) => {
    section.classList.toggle("hidden", section.id !== viewId);
  });
  if (viewId === "dualSetupView") resetDualInputs();
  if (viewId === "tournamentSetupView") resetTournamentInputs();
}

function renderDualRosterInputs() {
  const tbody = qs("#dualRosterBody");
  tbody.innerHTML = "";
  WEIGHT_CLASSES.forEach((weight, index) => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${weight}</td>
      <td>
        <input type="text" data-weight="${weight}" data-index="${index}" placeholder="Wrestler name" />
      </td>
    `;
    tbody.appendChild(row);
  });
}

function resetDualInputs() {
  qs("#dualNameInput").value = "";
  renderDualRosterInputs();
}

function resetTournamentInputs() {
  qs("#tournamentNameInput").value = "";
  qs("#tourneyWrestlerName").value = "";
  qs("#tourneyWrestlerWeight").value = "";
  tournamentRosterBuffer = [];
  renderTournamentRoster();
}

function startDual() {
  const name = qs("#dualNameInput").value.trim() || "Untitled Dual";
  const inputs = [...document.querySelectorAll("#dualRosterBody input")];
  const wrestlers = inputs
    .map((input) => ({
      name: input.value.trim(),
      weight: input.dataset.weight,
    }))
    .filter((w) => w.name);

  if (!wrestlers.length) {
    alert("Add at least one wrestler to begin the dual.");
    return;
  }

  const event = buildEvent(name, "dual", wrestlers);
  events.push(event);
  saveEvents();
  openEvent(event.id);
}

function addTournamentWrestler() {
  const name = qs("#tourneyWrestlerName").value.trim();
  const weight = qs("#tourneyWrestlerWeight").value.trim();
  if (!name || !weight) {
    alert("Enter a wrestler name and weight.");
    return;
  }
  tournamentRosterBuffer.push({ name, weight });
  qs("#tourneyWrestlerName").value = "";
  qs("#tourneyWrestlerWeight").value = "";
  renderTournamentRoster();
}

function handleTournamentRemove(event) {
  if (!event.target.matches("button[data-remove]")) return;
  const index = Number(event.target.dataset.remove);
  tournamentRosterBuffer.splice(index, 1);
  renderTournamentRoster();
}

function renderTournamentRoster() {
  const tbody = qs("#tournamentRosterBody");
  tbody.innerHTML = "";
  tournamentRosterBuffer.forEach((wrestler, idx) => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${wrestler.name}</td>
      <td>
        ${wrestler.weight}
        <button class="link danger" data-remove="${idx}">Remove</button>
      </td>
    `;
    tbody.appendChild(row);
  });
}

function startTournament() {
  const name = qs("#tournamentNameInput").value.trim() || "Untitled Tournament";
  if (!tournamentRosterBuffer.length) {
    alert("Add at least one wrestler before starting.");
    return;
  }
  const event = buildEvent(name, "tournament", tournamentRosterBuffer);
  events.push(event);
  saveEvents();
  openEvent(event.id);
}

function buildEvent(name, type, wrestlers) {
  return {
    id: crypto.randomUUID(),
    name,
    type,
    createdAt: new Date().toISOString(),
    wrestlers: wrestlers.map((w) => ({
      id: crypto.randomUUID(),
      name: w.name,
      weight: w.weight,
      matches: [],
    })),
  };
}

function openEvent(eventId) {
  activeEventId = eventId;
  renderActiveEvent();
  showView("matchView");
}

function renderActiveEvent() {
  const event = getActiveEvent();
  if (!event) return;
  qs("#eventTitle").textContent = event.name;
  qs("#eventSubtitle").textContent = `${event.type === "dual" ? "Dual Meet" : "Tournament"} • ${
    event.wrestlers.length
  } wrestlers`;
  renderTeamScore(event);
  renderWrestlerCards(event);
}

function renderTeamScore(event) {
  const row = qs("#teamScoreRow");
  row.innerHTML = "";
  if (event.type !== "dual") {
    return;
  }
  const total = event.wrestlers.reduce(
    (sum, w) => sum + w.matches.reduce((s, m) => s + teamPointsFromResult(m.result), 0),
    0
  );
  const pill = document.createElement("span");
  pill.className = "score-pill";
  pill.textContent = `Team Score: ${total}`;
  row.appendChild(pill);
}

function renderWrestlerCards(event) {
  const container = qs("#wrestlerList");
  container.innerHTML = "";
  event.wrestlers.forEach((wrestler) => {
    const template = qs("#wrestlerTemplate");
    const clone = template.content.cloneNode(true);
    const card = clone.querySelector(".wrestler-card");
    card.dataset.wrestlerId = wrestler.id;
    card.querySelector('[data-field="name"]').textContent = wrestler.name || "Unnamed";
    card.querySelector('[data-field="weight"]').textContent = `${wrestler.weight} lbs`;
    card.querySelector('[data-field="record"]').textContent = formatRecord(wrestler.matches);
    card.querySelector(".match-form").dataset.wrestlerId = wrestler.id;
    card.querySelector('[data-field="history"]').innerHTML = renderMatchHistory(wrestler.matches);
    container.appendChild(clone);
  });
}

function renderMatchHistory(matches) {
  if (!matches.length) return "<p>No matches logged yet.</p>";
  return [
    "<h4>Match History</h4>",
    "<ul>",
    ...matches
      .slice()
      .reverse()
      .map(
        (match) => `
        <li>
          <strong>${match.result}</strong> vs ${match.opponent || "Unknown"} •
          Score ${match.score} • ${match.period}
        </li>
      `
      ),
    "</ul>",
  ].join("");
}

function handleStatButton(event) {
  if (!event.target.matches('.stat button')) return;
  const button = event.target;
  const statElement = button.closest(".stat");
  const valueSpan = statElement.querySelector(".value");
  let value = Number(valueSpan.textContent);
  if (button.dataset.action === "increment") value += 1;
  if (button.dataset.action === "decrement") value = Math.max(0, value - 1);
  valueSpan.textContent = value;
  updateScorePreview(button.closest(".wrestler-card"));
}

function updateScorePreview(card) {
  if (!card) return;
  const stats = readStatValues(card);
  const score = calculateMatchScore(stats);
  card.querySelector('[data-field="score"]').textContent = `Score: ${score}`;
}

function readStatValues(card) {
  const get = (field) => Number(card.querySelector(`[data-field="${field}"] .value`).textContent);
  return {
    takedowns: get("takedowns"),
    escapes: get("escapes"),
    reversals: get("reversals"),
    nearfall: get("nearfall"),
    stalling: get("stalling"),
  };
}

function handleMatchFormSubmit(event) {
  event.preventDefault();
  const form = event.target;
  if (!form.classList.contains("match-form")) return;
  const wrestlerId = form.dataset.wrestlerId;
  const card = form.closest(".wrestler-card");
  const stats = readStatValues(card);
  const match = {
    opponent: form.opponent.value.trim(),
    result: form.result.value,
    period: form.period.value,
    ...stats,
    score: calculateMatchScore(stats),
    matchType: getActiveEvent().type,
    createdAt: new Date().toISOString(),
  };
  saveMatch(wrestlerId, match);
  form.reset();
  resetStatValues(card);
  renderActiveEvent();
}

function resetStatValues(card) {
  card
    .querySelectorAll(".stat .value")
    .forEach((span) => (span.textContent = "0"));
  card.querySelector('[data-field="score"]').textContent = "Score: 0";
}

function saveMatch(wrestlerId, match) {
  const event = getActiveEvent();
  if (!event) return;
  const wrestler = event.wrestlers.find((w) => w.id === wrestlerId);
  if (!wrestler) return;
  wrestler.matches.push(match);
  saveEvents();
}

function calculateMatchScore(stats) {
  return (
    stats.takedowns * 3 +
    stats.escapes * 1 +
    stats.reversals * 2 +
    stats.nearfall +
    stats.stalling
  );
}

function teamPointsFromResult(result) {
  switch (result) {
    case "Fall":
    case "Forfeit":
    case "Injury Default":
      return 6;
    case "Tech Fall":
      return 5;
    case "Major Decision":
      return 4;
    case "Decision":
      return 3;
    default:
      return 0;
  }
}

function formatRecord(matches) {
  const wins = matches.filter((m) => isWin(m.result)).length;
  const losses = matches.filter((m) => m.result === "Loss").length;
  return `${wins}-${losses}`;
}

function isWin(result) {
  return !["Loss"].includes(result);
}

function renderHistoryList() {
  const list = qs("#historyList");
  if (!events.length) {
    list.innerHTML = "<p>No saved meets yet.</p>";
    return;
  }
  list.innerHTML = "";
  events
    .slice()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .forEach((event) => {
      const div = document.createElement("div");
      div.className = "history-item";
      div.innerHTML = `
        <div>
          <strong>${event.name}</strong>
          <p>${event.type === "dual" ? "Dual" : "Tournament"} • ${
        event.wrestlers.length
      } wrestlers</p>
        </div>
        <div class="history-actions">
          <button class="secondary" data-open="${event.id}">Open</button>
          <button class="danger" data-delete="${event.id}">Delete</button>
        </div>
      `;
      list.appendChild(div);
    });
  list.querySelectorAll('button[data-open]').forEach((btn) =>
    btn.addEventListener("click", () => openEvent(btn.dataset.open))
  );
  list.querySelectorAll('button[data-delete]').forEach((btn) =>
    btn.addEventListener("click", () => deleteEvent(btn.dataset.delete))
  );
}

function saveEvents() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
}

function loadEvents() {
  try {
    events = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    events = [];
  }
}

function getActiveEvent() {
  return events.find((event) => event.id === activeEventId);
}

function qs(selector) {
  return document.querySelector(selector);
}

function deleteEvent(eventId) {
  const event = events.find((evt) => evt.id === eventId);
  if (!event) return;
  const confirmed = window.confirm(`Delete "${event.name}"? This cannot be undone.`);
  if (!confirmed) return;
  events = events.filter((evt) => evt.id !== eventId);
  if (activeEventId === eventId) {
    activeEventId = null;
    showView("homeView");
  }
  saveEvents();
  renderHistoryList();
}

