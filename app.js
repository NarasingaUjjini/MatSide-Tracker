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

  qs("#viewStatsBtn").addEventListener("click", () => {
    renderStatistics();
    showView("statisticsView");
  });

  document.querySelectorAll('button[data-action="backHome"]').forEach((btn) => {
    btn.addEventListener("click", () => showView("homeView"));
  });

  qs("#startDualBtn").addEventListener("click", startDual);
  qs("#startTournamentBtn").addEventListener("click", startTournament);
  qs("#addTournamentWrestlerBtn").addEventListener("click", addTournamentWrestler);
  qs("#tournamentRosterBody").addEventListener("click", handleTournamentRemove);
  qs("#wrestlerList").addEventListener("click", handleStatButton);
  qs("#wrestlerList").addEventListener("click", handleWrestlerSwitch);
  qs("#wrestlerList").addEventListener("submit", handleMatchFormSubmit);
  
  // GitHub sync buttons
  qs("#syncSettingsBtn").addEventListener("click", openSyncModal);
  qs("#connectGitHubBtn").addEventListener("click", connectGitHub);
  qs("#disconnectGitHubBtn").addEventListener("click", disconnectGitHub);
  document.querySelectorAll('button[data-action="closeSyncModal"]').forEach((btn) => {
    btn.addEventListener("click", closeSyncModal);
  });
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
      <td>
        <input type="text" data-weight="${weight}" data-index="${index}" data-secondary="true" placeholder="Secondary wrestler (optional)" />
      </td>
    `;
    tbody.appendChild(row);
  });
}

function resetDualInputs() {
  qs("#dualNameInput").value = "";
  qs("#dualDateInput").value = "";
  renderDualRosterInputs();
}

function resetTournamentInputs() {
  qs("#tournamentNameInput").value = "";
  qs("#tournamentDateInput").value = "";
  qs("#tourneyWrestlerName").value = "";
  qs("#tourneyWrestlerWeight").value = "";
  tournamentRosterBuffer = [];
  renderTournamentRoster();
}

function startDual() {
  const name = qs("#dualNameInput").value.trim() || "Untitled Dual";
  const date = qs("#dualDateInput").value || null;
  const inputs = [...document.querySelectorAll("#dualRosterBody input:not([data-secondary])")];
  const wrestlers = inputs
    .map((input) => {
      const weight = input.dataset.weight;
      const index = input.dataset.index;
      const primaryName = input.value.trim();
      const secondaryInput = document.querySelector(
        `#dualRosterBody input[data-weight="${weight}"][data-secondary="true"]`
      );
      const secondaryName = secondaryInput ? secondaryInput.value.trim() : "";
      
      return {
        name: primaryName,
        weight: weight,
        secondary: secondaryName || null,
      };
    })
    .filter((w) => w.name);

  if (!wrestlers.length) {
    alert("Add at least one wrestler to begin the dual.");
    return;
  }

  const event = buildEvent(name, "dual", wrestlers, date);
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
  const date = qs("#tournamentDateInput").value || null;
  if (!tournamentRosterBuffer.length) {
    alert("Add at least one wrestler before starting.");
    return;
  }
  const event = buildEvent(name, "tournament", tournamentRosterBuffer, date);
  events.push(event);
  saveEvents();
  openEvent(event.id);
}

function buildEvent(name, type, wrestlers, date = null) {
  return {
    id: crypto.randomUUID(),
    name,
    type,
    date: date || null,
    createdAt: new Date().toISOString(),
    wrestlers: wrestlers.map((w) => ({
      id: crypto.randomUUID(),
      name: w.name,
      weight: w.weight,
      secondary: w.secondary || null,
      isSecondary: false,
      matches: [],
    })),
    teamScores: { us: 0, opponent: 0 },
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
  const ourScore = event.wrestlers.reduce(
    (sum, w) => sum + w.matches.reduce((s, m) => s + teamPointsFromResult(m.result), 0),
    0
  );
  const opponentScore = event.wrestlers.reduce(
    (sum, w) => sum + w.matches.reduce((s, m) => s + opponentPointsFromResult(m.result), 0),
    0
  );
  const pill = document.createElement("span");
  pill.className = "score-pill";
  pill.textContent = `Team Score: ${ourScore}-${opponentScore}`;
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
    
    const displayName = wrestler.isSecondary ? wrestler.secondary : wrestler.name;
    card.querySelector('[data-field="name"]').textContent = displayName || "Unnamed";
    card.querySelector('[data-field="weight"]').textContent = `${wrestler.weight} lbs`;
    card.querySelector('[data-field="record"]').textContent = formatRecord(wrestler.matches);
    card.querySelector(".match-form").dataset.wrestlerId = wrestler.id;
    card.querySelector('[data-field="history"]').innerHTML = renderMatchHistory(wrestler.matches);
    
    // Add switch button if secondary wrestler exists
    if (wrestler.secondary) {
      const switchBtn = document.createElement("button");
      switchBtn.type = "button";
      switchBtn.className = "wrestler-switch-btn";
      switchBtn.textContent = wrestler.isSecondary ? `Switch to ${wrestler.name}` : `Switch to ${wrestler.secondary}`;
      switchBtn.dataset.wrestlerId = wrestler.id;
      card.querySelector("header").appendChild(switchBtn);
    }
    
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
          ${match.notes ? `<br><em>Notes: ${match.notes}</em>` : ""}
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

function handleWrestlerSwitch(event) {
  if (!event.target.classList.contains("wrestler-switch-btn")) return;
  const button = event.target;
  const wrestlerId = button.dataset.wrestlerId;
  switchWrestler(wrestlerId);
}

function switchWrestler(wrestlerId) {
  const event = getActiveEvent();
  if (!event) return;
  
  const wrestler = event.wrestlers.find((w) => w.id === wrestlerId);
  if (!wrestler || !wrestler.secondary) return;
  
  wrestler.isSecondary = !wrestler.isSecondary;
  saveEvents();
  renderWrestlerCards(event);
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
    notes: form.notes.value.trim() || null,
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
    case "Win by Tech Fall":
      return 5;
    case "Major Decision":
    case "Win by Major Decision":
      return 4;
    case "Decision":
    case "Win by Decision":
      return 3;
    default:
      return 0;
  }
}

function opponentPointsFromResult(result) {
  switch (result) {
    case "Loss by Fall":
    case "Forfeit":
    case "Injury Default":
      return 6;
    case "Loss by Tech Fall":
      return 5;
    case "Loss by Major Decision":
      return 4;
    case "Loss by Decision":
      return 3;
    default:
      return 0;
  }
}

function formatRecord(matches) {
  const wins = matches.filter((m) => isWin(m.result)).length;
  const losses = matches.filter((m) => isLoss(m.result)).length;
  return `${wins}-${losses}`;
}

function isWin(result) {
  return result.startsWith("Win by") || ["Fall", "Tech Fall", "Major Decision", "Decision", "Forfeit", "Injury Default"].includes(result);
}

function isLoss(result) {
  return result.startsWith("Loss by");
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
  // Also sync to GitHub if connected
  if (githubSync && githubSync.isConnected()) {
    githubSync.uploadData(events).catch((error) => {
      console.error("Failed to sync to GitHub:", error);
    });
  }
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

// GitHub Sync Functions
function openSyncModal() {
  qs("#syncModal").classList.remove("hidden");
  updateSyncModalUI();
}

function closeSyncModal() {
  qs("#syncModal").classList.add("hidden");
  qs("#githubToken").value = "";
  qs("#syncMessage").textContent = "";
}

function updateSyncModalUI() {
  const isConnected = githubSync.isConnected();
  qs("#connectGitHubBtn").classList.toggle("hidden", isConnected);
  qs("#disconnectGitHubBtn").classList.toggle("hidden", !isConnected);
  qs("#githubToken").disabled = isConnected;
  qs("#githubRepo").disabled = isConnected;
  
  if (isConnected) {
    qs("#githubRepo").value = githubSync.repo;
    qs("#syncMessage").textContent = `✓ Connected to ${githubSync.owner}/${githubSync.repo}`;
    qs("#syncMessage").style.color = "green";
  } else {
    qs("#githubRepo").value = "";
    qs("#syncMessage").textContent = "";
  }
  
  // Update home view sync status
  const syncSection = qs("#syncStatus");
  if (githubSync.isConnected()) {
    syncSection.classList.remove("hidden");
    qs("#syncStatusText").textContent = `✓ Synced to ${githubSync.owner}/${githubSync.repo}`;
  } else {
    syncSection.classList.add("hidden");
  }
}

async function connectGitHub() {
  const token = qs("#githubToken").value.trim();
  const repo = qs("#githubRepo").value.trim();
  const message = qs("#syncMessage");

  if (!token || !repo) {
    message.textContent = "❌ Please fill in all fields";
    message.style.color = "#c62828";
    return;
  }

  message.textContent = "Connecting...";
  message.style.color = "#5a6b89";

  try {
    // Test connection
    const testResponse = await fetch('https://api.github.com/user', {
      headers: {
        'Authorization': `token ${token}`,
        'Accept': 'application/vnd.github.v3+json'
      }
    });

    if (!testResponse.ok) {
      throw new Error("Invalid token");
    }

    const userData = await testResponse.json();
    const owner = userData.login;

    // Create repo if needed
    githubSync.saveCredentials(token, repo, owner);
    const repoCreated = await githubSync.createRepositoryIfNeeded();

    if (!repoCreated) {
      throw new Error("Failed to create or access repository");
    }

    // Upload current data
    await githubSync.uploadData(events);

    message.textContent = "✓ Connected successfully! Data synced to GitHub.";
    message.style.color = "green";
    
    setTimeout(() => {
      updateSyncModalUI();
    }, 1000);

  } catch (error) {
    message.textContent = `❌ Connection failed: ${error.message}`;
    message.style.color = "#c62828";
    githubSync.clearCredentials();
  }
}

async function disconnectGitHub() {
  if (window.confirm("Disconnect GitHub sync? Your local data will remain.")) {
    githubSync.clearCredentials();
    updateSyncModalUI();
    qs("#syncMessage").textContent = "Disconnected";
    qs("#syncMessage").style.color = "#5a6b89";
  }
}

// Modified saveEvents to also sync to GitHub
function savingEventsWithSync() {
  saveEvents();
  if (githubSync.isConnected()) {
    githubSync.uploadData(events).catch((error) => {
      console.error("Failed to sync to GitHub:", error);
    });
  }
}

// Statistics Functions
function renderStatistics() {
  const container = qs("#statisticsContainer");
  
  if (!events.length) {
    container.innerHTML = '<div class="no-stats">No match data yet. Create a dual meet or tournament to start tracking statistics.</div>';
    return;
  }

  // Aggregate all wrestlers from all events
  const wrestlerStats = {};
  
  events.forEach((event) => {
    event.wrestlers.forEach((wrestler) => {
      if (!wrestlerStats[wrestler.id]) {
        wrestlerStats[wrestler.id] = {
          id: wrestler.id,
          name: wrestler.name,
          weight: wrestler.weight,
          matches: []
        };
      }
      wrestlerStats[wrestler.id].matches.push(...wrestler.matches);
    });
  });

  const wrestlers = Object.values(wrestlerStats);

  if (!wrestlers.some(w => w.matches.length > 0)) {
    container.innerHTML = '<div class="no-stats">No matches recorded yet. Log some matches to see statistics.</div>';
    return;
  }

  container.innerHTML = wrestlers
    .filter(w => w.matches.length > 0)
    .map(wrestler => renderWrestlerStatsCard(wrestler))
    .join("");
}

function renderWrestlerStatsCard(wrestler) {
  const stats = calculateWrestlerStats(wrestler.matches);
  
  return `
    <div class="wrestler-stats-card">
      <h3>${wrestler.name} (${wrestler.weight} lbs)</h3>
      
      <div class="stats-grid">
        <div class="stat-box">
          <div class="stat-label">Record</div>
          <div class="stat-value">${stats.wins}-${stats.losses}</div>
          <div class="stat-subtext">${stats.winPercentage}%</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Matches</div>
          <div class="stat-value">${stats.total}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Team Points</div>
          <div class="stat-value">${stats.totalPoints}</div>
          <div class="stat-subtext">Avg: ${stats.avgPoints}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Pins</div>
          <div class="stat-value">${stats.pins}</div>
          <div class="stat-subtext">${stats.pinPercentage}% of wins</div>
        </div>
      </div>

      <div class="match-breakdown">
        <h4>Win Types Breakdown</h4>
        <div class="breakdown-list">
          <div class="breakdown-item">
            <strong>${stats.winTypes.fall}</strong>
            Falls
          </div>
          <div class="breakdown-item">
            <strong>${stats.winTypes.techFall}</strong>
            Tech Falls
          </div>
          <div class="breakdown-item">
            <strong>${stats.winTypes.majorDecision}</strong>
            Major Decisions
          </div>
          <div class="breakdown-item">
            <strong>${stats.winTypes.decision}</strong>
            Decisions
          </div>
        </div>
      </div>

      <div class="match-breakdown">
        <h4>Loss Types Breakdown</h4>
        <div class="breakdown-list">
          <div class="breakdown-item">
            <strong>${stats.lossTypes.fall}</strong>
            Falls
          </div>
          <div class="breakdown-item">
            <strong>${stats.lossTypes.techFall}</strong>
            Tech Falls
          </div>
          <div class="breakdown-item">
            <strong>${stats.lossTypes.majorDecision}</strong>
            Major Decisions
          </div>
          <div class="breakdown-item">
            <strong>${stats.lossTypes.decision}</strong>
            Decisions
          </div>
        </div>
      </div>
    </div>
  `;
}

function calculateWrestlerStats(matches) {
  const wins = matches.filter(m => isWin(m.result)).length;
  const losses = matches.filter(m => isLoss(m.result)).length;
  const total = matches.length;
  
  const totalPoints = matches.reduce((sum, m) => sum + teamPointsFromResult(m.result), 0);
  const avgPoints = total > 0 ? (totalPoints / total).toFixed(2) : 0;
  
  const winPercentage = total > 0 ? Math.round((wins / total) * 100) : 0;
  const pins = matches.filter(m => m.result === "Fall" || m.result === "Win by Fall").length;
  const pinPercentage = wins > 0 ? Math.round((pins / wins) * 100) : 0;
  
  // Win types breakdown
  const winTypes = {
    fall: matches.filter(m => m.result === "Fall" || m.result === "Win by Fall").length,
    techFall: matches.filter(m => m.result === "Tech Fall" || m.result === "Win by Tech Fall").length,
    majorDecision: matches.filter(m => m.result === "Major Decision" || m.result === "Win by Major Decision").length,
    decision: matches.filter(m => m.result === "Decision" || m.result === "Win by Decision").length
  };

  // Loss types breakdown
  const lossTypes = {
    fall: matches.filter(m => m.result === "Loss by Fall").length,
    techFall: matches.filter(m => m.result === "Loss by Tech Fall").length,
    majorDecision: matches.filter(m => m.result === "Loss by Major Decision").length,
    decision: matches.filter(m => m.result === "Loss by Decision").length
  };

  return {
    wins,
    losses,
    total,
    totalPoints,
    avgPoints,
    winPercentage,
    pins,
    pinPercentage,
    winTypes,
    lossTypes
  };
}

