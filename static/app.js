/**
 * CDR SMS Inspector & Studio - Frontend Logic
 */

// Global State
let gSchema = null;
let gRawText = "";
let gParsedLines = [];
let gGroupedSessions = [];
let gActiveView = "smart"; // smart | grouped | grid | raw
let gSelectedLineIdx = null;
let gFocusedFieldIdx = null;
let gSearchQuery = "";
let gSortColumn = null;
let gSortAsc = true;

// DOM Elements
const elBtnLoadSample = document.getElementById("btnLoadSample");
const elFileInput = document.getElementById("fileInput");
const elBtnSaveFile = document.getElementById("btnSaveFile");
const elBtnClearLog = document.getElementById("btnClearLog");
const elBtnConfigModal = document.getElementById("btnConfigModal");
const elBtnThemeToggle = document.getElementById("btnThemeToggle");

const elViewModeSmart = document.getElementById("viewModeSmart");
const elViewModeGrouped = document.getElementById("viewModeGrouped");
const elViewModeGrid = document.getElementById("viewModeGrid");
const elViewModeRaw = document.getElementById("viewModeRaw");

const elPanelSmart = document.getElementById("panelSmart");
const elPanelGrouped = document.getElementById("panelGrouped");
const elPanelGrid = document.getElementById("panelGrid");
const elPanelRaw = document.getElementById("panelRaw");

const elSmartLinesWrapper = document.getElementById("smartLinesWrapper");
const elGroupedCardsContainer = document.getElementById("groupedCardsContainer");
const elCdrTableHead = document.getElementById("cdrTableHead");
const elCdrTableBody = document.getElementById("cdrTableBody");
const elRawTextArea = document.getElementById("rawTextArea");
const elBtnApplyRaw = document.getElementById("btnApplyRaw");

const elFilterInput = document.getElementById("filterInput");
const elBtnClearFilter = document.getElementById("btnClearFilter");

const elStatTotalCdr = document.getElementById("statTotalCdr");
const elStatTotalSms = document.getElementById("statTotalSms");
const elStatDelivered = document.getElementById("statDelivered");
const elStatErrors = document.getElementById("statErrors");
const elStatRecipients = document.getElementById("statRecipients");
const elBadgeSmsCount = document.getElementById("badgeSmsCount");

const elInspectorSidebar = document.getElementById("inspectorSidebar");
const elBtnCloseInspector = document.getElementById("btnCloseInspector");
const elInspectorEmpty = document.getElementById("inspectorEmpty");
const elInspectorDetails = document.getElementById("inspectorDetails");
const elInspectSmsSummary = document.getElementById("inspectSmsSummary");
const elInspectFieldFocus = document.getElementById("inspectFieldFocus");
const elInspectFieldsList = document.getElementById("inspectFieldsList");
const elInspectFieldsCount = document.getElementById("inspectFieldsCount");

const elFieldPopover = document.getElementById("fieldPopover");
const elPopoverBadge = document.getElementById("popoverBadge");
const elPopoverTitle = document.getElementById("popoverTitle");
const elPopoverValue = document.getElementById("popoverValue");
const elPopoverDecoded = document.getElementById("popoverDecoded");
const elPopoverDecodedRow = document.getElementById("popoverDecodedRow");
const elPopoverDesc = document.getElementById("popoverDesc");

const elConfigModal = document.getElementById("configModal");
const elBtnCloseConfigModal = document.getElementById("btnCloseConfigModal");
const elConfigTableBody = document.getElementById("configTableBody");
const elCfgDelimiter = document.getElementById("cfgDelimiter");
const elBtnSaveConfig = document.getElementById("btnSaveConfig");
const elBtnResetConfig = document.getElementById("btnResetConfig");

const elBtnExpandAllSessions = document.getElementById("btnExpandAllSessions");
const elBtnCollapseAllSessions = document.getElementById("btnCollapseAllSessions");

// Initialize on Load
document.addEventListener("DOMContentLoaded", async () => {
  setupEventListeners();
  await loadSchema();
  await loadSample();
});

// Setup Listeners
function setupEventListeners() {
  // Theme Toggle
  elBtnThemeToggle.addEventListener("click", () => {
    document.body.classList.toggle("theme-light");
    document.body.classList.toggle("theme-dark");
  });

  // View Switchers
  elViewModeSmart.addEventListener("click", () => switchView("smart"));
  elViewModeGrouped.addEventListener("click", () => switchView("grouped"));
  elViewModeGrid.addEventListener("click", () => switchView("grid"));
  elViewModeRaw.addEventListener("click", () => switchView("raw"));

  // Toolbar Actions
  elBtnLoadSample.addEventListener("click", loadSample);
  elBtnSaveFile.addEventListener("click", saveLogFile);
  elBtnClearLog.addEventListener("click", clearLog);
  elBtnApplyRaw.addEventListener("click", applyRawText);

  // File Upload
  elFileInput.addEventListener("change", handleFileSelect);

  // Search / Filter
  elFilterInput.addEventListener("input", (e) => {
    gSearchQuery = e.target.value.trim().toLowerCase();
    elBtnClearFilter.style.display = gSearchQuery ? "block" : "none";
    renderActiveView();
  });
  elBtnClearFilter.addEventListener("click", () => {
    elFilterInput.value = "";
    gSearchQuery = "";
    elBtnClearFilter.style.display = "none";
    renderActiveView();
  });

  // Config Modal
  elBtnConfigModal.addEventListener("click", openConfigModal);
  elBtnCloseConfigModal.addEventListener("click", closeConfigModal);
  elConfigModal.addEventListener("click", (e) => {
    if (e.target === elConfigModal) closeConfigModal();
  });
  elBtnSaveConfig.addEventListener("click", saveConfig);
  elBtnResetConfig.addEventListener("click", resetConfig);

  // Inspector Close
  elBtnCloseInspector.addEventListener("click", () => {
    elInspectorSidebar.style.display = "none";
  });

  // Expand / Collapse Sessions in Grouped View
  if (elBtnExpandAllSessions) {
    elBtnExpandAllSessions.addEventListener("click", () => {
      document.querySelectorAll(".sms-conversation-card").forEach(c => c.classList.remove("collapsed"));
    });
  }
  if (elBtnCollapseAllSessions) {
    elBtnCollapseAllSessions.addEventListener("click", () => {
      document.querySelectorAll(".sms-conversation-card").forEach(c => c.classList.add("collapsed"));
    });
  }

  // Window drag & drop file
  window.addEventListener("dragover", (e) => e.preventDefault());
  window.addEventListener("drop", async (e) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      const text = await file.text();
      setRawText(text);
      showToast(`Файл "${file.name}" успешно загружен (${(file.size / 1024).toFixed(1)} КБ)`);
    }
  });

  // Global hover popover hide on scroll
  window.addEventListener("scroll", hideFieldPopover, true);
}

// Switch Active View
function switchView(viewName) {
  gActiveView = viewName;
  [elViewModeSmart, elViewModeGrouped, elViewModeGrid, elViewModeRaw].forEach(btn => btn.classList.remove("active"));
  [elPanelSmart, elPanelGrouped, elPanelGrid, elPanelRaw].forEach(p => p.classList.remove("active"));

  if (viewName === "smart") {
    elViewModeSmart.classList.add("active");
    elPanelSmart.classList.add("active");
  } else if (viewName === "grouped") {
    elViewModeGrouped.classList.add("active");
    elPanelGrouped.classList.add("active");
  } else if (viewName === "grid") {
    elViewModeGrid.classList.add("active");
    elPanelGrid.classList.add("active");
  } else if (viewName === "raw") {
    elViewModeRaw.classList.add("active");
    elPanelRaw.classList.add("active");
    elRawTextArea.value = gRawText;
  }

  renderActiveView();
}

// Load Schema from Backend
async function loadSchema() {
  try {
    const res = await fetch("/api/config");
    gSchema = await res.json();
  } catch (err) {
    console.error("Ошибка загрузки схемы:", err);
  }
}

// Load Sample from Backend
async function loadSample() {
  try {
    const res = await fetch("/api/sample");
    const data = await res.json();
    setRawText(data.content || "");
    showToast("Пример CDR лога успешно загружен");
  } catch (err) {
    console.error("Ошибка загрузки примера:", err);
  }
}

// Handle Local File Selection
async function handleFileSelect(e) {
  const file = e.target.files[0];
  if (!file) return;
  const text = await file.text();
  setRawText(text);
  showToast(`Файл "${file.name}" загружен`);
  elFileInput.value = "";
}

// Save Log File
async function saveLogFile() {
  try {
    const res = await fetch("/api/save_file", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: gRawText })
    });
    const result = await res.json();
    if (result.status === "ok") {
      showToast(`Лог сохранен: exported_cdr.log (${result.bytes} байт)`);
    }
  } catch (err) {
    showToast("Ошибка сохранения файла", "error");
  }
}

// Clear Log
function clearLog() {
  if (confirm("Очистить текущий лог?")) {
    setRawText("");
    showToast("Лог очищен");
  }
}

// Apply Raw Textarea Changes
function applyRawText() {
  setRawText(elRawTextArea.value);
  showToast("Изменения текста применены");
  switchView("smart");
}

// Set Raw Text & Trigger Reparsing
function setRawText(text) {
  gRawText = text;
  elRawTextArea.value = text;
  parseCdrText();
  renderMetrics();
  renderActiveView();
}

// ========================================================
// Parser Engine & Session Assembler
// ========================================================
function parseCdrText() {
  gParsedLines = [];
  gGroupedSessions = [];
  if (!gRawText || !gSchema) return;

  const delim = gSchema.delimiter || "|";
  const rawLines = gRawText.split(/\r?\n/);
  
  const sessionMap = new Map();

  rawLines.forEach((lineStr, lineIdx) => {
    const trimmed = lineStr.trim();
    if (!trimmed) return;

    const tokens = trimmed.split(delim);
    
    // Extract key fields according to schema
    const smscId = tokens[0] || "";
    const recordId = tokens[1] || "";
    const timestamp = tokens[2] || "";
    const eventType = tokens[3] || "";
    const direction = tokens[4] || "";
    const accountId = tokens[5] || "";
    const statusCode = tokens[6] || "";
    const extMsgId = tokens[7] || "";
    const sourceAddr = tokens[8] || "";
    const destAddr = tokens[9] || "";
    const sessionId = tokens[15] || "";

    const lineObj = {
      lineIndex: lineIdx + 1,
      raw: trimmed,
      tokens: tokens,
      smscId,
      recordId,
      timestamp,
      formattedTime: formatTimestamp(timestamp),
      parsedDate: parseDateFromTs(timestamp),
      eventType,
      eventTypeDesc: decodeFieldValue(3, eventType),
      direction,
      directionDesc: decodeFieldValue(4, direction),
      accountId,
      statusCode,
      statusCodeDesc: decodeFieldValue(6, statusCode),
      extMsgId,
      sourceAddr,
      destAddr,
      formattedPhone: formatPhoneNumber(destAddr),
      sessionId,
      isSubmit: eventType === "23",
      isDeliver: eventType === "1",
      isSuccess: statusCode === "0" || statusCode === "8"
    };

    gParsedLines.push(lineObj);

    // Grouping logic: primary key is sessionId, fallback to source+dest+timestamp window
    let sKey = sessionId;
    if (!sKey || sKey === "-") {
      sKey = `auto_${sourceAddr}_${destAddr}_${timestamp.substring(0, 14)}`;
    }

    if (!sessionMap.has(sKey)) {
      sessionMap.set(sKey, {
        sessionId: sKey,
        displayId: sessionId || "Без Session UID",
        sourceAddr: sourceAddr,
        destAddr: destAddr,
        formattedPhone: formatPhoneNumber(destAddr),
        lines: [],
        submitRecord: null,
        deliverRecord: null,
        startTime: null,
        endTime: null,
        durationMs: 0,
        status: "pending",
        hasError: false
      });
    }

    const session = sessionMap.get(sKey);
    session.lines.push(lineObj);

    if (lineObj.isSubmit) {
      session.submitRecord = lineObj;
    }
    if (lineObj.isDeliver) {
      session.deliverRecord = lineObj;
    }

    // Determine session status
    if (lineObj.statusCode !== "0" && lineObj.statusCode !== "8") {
      session.hasError = true;
    }
  });

  // Calculate session metadata (duration, final state)
  sessionMap.forEach(session => {
    // Sort lines by record ID / time
    session.lines.sort((a, b) => a.lineIndex - b.lineIndex);

    if (session.lines.length > 0) {
      const first = session.lines[0];
      const last = session.lines[session.lines.length - 1];
      session.startTime = first.formattedTime;
      session.endTime = last.formattedTime;

      if (first.parsedDate && last.parsedDate) {
        session.durationMs = Math.max(0, last.parsedDate.getTime() - first.parsedDate.getTime());
      }
    }

    if (session.hasError) {
      session.status = "error";
    } else if (session.deliverRecord) {
      session.status = "delivered";
    } else if (session.submitRecord) {
      session.status = "accepted";
    } else {
      session.status = "unknown";
    }

    gGroupedSessions.push(session);
  });
}

// Timestamp formatter: 20261118090030185 -> 18.11.2026 09:00:30.185
function formatTimestamp(ts) {
  if (!ts || ts.length < 14) return ts;
  const year = ts.substring(0, 4);
  const month = ts.substring(4, 6);
  const day = ts.substring(6, 8);
  const hour = ts.substring(8, 10);
  const min = ts.substring(10, 12);
  const sec = ts.substring(12, 14);
  const ms = ts.length >= 17 ? ts.substring(14, 17) : "";
  return `${day}.${month}.${year} ${hour}:${min}:${sec}${ms ? '.' + ms : ''}`;
}

function parseDateFromTs(ts) {
  if (!ts || ts.length < 14) return null;
  const year = parseInt(ts.substring(0, 4), 10);
  const month = parseInt(ts.substring(4, 6), 10) - 1;
  const day = parseInt(ts.substring(6, 8), 10);
  const hour = parseInt(ts.substring(8, 10), 10);
  const min = parseInt(ts.substring(10, 12), 10);
  const sec = parseInt(ts.substring(12, 14), 10);
  const ms = ts.length >= 17 ? parseInt(ts.substring(14, 17), 10) : 0;
  return new Date(year, month, day, hour, min, sec, ms);
}

// Decode Phone Number with country & operator info
function formatPhoneNumber(phone) {
  if (!phone) return "—";
  const clean = phone.replace(/\D/g, "");
  
  // Belarus numbers
  if (clean.startsWith("375")) {
    const code = clean.substring(3, 5);
    const part1 = clean.substring(5, 8);
    const part2 = clean.substring(8, 10);
    const part3 = clean.substring(10, 12);
    let operator = "Беларусь";
    if (code === "25") operator = "Беларусь life:)";
    else if (code === "29" || code === "33") operator = "Беларусь МТС/А1";
    else if (code === "44") operator = "Беларусь А1";

    return `+375 (${code}) ${part1}-${part2}-${part3} [${operator}]`;
  }
  
  // Russia numbers
  if (clean.startsWith("79") && clean.length === 11) {
    return `+7 (${clean.substring(1, 4)}) ${clean.substring(4, 7)}-${clean.substring(7, 9)}-${clean.substring(9, 11)} [РФ Мобильный]`;
  }

  return `+${clean}`;
}

// Decode value using schema mapping
function decodeFieldValue(fieldIndex, val) {
  if (!gSchema || !gSchema.fields) return val;
  const field = gSchema.fields.find(f => f.index === fieldIndex);
  if (!field) return val;

  if (field.mapping && field.mapping[val]) {
    return field.mapping[val];
  }
  if (field.type === "timestamp") {
    return formatTimestamp(val);
  }
  if (field.type === "phone") {
    return formatPhoneNumber(val);
  }
  return val;
}

// Update Top Metrics
function renderMetrics() {
  const totalCdr = gParsedLines.length;
  const totalSms = gGroupedSessions.length;
  const delivered = gGroupedSessions.filter(s => s.status === "delivered").length;
  const errors = gGroupedSessions.filter(s => s.status === "error").length;

  const recipients = new Set(gParsedLines.map(l => l.destAddr).filter(Boolean));

  elStatTotalCdr.textContent = totalCdr;
  elStatTotalSms.textContent = totalSms;
  elBadgeSmsCount.textContent = totalSms;
  elStatDelivered.textContent = delivered;
  elStatErrors.textContent = errors;
  elStatRecipients.textContent = recipients.size;
}

// Render Active View
function renderActiveView() {
  if (gActiveView === "smart") {
    renderSmartView();
  } else if (gActiveView === "grouped") {
    renderGroupedView();
  } else if (gActiveView === "grid") {
    renderGridView();
  }
}

// ========================================================
// View 1: Smart Highlighted Editor with SMS Separators
// ========================================================
function renderSmartView() {
  elSmartLinesWrapper.innerHTML = "";
  if (gParsedLines.length === 0) {
    elSmartLinesWrapper.innerHTML = '<div style="color:var(--text-dim); padding:20px; text-align:center;">Нет данных для отображения. Загрузите файл или пример лога.</div>';
    return;
  }

  // Filter lines if search active
  const filteredSessions = gGroupedSessions.filter(session => {
    if (!gSearchQuery) return true;
    return session.lines.some(l => l.raw.toLowerCase().includes(gSearchQuery));
  });

  if (filteredSessions.length === 0) {
    elSmartLinesWrapper.innerHTML = '<div style="color:var(--text-dim); padding:20px; text-align:center;">По вашему поисковому запросу ничего не найдено.</div>';
    return;
  }

  filteredSessions.forEach((session, sIdx) => {
    // Create SMS Session Block (groups CDRs of same SMS)
    const sessionBlock = document.createElement("div");
    sessionBlock.className = "sms-session-block";

    // Session Header / Divider Bar
    const header = document.createElement("div");
    header.className = "sms-session-header";

    const isOk = session.status === "delivered";
    const statusText = isOk ? "✓ Доставлено (Submit + Deliver)" : (session.status === "accepted" ? "⏳ В очереди (Submit)" : "⚠ Ошибка");

    header.innerHTML = `
      <div class="session-hdr-left">
        <span class="session-badge">SMS #${sIdx + 1}</span>
        <span class="session-route">${escapeHtml(session.sourceAddr)} <span class="session-arrow">➔</span> ${escapeHtml(session.formattedPhone)}</span>
      </div>
      <div class="session-hdr-right">
        <span>🕒 ${session.startTime || ''}</span>
        ${session.durationMs ? `<span>⏱ ${session.durationMs} мс</span>` : ''}
        <span class="session-status-tag ${isOk ? 'ok' : 'err'}">${statusText}</span>
      </div>
    `;
    sessionBlock.appendChild(header);

    // Render each CDR row line in this session
    session.lines.forEach(lineObj => {
      const row = document.createElement("div");
      row.className = `cdr-row-line ${gSelectedLineIdx === lineObj.lineIndex ? 'selected' : ''}`;
      row.dataset.lineIdx = lineObj.lineIndex;

      // Line number & PDU Badge
      const numSpan = document.createElement("span");
      numSpan.className = "line-num";
      numSpan.textContent = lineObj.lineIndex;

      const pduBadge = document.createElement("span");
      pduBadge.className = `line-pdu-badge ${lineObj.isSubmit ? 'submit' : 'deliver'}`;
      pduBadge.textContent = lineObj.isSubmit ? 'SUBMIT' : (lineObj.isDeliver ? 'DELIVER' : `PDU ${lineObj.eventType}`);

      // Tokens container
      const tokensContainer = document.createElement("div");
      tokensContainer.className = "line-tokens";

      lineObj.tokens.forEach((val, fIdx) => {
        if (fIdx > 0) {
          const delim = document.createElement("span");
          delim.className = "pipe-delim";
          delim.textContent = "|";
          tokensContainer.appendChild(delim);
        }

        const tokenSpan = document.createElement("span");
        tokenSpan.className = `f-token ${getTokenCssClass(fIdx, val)}`;
        tokenSpan.textContent = val || " ";
        tokenSpan.dataset.fieldIdx = fIdx;
        tokenSpan.dataset.value = val;
        tokenSpan.dataset.lineIdx = lineObj.lineIndex;

        // Hover Tooltip Events
        tokenSpan.addEventListener("mouseenter", (e) => showFieldPopover(e, fIdx, val, lineObj));
        tokenSpan.addEventListener("mouseleave", hideFieldPopover);

        // Click selects line and shows in inspector
        tokenSpan.addEventListener("click", (e) => {
          e.stopPropagation();
          selectLine(lineObj.lineIndex, fIdx);
        });

        tokensContainer.appendChild(tokenSpan);
      });

      row.appendChild(numSpan);
      row.appendChild(pduBadge);
      row.appendChild(tokensContainer);

      row.addEventListener("click", () => selectLine(lineObj.lineIndex, null));

      sessionBlock.appendChild(row);
    });

    elSmartLinesWrapper.appendChild(sessionBlock);
  });
}

function getTokenCssClass(fIdx, val) {
  if (fIdx === 0) return "tok-node";
  if (fIdx === 1) return "tok-id";
  if (fIdx === 2) return "tok-time";
  if (fIdx === 3) return "tok-type";
  if (fIdx === 4) return "tok-dir";
  if (fIdx === 5) return "tok-account";
  if (fIdx === 6) return (val === "0" || val === "8") ? "tok-status-ok" : "tok-status-err";
  if (fIdx === 7) return "tok-extid";
  if (fIdx === 8) return "tok-source";
  if (fIdx === 9) return "tok-phone";
  if (fIdx === 15) return "tok-session";
  if (fIdx >= 16 && fIdx <= 19) return "tok-extra";
  return "tok-muted";
}

// ========================================================
// View 2: Grouped SMS Cards View (Submit + Deliver Lifecycle)
// ========================================================
function renderGroupedView() {
  elGroupedCardsContainer.innerHTML = "";

  const filtered = gGroupedSessions.filter(session => {
    if (!gSearchQuery) return true;
    return session.lines.some(l => l.raw.toLowerCase().includes(gSearchQuery));
  });

  if (filtered.length === 0) {
    elGroupedCardsContainer.innerHTML = '<div style="color:var(--text-dim); padding:20px; text-align:center;">Нет SMS сообщений для отображения.</div>';
    return;
  }

  filtered.forEach((session, sIdx) => {
    const card = document.createElement("div");
    card.className = "sms-conversation-card";

    const isOk = session.status === "delivered";
    const submit = session.submitRecord;
    const deliver = session.deliverRecord;

    card.innerHTML = `
      <div class="card-top-bar">
        <div class="card-actors">
          <div class="actor-badge">
            <span class="actor-source">${escapeHtml(session.sourceAddr)}</span>
            <span class="arrow-icon">➔</span>
            <span class="actor-dest">${escapeHtml(session.formattedPhone)}</span>
          </div>
        </div>
        <div class="card-meta-tags">
          ${session.durationMs ? `<span class="rtt-pill">Задержка сети: ${session.durationMs} мс</span>` : ''}
          <span class="session-status-tag ${isOk ? 'ok' : 'err'}">${isOk ? '✓ Доставлено абоненту' : 'Обработка'}</span>
        </div>
      </div>

      <div class="card-timeline">
        <!-- Step 1: Submit_SM -->
        <div class="timeline-step">
          <div class="step-marker success">1</div>
          <div class="step-content">
            <div class="step-header">
              <span class="step-title">📤 Шаг 1: Запрос на отправку SMS (SUBMIT_SM)</span>
              <span class="step-time">${submit ? submit.formattedTime : '—'}</span>
            </div>
            <div class="step-details">
              ${submit ? `
                Запись CDR <b>#${submit.recordId}</b> | Узел: <b>${submit.smscId}</b> | Аккаунт: <b>${submit.accountId}</b> | Статус: <b class="text-success">${submit.statusCodeDesc}</b>
              ` : 'Запись SUBMIT_SM отсутствует в выборке'}
            </div>
          </div>
        </div>

        <!-- Step 2: Deliver_SM / DLR -->
        <div class="timeline-step">
          <div class="step-marker ${deliver ? 'success' : ''}">2</div>
          <div class="step-content">
            <div class="step-header">
              <span class="step-title">📬 Шаг 2: Отчет о доставке абоненту (DELIVER_SM / DLR)</span>
              <span class="step-time">${deliver ? deliver.formattedTime : '—'}</span>
            </div>
            <div class="step-details">
              ${deliver ? `
                Запись CDR <b>#${deliver.recordId}</b> | SMSC Message ID: <b>${deliver.extMsgId}</b> | Код статуса: <b class="text-success">${deliver.statusCodeDesc}</b>
              ` : 'Ожидание отчета о доставке (DLR)...'}
            </div>
          </div>
        </div>
      </div>

      <div class="card-footer-raw">
        <span style="color:var(--text-dim); font-family:var(--font-mono); font-size:11px;">
          Session UID: <b>${escapeHtml(session.displayId)}</b>
        </span>
        <button class="btn btn-secondary btn-sm btn-inspect-session" data-session-id="${escapeHtml(session.sessionId)}">
          Открыть в инспекторе
        </button>
      </div>
    `;

    card.querySelector(".btn-inspect-session").addEventListener("click", () => {
      if (session.lines.length > 0) {
        selectLine(session.lines[0].lineIndex, null);
      }
    });

    elGroupedCardsContainer.appendChild(card);
  });
}

// ========================================================
// View 3: Data Grid Table View
// ========================================================
function renderGridView() {
  if (!gSchema || !gSchema.fields) return;

  // Build Head
  elCdrTableHead.innerHTML = "";
  const hRow = document.createElement("tr");

  // Fixed Line # column
  const thNum = document.createElement("th");
  thNum.textContent = "#";
  thNum.style.width = "40px";
  hRow.appendChild(thNum);

  gSchema.fields.forEach(f => {
    const th = document.createElement("th");
    th.textContent = f.label || f.name;
    th.title = f.desc || "";
    th.dataset.fieldIndex = f.index;
    th.addEventListener("click", () => sortGridByColumn(f.index));
    hRow.appendChild(th);
  });
  elCdrTableHead.appendChild(hRow);

  // Build Body
  elCdrTableBody.innerHTML = "";
  const filtered = gParsedLines.filter(line => {
    if (!gSearchQuery) return true;
    return line.raw.toLowerCase().includes(gSearchQuery);
  });

  // Sorting
  if (gSortColumn !== null) {
    filtered.sort((a, b) => {
      const valA = a.tokens[gSortColumn] || "";
      const valB = b.tokens[gSortColumn] || "";
      return gSortAsc ? valA.localeCompare(valB, undefined, { numeric: true }) : valB.localeCompare(valA, undefined, { numeric: true });
    });
  }

  filtered.forEach(lineObj => {
    const tr = document.createElement("tr");
    if (gSelectedLineIdx === lineObj.lineIndex) tr.classList.add("selected");

    const tdNum = document.createElement("td");
    tdNum.textContent = lineObj.lineIndex;
    tdNum.style.color = "var(--text-dim)";
    tr.appendChild(tdNum);

    gSchema.fields.forEach(f => {
      const td = document.createElement("td");
      const rawVal = lineObj.tokens[f.index] || "";
      const decoded = decodeFieldValue(f.index, rawVal);

      td.textContent = (decoded !== rawVal && f.type !== "phone" && f.type !== "timestamp") 
        ? `${rawVal} (${decoded})` 
        : decoded;

      // Colorize special cells
      if (f.index === 6) {
        td.style.color = (rawVal === "0" || rawVal === "8") ? "var(--c-status)" : "var(--c-status-err)";
        td.style.fontWeight = "600";
      } else if (f.index === 8) {
        td.style.color = "var(--c-source)";
      } else if (f.index === 9) {
        td.style.color = "var(--c-phone)";
      }

      td.addEventListener("mouseenter", (e) => showFieldPopover(e, f.index, rawVal, lineObj));
      td.addEventListener("mouseleave", hideFieldPopover);

      tr.appendChild(td);
    });

    tr.addEventListener("click", () => selectLine(lineObj.lineIndex, null));
    elCdrTableBody.appendChild(tr);
  });
}

function sortGridByColumn(colIndex) {
  if (gSortColumn === colIndex) {
    gSortAsc = !gSortAsc;
  } else {
    gSortColumn = colIndex;
    gSortAsc = true;
  }
  renderGridView();
}

// ========================================================
// Inspector Sidebar Controller
// ========================================================
function selectLine(lineIdx, fieldIdx) {
  gSelectedLineIdx = lineIdx;
  gFocusedFieldIdx = fieldIdx;

  elInspectorSidebar.style.display = "flex";
  elInspectorEmpty.style.display = "none";
  elInspectorDetails.style.display = "block";

  const lineObj = gParsedLines.find(l => l.lineIndex === lineIdx);
  if (!lineObj) return;

  // Highlight rows across views
  document.querySelectorAll(".cdr-row-line").forEach(r => {
    r.classList.toggle("selected", parseInt(r.dataset.lineIdx) === lineIdx);
  });
  document.querySelectorAll(".cdr-table tr").forEach(r => {
    r.classList.remove("selected");
  });

  // Find linked session
  const session = gGroupedSessions.find(s => s.lines.some(l => l.lineIndex === lineIdx));

  // Render SMS Summary Card in Inspector
  if (session) {
    const isOk = session.status === "delivered";
    elInspectSmsSummary.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <span style="font-weight:700; font-size:13px; color:var(--text-main);">Цепочка транзакций SMS</span>
        <span class="session-status-tag ${isOk ? 'ok' : 'err'}">${isOk ? 'Доставлено' : 'Обработка'}</span>
      </div>
      <div style="font-size:12px; margin-bottom:4px;">
        Отправитель: <b style="color:var(--c-source)">${escapeHtml(session.sourceAddr)}</b>
      </div>
      <div style="font-size:12px; margin-bottom:6px;">
        Получатель: <b style="color:var(--c-phone)">${escapeHtml(session.formattedPhone)}</b>
      </div>
      <div style="font-size:11px; color:var(--text-muted); background:var(--bg-primary); padding:6px 8px; border-radius:4px; font-family:var(--font-mono); margin-top:6px;">
        Session ID:<br>${escapeHtml(session.displayId)}
      </div>
      <div style="display:flex; gap:6px; margin-top:10px;">
        ${session.submitRecord ? `
          <button class="btn btn-secondary btn-sm" onclick="selectLine(${session.submitRecord.lineIndex}, null)" style="flex:1;">
            ${session.submitRecord.lineIndex === lineIdx ? '▶ ' : ''}Submit (#${session.submitRecord.recordId})
          </button>
        ` : ''}
        ${session.deliverRecord ? `
          <button class="btn btn-secondary btn-sm" onclick="selectLine(${session.deliverRecord.lineIndex}, null)" style="flex:1;">
            ${session.deliverRecord.lineIndex === lineIdx ? '▶ ' : ''}Deliver (#${session.deliverRecord.recordId})
          </button>
        ` : ''}
      </div>
    `;
  }

  // Render Focused Field Card
  if (fieldIdx !== null && gSchema && gSchema.fields) {
    const field = gSchema.fields.find(f => f.index === fieldIdx);
    const rawVal = lineObj.tokens[fieldIdx] || "";
    const decoded = decodeFieldValue(fieldIdx, rawVal);

    elInspectFieldFocus.style.display = "block";
    elInspectFieldFocus.innerHTML = `
      <div style="font-size:10.5px; font-weight:700; color:var(--accent); text-transform:uppercase; margin-bottom:4px;">
        Выбранное поле #${fieldIdx}: ${field ? field.label : ''}
      </div>
      <div style="font-size:13px; font-weight:700; color:var(--text-main); margin-bottom:4px;">
        ${escapeHtml(decoded)}
      </div>
      <div style="font-size:11px; color:var(--text-dim); margin-bottom:6px;">
        Исходное значение: <code style="color:var(--accent)">${escapeHtml(rawVal)}</code>
      </div>
      <div style="font-size:11.5px; color:var(--text-muted); line-height:1.4;">
        ${field ? field.desc : ''}
      </div>
    `;
  } else {
    elInspectFieldFocus.style.display = "none";
  }

  // Render Full Fields List
  elInspectFieldsList.innerHTML = "";
  if (gSchema && gSchema.fields) {
    elInspectFieldsCount.textContent = gSchema.fields.length;
    gSchema.fields.forEach(f => {
      const rawVal = lineObj.tokens[f.index] || "";
      const decoded = decodeFieldValue(f.index, rawVal);

      const item = document.createElement("div");
      item.className = `field-item-row ${f.index === fieldIdx ? 'focused' : ''}`;

      item.innerHTML = `
        <span class="field-idx">#${f.index}</span>
        <div class="field-name-col">
          <span class="field-name-label">${escapeHtml(f.label || f.name)}</span>
          <span class="field-val-raw">${escapeHtml(rawVal || '—')}</span>
          ${(decoded !== rawVal) ? `<span class="field-decoded-text">↳ ${escapeHtml(decoded)}</span>` : ''}
        </div>
      `;

      item.addEventListener("click", () => {
        selectLine(lineIdx, f.index);
      });

      elInspectFieldsList.appendChild(item);
    });
  }
}

// ========================================================
// Floating Hover Popover (Tooltip)
// ========================================================
function showFieldPopover(e, fieldIdx, rawVal, lineObj) {
  if (!gSchema || !gSchema.fields) return;
  const field = gSchema.fields.find(f => f.index === fieldIdx);
  if (!field) return;

  const decoded = decodeFieldValue(fieldIdx, rawVal);

  elPopoverBadge.textContent = `Поле #${fieldIdx} • ${field.name}`;
  elPopoverTitle.textContent = field.label || field.name;
  elPopoverValue.textContent = rawVal !== "" ? rawVal : "(пусто)";

  if (decoded && decoded !== rawVal) {
    elPopoverDecodedRow.style.display = "flex";
    elPopoverDecoded.textContent = decoded;
  } else {
    elPopoverDecodedRow.style.display = "none";
  }

  elPopoverDesc.textContent = field.desc || "Описание отсутствует";

  // Position popover
  const x = e.clientX + 14;
  const y = e.clientY + 14;

  const maxX = window.innerWidth - 380;
  const maxY = window.innerHeight - 180;

  elFieldPopover.style.left = `${Math.min(x, maxX)}px`;
  elFieldPopover.style.top = `${Math.min(y, maxY)}px`;
  elFieldPopover.classList.add("visible");
}

function hideFieldPopover() {
  elFieldPopover.classList.remove("visible");
}

// ========================================================
// Configuration Modal
// ========================================================
function openConfigModal() {
  if (!gSchema) return;
  elCfgDelimiter.value = gSchema.delimiter || "|";
  elConfigTableBody.innerHTML = "";

  gSchema.fields.forEach(f => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td style="text-align:center; font-weight:600; color:var(--text-dim);">${f.index}</td>
      <td><input type="text" class="cfg-f-name" value="${escapeHtml(f.name)}"></td>
      <td><input type="text" class="cfg-f-label" value="${escapeHtml(f.label)}"></td>
      <td><span style="font-size:11px; color:var(--text-muted);">${f.type || 'string'}</span></td>
      <td><input type="text" class="cfg-f-desc" value="${escapeHtml(f.desc)}"></td>
    `;
    tr.dataset.index = f.index;
    elConfigTableBody.appendChild(tr);
  });

  elConfigModal.classList.add("open");
}

function closeConfigModal() {
  elConfigModal.classList.remove("open");
}

async function saveConfig() {
  const newDelimiter = elCfgDelimiter.value || "|";
  const rows = elConfigTableBody.querySelectorAll("tr");
  const newFields = [];

  rows.forEach(tr => {
    const idx = parseInt(tr.dataset.index, 10);
    const oldField = gSchema.fields.find(f => f.index === idx) || {};
    const name = tr.querySelector(".cfg-f-name").value.trim();
    const label = tr.querySelector(".cfg-f-label").value.trim();
    const desc = tr.querySelector(".cfg-f-desc").value.trim();

    newFields.push({
      ...oldField,
      index: idx,
      name,
      label,
      desc
    });
  });

  const newConfig = {
    delimiter: newDelimiter,
    fields: newFields
  };

  try {
    const res = await fetch("/api/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ schema_data: newConfig })
    });
    if (res.ok) {
      gSchema = newConfig;
      closeConfigModal();
      parseCdrText();
      renderActiveView();
      showToast("Схема CDR успешно обновлена");
    }
  } catch (err) {
    showToast("Ошибка сохранения схемы", "error");
  }
}

async function resetConfig() {
  if (confirm("Сбросить схему к начальным заводским настройкам?")) {
    try {
      const res = await fetch("/api/config/reset", { method: "POST" });
      gSchema = await res.json();
      closeConfigModal();
      parseCdrText();
      renderActiveView();
      showToast("Схема сброшена по умолчанию");
    } catch (err) {
      showToast("Ошибка сброса", "error");
    }
  }
}

// Toast Notifications Helper
function showToast(message, type = "info") {
  const container = document.getElementById("toastContainer");
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.innerHTML = `
    <span>${type === 'error' ? '❌' : 'ℹ️'}</span>
    <span>${escapeHtml(message)}</span>
  `;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(100%)";
    toast.style.transition = "all 0.2s";
    setTimeout(() => toast.remove(), 200);
  }, 3000);
}

// Utility: Escape HTML
function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
