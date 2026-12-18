/**
 * CDR SMS Inspector & Studio - Frontend Logic (v1.1)
 * MSGW & SMSFW Multi-format Support, Privacy/RAM-only, Comprehensive Error Dictionaries
 */

// Global State (In-Memory Only)
let gConfig = null;
let gHasBackendApi = false;
let gActiveProfileKey = "auto"; // auto | msgw | smsfw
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
const elFileInput = document.getElementById("fileInput");
const elBtnPasteBuffer = document.getElementById("btnPasteBuffer");
const elBtnSaveFile = document.getElementById("btnSaveFile");
const elBtnClearLog = document.getElementById("btnClearLog");
const elBtnConfigModal = document.getElementById("btnConfigModal");
const elBtnThemeToggle = document.getElementById("btnThemeToggle");
const elSelectProfile = document.getElementById("selectProfile");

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
const elTabBtnErrors = document.getElementById("tabBtnErrors");
const elTabBtnSchema = document.getElementById("tabBtnSchema");
const elTabPaneErrors = document.getElementById("tabPaneErrors");
const elTabPaneSchema = document.getElementById("tabPaneSchema");
const elRefFilterInput = document.getElementById("refFilterInput");
const elSmsfwActionsTable = document.getElementById("smsfwActionsTable");
const elSmsfwTxStatusTable = document.getElementById("smsfwTxStatusTable");
const elDbcdrStatusesTable = document.getElementById("dbcdrStatusesTable");
const elSmsfwRulesTable = document.getElementById("smsfwRulesTable");
const elGsmErrorsTable = document.getElementById("gsmErrorsTable");
const elSmppErrorsTable = document.getElementById("smppErrorsTable");
const elConfigTableBody = document.getElementById("configTableBody");
const elCfgDelimiter = document.getElementById("cfgDelimiter");
const elBtnSaveConfig = document.getElementById("btnSaveConfig");
const elBtnResetConfig = document.getElementById("btnResetConfig");

const elBtnExpandAllSessions = document.getElementById("btnExpandAllSessions");
const elBtnCollapseAllSessions = document.getElementById("btnCollapseAllSessions");

// Initialize on Load
document.addEventListener("DOMContentLoaded", async () => {
  setupEventListeners();
  setupPrivacyZeroRetention();
  await loadConfig();
  renderReferenceTables();
  renderActiveView();
});

// Privacy & Zero Retention Enforcement
function setupPrivacyZeroRetention() {
  // Never preserve query params or hashes in URL history
  if (window.location.search || window.location.hash) {
    try {
      window.history.replaceState(null, "", window.location.pathname);
    } catch (_) {}
  }

  window.addEventListener("beforeunload", () => {
    clearInMemoryData(false);
  });
  window.addEventListener("pagehide", () => {
    clearInMemoryData(false);
  });
  window.addEventListener("unload", () => {
    clearInMemoryData(false);
  });
  // Defeat Back/Forward Cache (bfcache) restoration
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) {
      clearInMemoryData(false);
    }
  });
}

function clearInMemoryData(showNotification = true) {
  gRawText = "";
  gParsedLines.length = 0;
  gGroupedSessions.length = 0;
  gParsedLines = [];
  gGroupedSessions = [];
  gSelectedLineIdx = null;
  gFocusedFieldIdx = null;
  gSearchQuery = "";

  if (elRawTextArea) elRawTextArea.value = "";
  if (elFilterInput) elFilterInput.value = "";
  if (elRefFilterInput) elRefFilterInput.value = "";
  if (elFileInput) elFileInput.value = "";
  if (elBtnClearFilter) elBtnClearFilter.style.display = "none";

  if (elSmartLinesWrapper) elSmartLinesWrapper.innerHTML = "";
  if (elGroupedCardsContainer) elGroupedCardsContainer.innerHTML = "";
  if (elCdrTableHead) elCdrTableHead.innerHTML = "";
  if (elCdrTableBody) elCdrTableBody.innerHTML = "";
  if (elInspectSmsSummary) elInspectSmsSummary.innerHTML = "";
  if (elInspectFieldFocus) elInspectFieldFocus.innerHTML = "";
  if (elInspectFieldsList) elInspectFieldsList.innerHTML = "";

  if (elPopoverValue) elPopoverValue.textContent = "";
  if (elPopoverDecoded) elPopoverDecoded.textContent = "";
  hideFieldPopover();

  renderMetrics();
  renderActiveView();

  if (elInspectorDetails) elInspectorDetails.style.display = "none";
  if (elInspectorEmpty) elInspectorEmpty.style.display = "flex";

  if (showNotification) {
    showToast("Оперативная память и DOM очищены. Данные удалены без следов.");
  }
}

// Setup Event Listeners
function setupEventListeners() {
  // Theme Toggle
  elBtnThemeToggle.addEventListener("click", () => {
    document.body.classList.toggle("theme-light");
    document.body.classList.toggle("theme-dark");
  });

  // Profile Selector
  elSelectProfile.addEventListener("change", (e) => {
    gActiveProfileKey = e.target.value;
    parseCdrText();
    renderMetrics();
    renderActiveView();
    showToast(`Переключен профиль: ${e.target.options[e.target.selectedIndex].text}`);
  });

  // View Switchers
  elViewModeSmart.addEventListener("click", () => switchView("smart"));
  elViewModeGrouped.addEventListener("click", () => switchView("grouped"));
  elViewModeGrid.addEventListener("click", () => switchView("grid"));
  elViewModeRaw.addEventListener("click", () => switchView("raw"));

  // Actions
  elBtnClearLog.addEventListener("click", () => clearInMemoryData(true));
  elBtnApplyRaw.addEventListener("click", applyRawText);
  elBtnSaveFile.addEventListener("click", exportBlobFile);

  // Paste from clipboard
  elBtnPasteBuffer.addEventListener("click", async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text && text.trim()) {
        setRawText(text);
        showToast("Текст лога вставлен из буфера обмена");
      } else {
        showToast("Буфер обмена пуст", "error");
      }
    } catch (err) {
      // Fallback
      switchView("raw");
      elRawTextArea.focus();
      showToast("Вставьте текст лога через Ctrl+V в поле редактора");
    }
  });

  // File Upload via Local Reader (Zero upload to server)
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

  // Config Modal & Tabs
  elBtnConfigModal.addEventListener("click", openConfigModal);
  elBtnCloseConfigModal.addEventListener("click", closeConfigModal);
  elConfigModal.addEventListener("click", (e) => {
    if (e.target === elConfigModal) closeConfigModal();
  });

  elTabBtnErrors.addEventListener("click", () => switchModalTab("errors"));
  elTabBtnSchema.addEventListener("click", () => switchModalTab("schema"));
  elRefFilterInput.addEventListener("input", filterReferenceErrors);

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

  // Window Drag & Drop (In-Memory FileReader)
  window.addEventListener("dragover", (e) => e.preventDefault());
  window.addEventListener("drop", async (e) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      const text = await file.text();
      setRawText(text);
      showToast(`Файл "${file.name}" загружен в память (${(file.size / 1024).toFixed(1)} КБ)`);
    }
  });

  // Hide popover on scroll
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

// Load Schema & Dictionaries (Embedded Offline, Local API, or Static GitHub Pages)
function readEmbeddedSchema() {
  const el = document.getElementById("cdrEmbeddedSchema");
  if (!el || !el.textContent) return null;
  try {
    return JSON.parse(el.textContent);
  } catch (err) {
    console.error("Ошибка разбора встроенной схемы:", err);
    return null;
  }
}

async function loadConfig() {
  const embedded = readEmbeddedSchema();
  if (embedded) {
    gConfig = embedded;
    gHasBackendApi = false;
    return;
  }

  const fetchOpts = { cache: "no-store", credentials: "omit", mode: "same-origin" };
  const isLocalHost = window.location.hostname === "127.0.0.1" || window.location.hostname === "localhost";

  if (isLocalHost) {
    try {
      const apiRes = await fetch("api/config", fetchOpts);
      if (apiRes.ok) {
        const contentType = apiRes.headers.get("content-type") || "";
        if (contentType.includes("application/json")) {
          gConfig = await apiRes.json();
          gHasBackendApi = true;
          return;
        }
      }
    } catch (_) {
      // Fall back to static JSON schema
    }
  }

  try {
    const staticRes = await fetch("config/default_schema.json", fetchOpts);
    if (!staticRes.ok) throw new Error(`HTTP ${staticRes.status}`);
    gConfig = await staticRes.json();
    gHasBackendApi = false;
  } catch (err) {
    console.error("Ошибка загрузки конфигурации:", err);
    showToast("Не удалось загрузить справочник схемы CDR", "error");
  }
}

// Handle Local File Reading
async function handleFileSelect(e) {
  const file = e.target.files[0];
  if (!file) return;
  const text = await file.text();
  setRawText(text);
  showToast(`Файл "${file.name}" прочитан в память`);
  elFileInput.value = "";
}

// Client-Side Blob Export (Zero server storage)
function exportBlobFile() {
  if (!gRawText) {
    showToast("Нет данных для экспорта", "error");
    return;
  }
  const blob = new Blob([gRawText], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const timestamp = new Date().toISOString().replace(/[-:T]/g, "").substring(0, 14);
  a.href = url;
  a.download = `cdr_export_${timestamp}.log`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast("Лог скачан в браузер");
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
// Universal Parser Engine (MSGW & SMSFW Auto-detection)
// ========================================================
function detectLineFormat(tokens, raw) {
  // If user selected explicit profile
  if (gActiveProfileKey === "msgw") return "msgw";
  if (gActiveProfileKey === "smsfw") return "smsfw";
  if (gActiveProfileKey === "dbcdr") return "dbcdr";

  // Auto-detect based on signature
  // SMSFW signature: token[0] has ISO date "YYYY-MM-DD HH:mm:ss" and token[1] is OUT or IN
  if (tokens.length >= 3) {
    const t0 = tokens[0].trim();
    const t1 = tokens[1].trim();
    const t2 = tokens[2].trim();
    if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}/.test(t0) && (t1 === "OUT" || t1 === "IN" || t2 === "SRI" || t2.includes("FSM"))) {
      return "smsfw";
    }
  }

  // DBCDR signature: token[0] is short status (2,3,14,257..519), token[1] is 14-digit YYYYMMDDHHmmss, token[2] is empty or 14-digit timestamp
  if (tokens.length >= 20) {
    const t0 = tokens[0].trim();
    const t1 = tokens[1].trim();
    const t2 = tokens[2].trim();
    if (/^\d{1,4}$/.test(t0) && /^\d{14}$/.test(t1) && (t2 === "" || /^\d{14}$/.test(t2))) {
      return "dbcdr";
    }
  }

  // MSGW signature: token[0] is numeric node ID (e.g. 561) and token[2] is 17-digit timestamp
  if (tokens.length >= 4) {
    const t2 = tokens[2].trim();
    if (/^\d{16,18}$/.test(t2)) {
      return "msgw";
    }
  }

  return "msgw";
}

// ========================================================
// Status & Error Evaluation Helpers (MSGW & SMSFW)
// ========================================================
function isNeutralOrOkCode(val) {
  const s = String(val ?? "").trim().toLowerCase();
  return s === "" || s === "0" || s === "000" || s === "0x0" || s === "0x00000000" || s === "-1" || s === "ffffffff";
}

function isSmsfwLineSuccess(resultCode, reasonCode, finalCode, rulesStr = "") {
  const r = String(resultCode ?? "").trim().toLowerCase();
  const rOk = isNeutralOrOkCode(r) || r === "allow" || r === "report" || r === "alarm" || r === "ok";
  const cOk = isNeutralOrOkCode(reasonCode);

  const f = String(finalCode ?? "").trim();
  let fOk = isNeutralOrOkCode(f);
  if (!fOk && gConfig && gConfig.smsfw_transaction_statuses && gConfig.smsfw_transaction_statuses[f]) {
    fOk = Boolean(gConfig.smsfw_transaction_statuses[f].ok);
  } else if (!fOk && (f === "7" || f === "18")) {
    // 7 = EN_STATUS_TRANSACTION_REJECT (SmsPlus OK without SIGTRAN), 18 = TRANSMIT
    fOk = true;
  }

  // Check if any rule in {RuleID=>ActionID} performed Reject(3) / RejectAndAlarm(4) / Suppress(5)
  const rulesBlocked = hasBlockingSmsfwAction(rulesStr);
  return rOk && cOk && fOk && !rulesBlocked;
}

function hasBlockingSmsfwAction(rulesStr) {
  const s = String(rulesStr || "").trim();
  if (!s || s === "{}") return false;
  const matches = s.matchAll(/(\d+)\s*=>\s*(\d+)/g);
  for (const m of matches) {
    const act = m[2];
    if (act === "3" || act === "4" || act === "5") return true;
  }
  return false;
}

function decodeSmsfwRulesMap(rulesStr) {
  const s = String(rulesStr || "").trim();
  if (!s || s === "{}") return "Правила не срабатывали ({})";
  const matches = Array.from(s.matchAll(/(\d+)\s*=>\s*(\d+)/g));
  if (matches.length === 0) return s;

  const actNames = { "0": "Allow", "1": "Report", "2": "Alarm", "3": "Reject", "4": "RejectAndAlarm", "5": "Suppress" };
  return matches.map(m => {
    const rId = m[1];
    const aId = m[2];
    const rDesc = (gConfig && gConfig.smsfw_rules && gConfig.smsfw_rules[rId]) ? gConfig.smsfw_rules[rId] : `Rule #${rId}`;
    const aName = actNames[aId] || `Action ${aId}`;
    return `#${rId} [${aName}] → ${rDesc}`;
  }).join("; ");
}

function tryDecodeHexText(val) {
  const s = String(val || "").replace(/^"|"$/g, "").trim();
  if (!s) return null;
  if (/^[0-9a-fA-F]{4,}$/.test(s) && s.length % 2 === 0) {
    try {
      const bytes = [];
      for (let i = 0; i < s.length; i += 2) {
        bytes.push(parseInt(s.substr(i, 2), 16));
      }
      const decoded = new TextDecoder("utf-8", { fatal: false }).decode(new Uint8Array(bytes));
      if (/^[\x20-\x7E\u0400-\u04FF\s]+$/.test(decoded)) {
        return `"${decoded}" (hex)`;
      }
    } catch (_) {}
  }
  return null;
}

function isDbcdrLineSuccess(recordStatus, errFlag, statusCode12, reasonCode13) {
  const rs = String(recordStatus ?? "").trim();
  if (gConfig && gConfig.dbcdr_statuses && gConfig.dbcdr_statuses[rs]) {
    if (!gConfig.dbcdr_statuses[rs].ok) return false;
  } else if (rs === "3" || rs === "14" || rs === "259" || rs === "515" || rs === "519") {
    return false;
  }
  if (String(errFlag ?? "0").trim() === "1") return false;
  if (String(statusCode12 ?? "0").trim() === "3") return false;
  if (!isNeutralOrOkCode(reasonCode13)) return false;
  return true;
}

function getDbcdrStatusDescription(recordStatus, errFlag, statusCode12, reasonCode13) {
  const rs = String(recordStatus ?? "").trim();
  const s12 = String(statusCode12 ?? "0").trim();
  const r13 = String(reasonCode13 ?? "0").trim();
  const stMeta = (gConfig && gConfig.dbcdr_statuses && gConfig.dbcdr_statuses[rs]) ? gConfig.dbcdr_statuses[rs] : null;

  if (isDbcdrLineSuccess(rs, errFlag, s12, r13)) {
    return stMeta ? `${stMeta.code}: ${stMeta.desc}` : `Успешно (${rs})`;
  }

  let reasonDesc = "";
  if (!isNeutralOrOkCode(r13)) {
    if (gConfig && gConfig.gsm_map_errors && gConfig.gsm_map_errors[r13]) {
      reasonDesc = gConfig.gsm_map_errors[r13];
    } else if (gConfig && gConfig.smpp_errors && gConfig.smpp_errors[r13]) {
      const e = gConfig.smpp_errors[r13];
      reasonDesc = `${e.code}: ${e.name}`;
    } else {
      reasonDesc = `Причина #${r13}`;
    }
  }

  const edrPair = `${s12 || "0"}:${r13 || "0"}`;
  if (reasonDesc) {
    return `[${edrPair}] ${reasonDesc}`;
  }
  return stMeta ? `${stMeta.code}: ${stMeta.desc}` : `Ошибка доставки (${rs}, ${edrPair})`;
}

function isMsgwLineSuccess(eventType, statusCode) {
  const s = String(statusCode ?? "").trim().toLowerCase();
  const ev = String(eventType ?? "").trim();
  if (s === "0" || s === "000" || s === "0x0" || s === "0x00000000" || s === "8" || s === "ok" || s === "delivrd" || s === "delivered" || s === "acceptd" || s === "accepted") {
    return true;
  }
  // In DLR (eventType 1) or Protei EDR type 2, code "2" means DELIVERED (message_state = 2)
  if ((ev === "1" || ev === "2") && s === "2") {
    return true;
  }
  return false;
}

function resolveSessionStatus(session) {
  const hadErrors = session.lines.some(l => !l.isSuccess);
  session.hadRetries = false;

  if (session.formatType === "smsfw") {
    const mtLines = session.lines.filter(l => l.operation && l.operation.includes("MT_FSM"));
    if (mtLines.length > 0) {
      // Track latest delivery attempt per segment/part
      const partOutcomes = new Map();
      let anyTransmit = false;
      mtLines.forEach(l => {
        const partKey = `${l.partNum || "1"}/${l.totalParts || "1"}`;
        partOutcomes.set(partKey, l.isSuccess);
        if (String(l.finalCode || "").trim() === "18") anyTransmit = true;
      });
      const allPartsDelivered = Array.from(partOutcomes.values()).every(Boolean);
      if (allPartsDelivered) {
        if (anyTransmit && mtLines[mtLines.length - 1].finalCode === "18") {
          session.status = "accepted";
        } else {
          session.status = "delivered";
          session.hadRetries = hadErrors;
        }
        return;
      }
      session.status = "error";
      return;
    }

    const moLines = session.lines.filter(l => l.operation && l.operation.includes("MO_FSM"));
    if (moLines.length > 0) {
      const lastMo = moLines[moLines.length - 1];
      session.status = lastMo.isSuccess ? "delivered" : "error";
      session.hadRetries = lastMo.isSuccess && hadErrors;
      return;
    }

    // Only SRI lines present
    const lastSri = session.lines[session.lines.length - 1];
    session.status = (lastSri && !lastSri.isSuccess) ? "error" : "accepted";
    return;
  }

  if (session.formatType === "dbcdr") {
    const allOk = session.lines.every(l => l.isSuccess);
    const hasDelivered = session.lines.some(l => l.isSuccess && (l.eventType === "2" || l.isDlr));
    if (allOk) {
      session.status = hasDelivered ? "delivered" : "accepted";
    } else if (hasDelivered) {
      session.status = "delivered";
      session.hadRetries = true;
    } else {
      session.status = "error";
    }
    return;
  }

  // MSGW: evaluate final DELIVER / DLR record or explicit status=8
  const deliverLines = session.lines.filter(l => l.isDeliver || String(l.statusCode).trim() === "8");
  if (deliverLines.length > 0) {
    const lastDeliver = deliverLines[deliverLines.length - 1];
    if (lastDeliver.isSuccess) {
      session.status = "delivered";
      session.hadRetries = hadErrors;
    } else {
      session.status = "error";
    }
    return;
  }

  const lastLine = session.lines[session.lines.length - 1];
  if (lastLine && !lastLine.isSuccess) {
    session.status = "error";
  } else if (session.submitRecord) {
    session.status = "accepted";
  } else {
    session.status = "unknown";
  }
}

function getSessionStatusMeta(session) {
  if (session.status === "delivered") {
    return {
      tagClass: "ok",
      text: session.hadRetries ? "✓ Доставлено (после повтора)" : "✓ Успешно доставлено"
    };
  }
  if (session.status === "accepted") {
    return {
      tagClass: "pending",
      text: "⏳ В обработке / Принято"
    };
  }
  return {
    tagClass: "err",
    text: "⚠ Ошибка доставки"
  };
}

function parseCdrText() {
  gParsedLines = [];
  gGroupedSessions = [];
  if (!gRawText || !gConfig) return;

  const delim = gConfig.delimiter || "|";
  const rawLines = gRawText.split(/\r?\n/);
  
  const sessionMap = new Map();
  const pendingSmsfwSri = new Map();
  const activeSmsfwSessions = new Map();

  rawLines.forEach((lineStr, lineIdx) => {
    let trimmed = lineStr.trim();
    if (!trimmed) return;

    // Remove grep prefix like "filename.log:" if present
    let logSourceFile = "";
    const grepMatch = trimmed.match(/^([\w\.\-]+(?:\.log|\.txt|\.cdr)):\s*(.*)$/i);
    if (grepMatch) {
      logSourceFile = grepMatch[1];
      trimmed = grepMatch[2].trim();
    }

    // Auto-detect line delimiter (supports pipe '|' and PROTEI default semicolon ';')
    let lineDelim = delim;
    if (trimmed.split(delim).length < 4 && trimmed.split(";").length >= 8) {
      lineDelim = ";";
    }

    const tokens = trimmed.split(lineDelim);
    const formatType = detectLineFormat(tokens, trimmed);
    const schemaFields = (gConfig.profiles && gConfig.profiles[formatType]) 
      ? gConfig.profiles[formatType].fields 
      : [];

    let lineObj = null;

    if (formatType === "smsfw") {
      // SMSFW Layout
      const timestamp = tokens[0] || "";
      const direction = tokens[1] || "";
      const operation = tokens[2] || "";
      const callingGt = tokens[3] || "";
      const calledGt = tokens[4] || "";
      const sourceAddr = tokens[5] || "";
      const target = tokens[6] || "";
      const dialogSeq = tokens[7] || "";
      const resultCode = tokens[10] || "0";
      const reasonCode = tokens[11] || "0";
      const networkDomain = tokens[12] || "";
      const networkType = tokens[13] || "";
      const origDialogId = tokens[16] || "";
      const destDialogId = tokens[17] || "";
      const imsi = tokens[18] || (target.length === 15 ? target : "");
      const destMsisdn = tokens[20] || (target.startsWith("375") ? target : "");
      const tpMr = tokens[30] || "";
      const totalParts = tokens[31] || "1";
      const partNum = tokens[32] || "1";
      const netRef = tokens[33] || "";
      const finalCode = tokens[34] || resultCode;
      const rulesStr = tokens[8] || "{}";

      const isOk = isSmsfwLineSuccess(resultCode, reasonCode, finalCode, rulesStr);

      lineObj = {
        lineIndex: lineIdx + 1,
        formatType: "smsfw",
        logSourceFile,
        raw: trimmed,
        tokens,
        timestamp,
        formattedTime: timestamp,
        parsedDate: parseIsoDate(timestamp),
        direction,
        operation,
        eventType: operation,
        sourceAddr: sourceAddr || callingGt,
        destAddr: destMsisdn || target,
        imsi,
        statusCode: !isNeutralOrOkCode(resultCode) ? resultCode : (!isNeutralOrOkCode(reasonCode) ? reasonCode : finalCode),
        statusCodeDesc: getGsmErrorMessage(resultCode, reasonCode, finalCode, rulesStr),
        finalCode,
        rulesStr,
        tpMr,
        totalParts,
        partNum,
        sessionId: destDialogId || origDialogId || imsi || destMsisdn,
        isSubmit: operation === "SRI",
        isDeliver: operation.includes("MT_FSM") || operation.includes("MO_FSM"),
        isSuccess: isOk
      };
    } else if (formatType === "dbcdr") {
      // DBCDR / EDR Layout (23 fields)
      const recordStatus = (tokens[0] || "").trim();
      const submitTime = (tokens[1] || "").trim();
      const finalTime = (tokens[2] || "").trim();
      const msgId = (tokens[3] || "").trim();
      const rawSource = (tokens[6] || "").trim();
      const rawDest = (tokens[9] || "").trim();
      const errFlag = (tokens[10] || "0").trim();
      const statusCode12 = (tokens[11] || "0").trim();
      const reasonCode13 = (tokens[12] || "0").trim();
      const retryCount = (tokens[14] || "0").trim();
      const mscGt = (tokens[16] || "").trim();
      const msgLen = (tokens[18] || "0").trim();
      const partInfo = (tokens[19] || "").trim();
      const isDlr = (tokens[21] || "0").trim() === "1";
      const smsText = tokens[22] || "";

      const partMatch = partInfo.match(/^(\d+)\/(\d+)\s*\(([^)]+)\)/);
      const partNum = partMatch ? partMatch[1] : "1";
      const totalParts = partMatch ? partMatch[2] : "1";
      const tpMr = partMatch ? partMatch[3] : "";

      const canonSource = isDlr ? rawDest : rawSource;
      const canonDest = isDlr ? rawSource : rawDest;
      const isOk = isDbcdrLineSuccess(recordStatus, errFlag, statusCode12, reasonCode13);
      const activeTs = finalTime || submitTime;

      lineObj = {
        lineIndex: lineIdx + 1,
        formatType: "dbcdr",
        logSourceFile,
        raw: trimmed,
        tokens,
        timestamp: submitTime,
        finalTime,
        formattedTime: formatCompactTimestamp(submitTime),
        formattedFinalTime: finalTime ? formatCompactTimestamp(finalTime) : "",
        parsedDate: parseCompactDate(submitTime),
        parsedFinalDate: finalTime ? parseCompactDate(finalTime) : null,
        eventType: recordStatus,
        sourceAddr: canonSource,
        destAddr: canonDest,
        rawSource,
        rawDest,
        mscGt,
        retryCount,
        msgLen,
        smsText,
        isDlr,
        errFlag,
        statusCode: !isNeutralOrOkCode(reasonCode13) ? `${statusCode12}:${reasonCode13}` : recordStatus,
        statusCodeDesc: getDbcdrStatusDescription(recordStatus, errFlag, statusCode12, reasonCode13),
        sessionId: msgId,
        tpMr,
        totalParts,
        partNum,
        isSubmit: recordStatus === "257" || recordStatus === "258" || recordStatus === "513" || recordStatus === "514",
        isDeliver: recordStatus === "2" || isDlr,
        isSuccess: isOk
      };
    } else {
      // MSGW Layout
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
      const partNum = tokens[17] || "0";

      const isOk = isMsgwLineSuccess(eventType, statusCode);

      lineObj = {
        lineIndex: lineIdx + 1,
        formatType: "msgw",
        logSourceFile,
        raw: trimmed,
        tokens,
        smscId,
        recordId,
        timestamp,
        formattedTime: formatCompactTimestamp(timestamp),
        parsedDate: parseCompactDate(timestamp),
        direction,
        eventType,
        accountId,
        sourceAddr,
        destAddr,
        statusCode,
        statusCodeDesc: getSmppStatusDescription(statusCode, eventType),
        extMsgId,
        sessionId,
        partNum,
        isSubmit: eventType === "23",
        isDeliver: eventType === "1" || eventType === "2",
        isSuccess: isOk
      };
    }

    gParsedLines.push(lineObj);

    // Grouping into SMS Session
    let groupKey = "";
    if (formatType === "smsfw") {
      const phoneKey = lineObj.destAddr || lineObj.imsi || "unknown";
      const lineTime = lineObj.parsedDate ? lineObj.parsedDate.getTime() : 0;

      if (lineObj.operation === "SRI") {
        // SRI starts a new SMSFW session
        groupKey = `smsfw_${lineObj.lineIndex}_${phoneKey}`;
        pendingSmsfwSri.set(phoneKey, { sessionKey: groupKey, time: lineTime });
        activeSmsfwSessions.set(phoneKey, { sessionKey: groupKey, time: lineTime, tpMr: "" });
      } else if (lineObj.operation.includes("MT_FSM")) {
        const pendingSri = pendingSmsfwSri.get(phoneKey);
        const activeSess = activeSmsfwSessions.get(phoneKey);

        if (pendingSri && Math.abs(lineTime - pendingSri.time) <= 120000) {
          groupKey = pendingSri.sessionKey;
          activeSmsfwSessions.set(phoneKey, { sessionKey: groupKey, time: lineTime, tpMr: lineObj.tpMr });
          if (lineObj.partNum === lineObj.totalParts) {
            pendingSmsfwSri.delete(phoneKey);
          }
        } else if (activeSess && (activeSess.tpMr === lineObj.tpMr || !activeSess.tpMr) && Math.abs(lineTime - activeSess.time) <= 120000) {
          groupKey = activeSess.sessionKey;
          activeSess.time = lineTime;
        } else {
          groupKey = lineObj.tpMr ? `smsfw_${phoneKey}_ref_${lineObj.tpMr}` : `smsfw_${lineObj.lineIndex}_${phoneKey}`;
          activeSmsfwSessions.set(phoneKey, { sessionKey: groupKey, time: lineTime, tpMr: lineObj.tpMr });
        }
      } else {
        groupKey = `smsfw_${lineObj.lineIndex}_${phoneKey}`;
      }
    } else if (formatType === "dbcdr") {
      if (lineObj.tpMr) {
        groupKey = `dbcdr_${lineObj.sourceAddr}_${lineObj.destAddr}_${lineObj.timestamp}_ref_${lineObj.tpMr}`;
      } else {
        groupKey = `dbcdr_${lineObj.sourceAddr}_${lineObj.destAddr}_${lineObj.timestamp}_${lineObj.finalTime || "open"}`;
      }
    } else {
      // MSGW grouping: sessionId or source+dest+window
      groupKey = lineObj.sessionId && lineObj.sessionId !== "-" 
        ? `msgw_${lineObj.sessionId}` 
        : `msgw_${lineObj.sourceAddr}_${lineObj.destAddr}_${lineObj.timestamp.substring(0, 14)}`;
    }

    if (!sessionMap.has(groupKey)) {
      sessionMap.set(groupKey, {
        sessionKey: groupKey,
        formatType: lineObj.formatType,
        displayId: lineObj.sessionId || lineObj.tpMr || "Сессия SMS",
        sourceAddr: lineObj.sourceAddr,
        destAddr: lineObj.destAddr,
        imsi: lineObj.imsi || "",
        tpMr: lineObj.tpMr || "",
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

    const session = sessionMap.get(groupKey);
    session.lines.push(lineObj);

    if (lineObj.isSubmit) session.submitRecord = lineObj;
    if (lineObj.isDeliver) session.deliverRecord = lineObj;
    if (!lineObj.isSuccess) session.hasError = true;
  });

  // Calculate session timeline and outcome (respecting successful retries)
  sessionMap.forEach(session => {
    session.lines.sort((a, b) => a.lineIndex - b.lineIndex);

    if (session.lines.length > 0) {
      const first = session.lines[0];
      const last = session.lines[session.lines.length - 1];
      session.startTime = first.formattedTime;
      session.endTime = last.formattedFinalTime || last.formattedTime;

      const startDt = first.parsedDate;
      const endDt = last.parsedFinalDate || last.parsedDate;
      if (startDt && endDt) {
        session.durationMs = Math.max(0, endDt.getTime() - startDt.getTime());
      }
    }

    resolveSessionStatus(session);

    gGroupedSessions.push(session);
  });
}

// ========================================================
// Date Parsing & Formatting
// ========================================================
function formatCompactTimestamp(ts) {
  if (!ts || ts.length < 14) return ts;
  const y = ts.substring(0, 4);
  const m = ts.substring(4, 6);
  const d = ts.substring(6, 8);
  const hh = ts.substring(8, 10);
  const mm = ts.substring(10, 12);
  const ss = ts.substring(12, 14);
  const ms = ts.length >= 17 ? ts.substring(14, 17) : "";
  return `${d}.${m}.${y} ${hh}:${mm}:${ss}${ms ? '.' + ms : ''}`;
}

function parseCompactDate(ts) {
  if (!ts || ts.length < 14) return null;
  const y = parseInt(ts.substring(0, 4), 10);
  const m = parseInt(ts.substring(4, 6), 10) - 1;
  const d = parseInt(ts.substring(6, 8), 10);
  const hh = parseInt(ts.substring(8, 10), 10);
  const mm = parseInt(ts.substring(10, 12), 10);
  const ss = parseInt(ts.substring(12, 14), 10);
  const ms = ts.length >= 17 ? parseInt(ts.substring(14, 17), 10) : 0;
  return new Date(y, m, d, hh, mm, ss, ms);
}

function parseIsoDate(isoStr) {
  if (!isoStr) return null;
  const d = new Date(isoStr.replace(" ", "T"));
  return isNaN(d.getTime()) ? null : d;
}

// Phone Number Decoder
function formatPhoneNumber(phone) {
  if (!phone) return "—";
  const clean = String(phone).replace(/\D/g, "");

  if (clean.startsWith("375")) {
    const code = clean.substring(3, 5);
    const p1 = clean.substring(5, 8);
    const p2 = clean.substring(8, 10);
    const p3 = clean.substring(10, 12);
    let op = "Беларусь";
    if (code === "25") op = "Беларусь life:)";
    else if (code === "29" || code === "33") op = "Беларусь МТС/А1";
    else if (code === "44") op = "Беларусь А1";

    return `+375 (${code}) ${p1}-${p2}-${p3} [${op}]`;
  }

  if (clean.startsWith("79") && clean.length === 11) {
    return `+7 (${clean.substring(1, 4)}) ${clean.substring(4, 7)}-${clean.substring(7, 9)}-${clean.substring(9, 11)} [РФ Мобильный]`;
  }

  return `+${clean}`;
}

// IMSI Decoder
function formatImsi(imsi) {
  if (!imsi) return "";
  const s = String(imsi).trim();
  if (s.startsWith("25704")) {
    return `${s} [Беларусь life:) - MCC 257 MNC 04]`;
  }
  if (s.startsWith("25701")) {
    return `${s} [Беларусь А1 - MCC 257 MNC 01]`;
  }
  if (s.startsWith("25702")) {
    return `${s} [Беларусь МТС - MCC 257 MNC 02]`;
  }
  if (s.startsWith("250")) {
    return `${s} [Россия MCC 250]`;
  }
  return s;
}

// ========================================================
// Comprehensive Error & Status Code Decoders
// ========================================================
function getSmppStatusDescription(val, eventType = null) {
  if (!val && val !== 0 && val !== "0") return "—";
  const strVal = String(val).trim();
  const ev = eventType !== null ? String(eventType).trim() : "";

  if (strVal === "0" || strVal === "000" || strVal === "0x0" || strVal === "0x00000000") {
    return "ESME_ROK: Успешно (0)";
  }
  if (strVal === "8") {
    return "DELIVERED / FINAL (8): Доставлено абоненту";
  }
  if ((ev === "1" || ev === "2") && strVal === "2") {
    return "DELIVERED (2): Доставлено абоненту (SMPP message_state / EDR)";
  }
  if (strVal === "-1" || strVal.toLowerCase() === "ffffffff") {
    return "Нет сетевой ошибки";
  }

  // Check in SMPP errors dictionary
  if (gConfig && gConfig.smpp_errors && gConfig.smpp_errors[strVal]) {
    const e = gConfig.smpp_errors[strVal];
    return `${e.code}: ${e.name}`;
  }

  // Fallback to GSM MAP / SMSC internal codes
  if (gConfig && gConfig.gsm_map_errors && gConfig.gsm_map_errors[strVal]) {
    return gConfig.gsm_map_errors[strVal];
  }

  return `Код статуса: ${strVal}`;
}

function getGsmErrorMessage(resCode, causeCode, finalCode = "0", rulesStr = "") {
  const r = String(resCode ?? "0").trim();
  const c = String(causeCode ?? "0").trim();
  const f = String(finalCode ?? "0").trim();

  if (isSmsfwLineSuccess(r, c, f, rulesStr)) {
    if (f === "7") return "EN_STATUS_TRANSACTION_REJECT (7): Успешно для SmsPlus без SIGTRAN";
    if (f === "18") return "EN_STATUS_TRANSACTION_TRANSMIT (18): Транзакция в процессе передачи";
    if (r.toLowerCase() === "alarm" || r === "2") return "Пропущено с тревогой (Alarm)";
    return "Успешно / Разрешено (OK)";
  }

  if (hasBlockingSmsfwAction(rulesStr)) {
    return `Заблокировано правилом: ${decodeSmsfwRulesMap(rulesStr)}`;
  }

  if (!isNeutralOrOkCode(r) && gConfig && gConfig.gsm_map_errors && gConfig.gsm_map_errors[r]) {
    return `${r}: ${gConfig.gsm_map_errors[r]}`;
  }
  if (!isNeutralOrOkCode(c) && gConfig && gConfig.gsm_map_errors && gConfig.gsm_map_errors[c]) {
    return `${c}: ${gConfig.gsm_map_errors[c]}`;
  }
  if (!isNeutralOrOkCode(f) && gConfig && gConfig.smsfw_transaction_statuses && gConfig.smsfw_transaction_statuses[f]) {
    const st = gConfig.smsfw_transaction_statuses[f];
    return `${f} (${st.code}): ${st.desc}`;
  }

  return `Результат: ${r}${!isNeutralOrOkCode(c) ? ' / Причина: ' + c : ''}${!isNeutralOrOkCode(f) && f !== r ? ' / TransactionStatus: ' + f : ''}`;
}

function decodeFieldValue(formatType, fieldIndex, val, lineObj = null) {
  if (!val && val !== 0 && val !== "0") return "—";
  const sVal = String(val).trim();

  if (formatType === "smsfw") {
    if (fieldIndex === 1) {
      return sVal === "OUT" ? "Исходящее (OUT)" : "Входящее (IN)";
    }
    if (fieldIndex === 2) {
      if (sVal === "SRI") return "SRI (Запрос маршрута HLR / IMSI)";
      if (sVal === "MT_FSM") return "MT_FSM (Доставка абоненту в MSC/VLR)";
      if (sVal === "MO_FSM") return "MO_FSM (Отправка от абонента)";
      return sVal;
    }
    if (fieldIndex === 3 || fieldIndex === 4 || fieldIndex === 5 || fieldIndex === 20 || fieldIndex === 23) {
      return formatPhoneNumber(sVal);
    }
    if (fieldIndex === 6 || fieldIndex === 9 || fieldIndex === 18) {
      return sVal.length === 15 ? formatImsi(sVal) : formatPhoneNumber(sVal);
    }
    if (fieldIndex === 8) {
      return decodeSmsfwRulesMap(sVal);
    }
    if (fieldIndex === 10 || fieldIndex === 11) {
      if (isNeutralOrOkCode(sVal)) {
        return sVal.toLowerCase() === "ffffffff" || sVal === "-1"
          ? "Ошибки отсутствуют / Не задано"
          : "Успешно / Без ошибок (0)";
      }
      if (gConfig && gConfig.gsm_map_errors && gConfig.gsm_map_errors[sVal]) {
        return gConfig.gsm_map_errors[sVal];
      }
    }
    if (fieldIndex === 13) {
      if (sVal === "HPLMN") return "HPLMN (Своя домашняя сеть)";
      if (sVal === "VPLMN") return "VPLMN (Роуминговая сеть)";
    }
    if (fieldIndex === 14) {
      const hexDecoded = tryDecodeHexText(sVal);
      if (hexDecoded) return hexDecoded;
    }
    if (fieldIndex === 15) {
      if (sVal === "0") return "0 (Default / не задано)";
      return `Параметр / Длина: ${sVal}`;
    }
    if (fieldIndex === 24 || fieldIndex === 27) {
      if (sVal === "0") return "0: TON Unknown";
      if (sVal === "1") return "1: TON International";
      if (sVal === "2") return "2: TON National";
      if (sVal === "5") return "5: TON Alphanumeric (буквенный отправитель)";
    }
    if (fieldIndex === 25 || fieldIndex === 28) {
      if (sVal === "0") return "0: Unknown / Default";
      if (sVal === "1") return "1: ISDN / E.164 (или GSM 7-bit)";
      if (sVal === "8") return "8: UCS2 / UTF-16 (Unicode)";
      if (sVal === "4") return "4: 8-bit Binary";
    }
    if (fieldIndex === 30) {
      return `TP-MR Ref: ${sVal} (ID склейки составной SMS)`;
    }
    if (fieldIndex === 33) {
      if (sVal.toLowerCase() === "ffffffff") return "ffffffff (Не задан / Без привязки)";
      return `TID_B / Dialog Ref: ${sVal}`;
    }
    if (fieldIndex === 34) {
      if (gConfig && gConfig.smsfw_transaction_statuses && gConfig.smsfw_transaction_statuses[sVal]) {
        const st = gConfig.smsfw_transaction_statuses[sVal];
        return `${st.code}: ${st.desc}`;
      }
      if (isNeutralOrOkCode(sVal)) {
        return sVal.toLowerCase() === "ffffffff" || sVal === "-1"
          ? "Ошибки отсутствуют / Не задано"
          : "EN_STATUS_TRANSACTION_OK: Успешно (0)";
      }
      if (gConfig && gConfig.gsm_map_errors && gConfig.gsm_map_errors[sVal]) {
        return gConfig.gsm_map_errors[sVal];
      }
    }
    // Avoid confusing structural numbers (seq, length, part_num, pid) with error codes
    return sVal;
  } else if (formatType === "dbcdr") {
    if (fieldIndex === 0) {
      if (gConfig && gConfig.dbcdr_statuses && gConfig.dbcdr_statuses[sVal]) {
        const st = gConfig.dbcdr_statuses[sVal];
        return `${st.code}: ${st.desc}`;
      }
      return sVal;
    }
    if (fieldIndex === 1 || fieldIndex === 2) {
      return formatCompactTimestamp(sVal);
    }
    if (fieldIndex === 4 || fieldIndex === 7) {
      if (sVal === "0") return "0: TON Unknown";
      if (sVal === "1") return "1: TON International";
      if (sVal === "2") return "2: TON National";
      if (sVal === "5") return "5: TON Alphanumeric (буквенный отправитель)";
    }
    if (fieldIndex === 5 || fieldIndex === 8) {
      if (sVal === "0") return "0: Unknown / Default";
      if (sVal === "1") return "1: ISDN / E.164";
    }
    if (fieldIndex === 6 || fieldIndex === 9 || fieldIndex === 16) {
      return /^\d{7,}$/.test(sVal) ? formatPhoneNumber(sVal) : sVal;
    }
    if (fieldIndex === 10) {
      return sVal === "1" ? "1: Есть ошибка доставки" : "0: Без ошибки";
    }
    if (fieldIndex === 11) {
      if (sVal === "0") return "0: Успешно / Класс 0";
      if (sVal === "3") return "3: Ошибка доставки (класс 3:XX)";
      if (gConfig && gConfig.dbcdr_statuses && gConfig.dbcdr_statuses[sVal]) {
        return `${gConfig.dbcdr_statuses[sVal].code}: ${gConfig.dbcdr_statuses[sVal].desc}`;
      }
    }
    if (fieldIndex === 12) {
      if (isNeutralOrOkCode(sVal)) return "0: Без причины / Успешно";
      if (gConfig && gConfig.gsm_map_errors && gConfig.gsm_map_errors[sVal]) {
        return `${sVal}: ${gConfig.gsm_map_errors[sVal]}`;
      }
      if (gConfig && gConfig.smpp_errors && gConfig.smpp_errors[sVal]) {
        const e = gConfig.smpp_errors[sVal];
        return `${e.code}: ${e.name}`;
      }
    }
    if (fieldIndex === 19) {
      const m = sVal.match(/^(\d+)\/(\d+)\s*\(([^)]+)\)/);
      if (m) return `Часть ${m[1]} из ${m[2]}, TP-MR Ref: ${m[3]}`;
    }
    if (fieldIndex === 21) {
      return sVal === "1" ? "1: Отчёт о доставке (DLR)" : "0: Обычное сообщение";
    }
    if (fieldIndex === 22) {
      const hexDecoded = tryDecodeHexText(sVal);
      if (hexDecoded) return hexDecoded;
    }
    return sVal;
  } else {
    // MSGW
    if (fieldIndex === 2) return formatCompactTimestamp(sVal);
    if (fieldIndex === 3) {
      if (sVal === "23") return "23: SUBMIT_SM (Запрос на отправку от клиента)";
      if (sVal === "1") return "1: DELIVER_SM / DLR (Отчет о доставке)";
      if (sVal === "2") return "2: DELIVERED / SUBMIT_SM_RESP";
    }
    if (fieldIndex === 4) {
      if (sVal === "1") return "1: MT (Mobile Terminated — Абоненту)";
      if (sVal === "2") return "2: MO (Mobile Originated — От абонента)";
    }
    if (fieldIndex === 6) {
      return getSmppStatusDescription(sVal, lineObj ? lineObj.eventType : null);
    }
    if (fieldIndex === 9) {
      return formatPhoneNumber(sVal);
    }
    if (fieldIndex === 14) {
      if (sVal === "0") return "0: GSM 7-bit (Default Alphabet)";
      if (sVal === "8") return "8: UCS2 / UTF-16 (Unicode)";
      if (sVal === "4") return "4: 8-bit Binary";
    }
  }

  return sVal;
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
// View 1: Smart Highlighted Editor (Enhanced Readability)
// ========================================================
function renderSmartView() {
  elSmartLinesWrapper.innerHTML = "";

  if (gParsedLines.length === 0) {
    elSmartLinesWrapper.innerHTML = `
      <div class="empty-state-box">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
          <polyline points="14 2 14 8 20 8"></polyline>
          <line x1="12" y1="18" x2="12" y2="12"></line>
          <line x1="9" y1="15" x2="15" y2="15"></line>
        </svg>
        <h3>Лог пуст (Безопасный режим RAM-Only)</h3>
        <p>Вставьте строки CDR (MSGW или SMSFW) из буфера обмена или перетащите файл мышью.<br>Данные обрабатываются только в RAM вашего браузера, без отправки по сети и без сохранения на диск.</p>
        <div class="empty-state-actions">
          <button class="btn btn-primary" id="emptyStatePasteBtn">Вставить из буфера (Ctrl+V)</button>
          <label class="btn btn-secondary">
            Выбрать файл
            <input type="file" id="emptyStateFileInput" accept=".log,.txt,.cdr,.csv" autocomplete="off" style="display:none;">
          </label>
        </div>
      </div>
    `;
    const emptyPasteBtn = document.getElementById("emptyStatePasteBtn");
    const emptyFileInput = document.getElementById("emptyStateFileInput");
    if (emptyPasteBtn) emptyPasteBtn.addEventListener("click", () => elBtnPasteBuffer.click());
    if (emptyFileInput) emptyFileInput.addEventListener("change", handleFileSelect);
    return;
  }

  const filteredSessions = gGroupedSessions.filter(session => {
    if (!gSearchQuery) return true;
    return session.lines.some(l => l.raw.toLowerCase().includes(gSearchQuery));
  });

  if (filteredSessions.length === 0) {
    elSmartLinesWrapper.innerHTML = '<div style="color:var(--text-dim); padding:30px; text-align:center;">По вашему запросу ничего не найдено.</div>';
    return;
  }

  const track = document.createElement("div");
  track.className = "smart-lines-track";

  filteredSessions.forEach((session, sIdx) => {
    const sessionBlock = document.createElement("div");
    sessionBlock.className = `sms-session-block status-${session.status}`;

    const statusMeta = getSessionStatusMeta(session);

    const header = document.createElement("div");
    header.className = "sms-session-header";
    header.innerHTML = `
      <div class="session-hdr-left">
        <span class="session-badge">SMS #${sIdx + 1} (${escapeHtml(session.formatType.toUpperCase())})</span>
        <span class="session-status-tag ${statusMeta.tagClass}">${escapeHtml(statusMeta.text)}</span>
        <span class="session-route">${escapeHtml(session.sourceAddr)} <span class="session-arrow">➔</span> ${escapeHtml(formatPhoneNumber(session.destAddr))}</span>
        ${session.imsi ? `<span style="color:var(--text-dim); font-size:11px;">[IMSI: ${escapeHtml(session.imsi)}]</span>` : ''}
        ${session.tpMr ? `<span style="color:var(--c-id); font-size:11px;">[TP-MR: ${escapeHtml(session.tpMr)}]</span>` : ''}
      </div>
      <div class="session-hdr-right">
        <span>🕒 ${escapeHtml(session.startTime || '')}</span>
        ${session.durationMs ? `<span>⏱ ${escapeHtml(session.durationMs)} мс</span>` : ''}
      </div>
    `;
    sessionBlock.appendChild(header);

    session.lines.forEach(lineObj => {
      const row = document.createElement("div");
      row.className = `cdr-row-line ${gSelectedLineIdx === lineObj.lineIndex ? 'selected' : ''}`;
      row.dataset.lineIdx = lineObj.lineIndex;

      const numSpan = document.createElement("span");
      numSpan.className = "line-num";
      numSpan.textContent = lineObj.lineIndex;

      let pduClass = "submit";
      let pduText = lineObj.eventType;
      if (lineObj.formatType === "smsfw") {
        if (lineObj.operation === "SRI") { pduClass = "sri"; pduText = "SRI"; }
        else if (lineObj.operation.includes("MT_FSM")) { pduClass = "mt_fsm"; pduText = `MT Part ${lineObj.partNum}/${lineObj.totalParts}`; }
      } else if (lineObj.formatType === "dbcdr") {
        if (lineObj.isDlr) { pduClass = "deliver"; pduText = "DLR"; }
        else if (lineObj.totalParts && lineObj.totalParts !== "1") { pduClass = lineObj.isSuccess ? "mt_fsm" : "submit"; pduText = `${lineObj.isSuccess ? "OK" : "FAIL"} ${lineObj.partNum}/${lineObj.totalParts}`; }
        else if (lineObj.eventType === "2") { pduClass = "deliver"; pduText = "DELIVERED"; }
        else if (!lineObj.isSuccess) { pduClass = "submit"; pduText = `FAIL (${lineObj.eventType})`; }
        else { pduClass = "sri"; pduText = `CDR ${lineObj.eventType}`; }
      } else {
        pduClass = lineObj.isSubmit ? "submit" : "deliver";
        pduText = lineObj.isSubmit ? "SUBMIT" : "DELIVER";
      }

      const pduBadge = document.createElement("span");
      pduBadge.className = `line-pdu-badge ${pduClass}`;
      pduBadge.textContent = pduText;

      const tokensContainer = document.createElement("div");
      tokensContainer.className = "line-tokens";

      lineObj.tokens.forEach((val, fIdx) => {
        if (fIdx > 0) {
          const delim = document.createElement("span");
          delim.className = "pipe-delim";
          delim.textContent = "|";
          tokensContainer.appendChild(delim);
        }

        const isEmpty = !val || String(val).trim() === "";
        const tokenSpan = document.createElement("span");
        tokenSpan.className = `f-token ${isEmpty ? 'tok-empty' : getTokenCssClass(lineObj.formatType, fIdx, val, lineObj)}`;
        tokenSpan.textContent = isEmpty ? "" : val;
        tokenSpan.dataset.fieldIdx = fIdx;
        tokenSpan.dataset.value = val;
        tokenSpan.dataset.lineIdx = lineObj.lineIndex;

        tokenSpan.addEventListener("mouseenter", (e) => showFieldPopover(e, lineObj.formatType, fIdx, val, lineObj));
        tokenSpan.addEventListener("mouseleave", hideFieldPopover);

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

    track.appendChild(sessionBlock);
  });

  elSmartLinesWrapper.appendChild(track);
}

function getTokenCssClass(formatType, fIdx, val, lineObj = null) {
  const strVal = String(val || "").trim();
  if (formatType === "smsfw") {
    if (fIdx === 0) return "tok-time";
    if (fIdx === 1) return "tok-dir";
    if (fIdx === 2) return "tok-type";
    if (fIdx === 3 || fIdx === 4 || fIdx === 23) return "tok-node";
    if (fIdx === 5 || fIdx === 12) return "tok-source";
    if (fIdx === 20) return "tok-phone";
    if (fIdx === 6 || fIdx === 18) return "tok-id";
    if (fIdx === 8) {
      if (hasBlockingSmsfwAction(strVal)) return "tok-status-err";
      return (strVal && strVal !== "{}") ? "tok-account" : "tok-muted";
    }
    if (fIdx === 10 || fIdx === 11) {
      return isNeutralOrOkCode(strVal) ? "tok-status-ok" : "tok-status-err";
    }
    if (fIdx === 34) {
      if (isNeutralOrOkCode(strVal) || strVal === "7" || strVal === "18") return "tok-status-ok";
      return "tok-status-err";
    }
    if (fIdx === 13 || fIdx === 15) return "tok-account";
    if (fIdx === 16 || fIdx === 17) return "tok-session";
    if (fIdx === 30) return "tok-id";
    return "tok-muted";
  } else if (formatType === "dbcdr") {
    if (fIdx === 0) return (lineObj && lineObj.isSuccess) ? "tok-status-ok" : "tok-status-err";
    if (fIdx === 1 || fIdx === 2) return "tok-time";
    if (fIdx === 3) return "tok-session";
    if (fIdx === 6) return "tok-source";
    if (fIdx === 9) return "tok-phone";
    if (fIdx === 10 || fIdx === 11 || fIdx === 12) {
      if (fIdx === 11 && strVal === "3") return "tok-status-err";
      return isNeutralOrOkCode(strVal) ? "tok-status-ok" : "tok-status-err";
    }
    if (fIdx === 16) return "tok-node";
    if (fIdx === 19) return "tok-id";
    if (fIdx === 21) return strVal === "1" ? "tok-type" : "tok-muted";
    if (fIdx === 22) return "tok-account";
    return "tok-muted";
  } else {
    // MSGW
    if (fIdx === 0) return "tok-node";
    if (fIdx === 1) return "tok-id";
    if (fIdx === 2) return "tok-time";
    if (fIdx === 3) return "tok-type";
    if (fIdx === 4) return "tok-dir";
    if (fIdx === 5) return "tok-account";
    if (fIdx === 6) {
      return isMsgwLineSuccess(lineObj ? lineObj.eventType : null, strVal) ? "tok-status-ok" : "tok-status-err";
    }
    if (fIdx === 7) return "tok-extid";
    if (fIdx === 8) return "tok-source";
    if (fIdx === 9) return "tok-phone";
    if (fIdx === 15) return "tok-session";
    if (fIdx >= 16 && fIdx <= 19) return "tok-extra";
    return "tok-muted";
  }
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
    elGroupedCardsContainer.innerHTML = '<div style="color:var(--text-dim); padding:30px; text-align:center;">Нет сгруппированных сообщений.</div>';
    return;
  }

  filtered.forEach((session, sIdx) => {
    const card = document.createElement("div");
    card.className = "sms-conversation-card";

    const statusMeta = getSessionStatusMeta(session);

    let stepsHtml = "";
    session.lines.forEach((line, idx) => {
      let stepTitle = "";
      let stepDetails = "";
      if (line.formatType === "smsfw") {
        if (line.operation === "SRI") {
          stepTitle = "🔍 Шаг 1: Запрос маршрутизации (SRI_for_SM)";
          stepDetails = `HLR Запрос адреса MSC для номера <b>${escapeHtml(formatPhoneNumber(line.destAddr))}</b>. Получен IMSI: <b>${escapeHtml(line.imsi)}</b>`;
        } else if (line.operation.includes("MT_FSM")) {
          stepTitle = `📬 Шаг ${idx + 1}: Доставка в MSC (MT_FSM) — Часть ${escapeHtml(line.partNum)} из ${escapeHtml(line.totalParts)}`;
          stepDetails = `IMSI: <b>${escapeHtml(line.imsi)}</b> | TP-MR Ref: <b>${escapeHtml(line.tpMr || '—')}</b> | Результат: <b class="${line.isSuccess ? 'text-success' : 'text-danger'}">${escapeHtml(line.statusCodeDesc)}</b>`;
        } else {
          stepTitle = `📨 Шаг ${idx + 1}: Операция ${escapeHtml(line.operation || 'SMSFW')}`;
          stepDetails = `Результат: <b class="${line.isSuccess ? 'text-success' : 'text-danger'}">${escapeHtml(line.statusCodeDesc)}</b>`;
        }
      } else if (line.formatType === "dbcdr") {
        const partLabel = (line.totalParts && line.totalParts !== "1") ? ` — Часть ${escapeHtml(line.partNum)} из ${escapeHtml(line.totalParts)}` : "";
        stepTitle = line.isDlr
          ? `📬 Шаг ${idx + 1}: Отчёт о доставке (DLR)${partLabel}`
          : `📨 Шаг ${idx + 1}: Запись DBCDR (Статус ${escapeHtml(line.eventType)})${partLabel}`;
        stepDetails = `${line.mscGt ? `MSC: <b>${escapeHtml(line.mscGt)}</b> | ` : ''}${line.tpMr ? `TP-MR: <b>${escapeHtml(line.tpMr)}</b> | ` : ''}Итог: <b class="${line.isSuccess ? 'text-success' : 'text-danger'}">${escapeHtml(line.statusCodeDesc)}</b>${line.smsText ? `<br><span style="color:var(--text-dim);">Текст: ${escapeHtml(line.smsText)}</span>` : ''}`;
      } else {
        if (line.isSubmit) {
          stepTitle = "📤 Шаг 1: Запрос на отправку SMS (SUBMIT_SM)";
          stepDetails = `Запись CDR <b>#${escapeHtml(line.recordId)}</b> | Узел: <b>${escapeHtml(line.smscId)}</b> | Статус: <b class="${line.isSuccess ? 'text-success' : 'text-danger'}">${escapeHtml(line.statusCodeDesc)}</b>`;
        } else {
          stepTitle = "📬 Шаг 2: Отчет о доставке (DELIVER_SM / DLR)";
          stepDetails = `Запись CDR <b>#${escapeHtml(line.recordId)}</b> | SMSC Msg ID: <b>${escapeHtml(line.extMsgId)}</b> | Итог: <b class="${line.isSuccess ? 'text-success' : 'text-danger'}">${escapeHtml(line.statusCodeDesc)}</b>`;
        }
      }

      stepsHtml += `
        <div class="timeline-step">
          <div class="step-marker ${line.isSuccess ? 'success' : 'err'}">${idx + 1}</div>
          <div class="step-content">
            <div class="step-header">
              <span class="step-title">${escapeHtml(stepTitle)}</span>
              <span class="step-time">${escapeHtml(line.formattedTime)}</span>
            </div>
            <div class="step-details">${stepDetails}</div>
          </div>
        </div>
      `;
    });

    card.innerHTML = `
      <div class="card-top-bar">
        <div class="card-actors">
          <div class="actor-badge">
            <span class="actor-source">${escapeHtml(session.sourceAddr)}</span>
            <span class="arrow-icon">➔</span>
            <span class="actor-dest">${escapeHtml(formatPhoneNumber(session.destAddr))}</span>
          </div>
        </div>
        <div class="card-meta-tags">
          ${session.imsi ? `<span class="rtt-pill">IMSI: ${escapeHtml(session.imsi)}</span>` : ''}
          ${session.durationMs ? `<span class="rtt-pill">Задержка: ${escapeHtml(session.durationMs)} мс</span>` : ''}
          <span class="session-status-tag ${statusMeta.tagClass}">${escapeHtml(statusMeta.text)}</span>
        </div>
      </div>

      <div class="card-timeline">
        ${stepsHtml}
      </div>

      <div class="card-footer-raw">
        <span style="color:var(--text-dim); font-family:var(--font-mono); font-size:11.5px;">
          Session / Ref ID: <b>${escapeHtml(session.displayId)}</b>
        </span>
        <button class="btn btn-secondary btn-sm btn-inspect-session">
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
  if (!gConfig) return;

  const sampleLine = gParsedLines[0];
  const fmt = sampleLine ? sampleLine.formatType : (gActiveProfileKey !== "auto" ? gActiveProfileKey : "msgw");
  const fields = (gConfig.profiles && gConfig.profiles[fmt]) ? gConfig.profiles[fmt].fields : [];

  // Build Head
  elCdrTableHead.innerHTML = "";
  const hRow = document.createElement("tr");

  const thNum = document.createElement("th");
  thNum.textContent = "#";
  thNum.style.width = "40px";
  hRow.appendChild(thNum);

  fields.forEach(f => {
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

    fields.forEach(f => {
      const td = document.createElement("td");
      const rawVal = lineObj.tokens[f.index] || "";
      const decoded = decodeFieldValue(lineObj.formatType, f.index, rawVal, lineObj);

      td.textContent = (decoded !== rawVal && !decoded.includes(rawVal)) 
        ? `${rawVal} (${decoded})` 
        : decoded;

      td.addEventListener("mouseenter", (e) => showFieldPopover(e, lineObj.formatType, f.index, rawVal, lineObj));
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

  document.querySelectorAll(".cdr-row-line").forEach(r => {
    r.classList.toggle("selected", parseInt(r.dataset.lineIdx) === lineIdx);
  });

  const session = gGroupedSessions.find(s => s.lines.some(l => l.lineIndex === lineIdx));
  const schema = (gConfig.profiles && gConfig.profiles[lineObj.formatType]) ? gConfig.profiles[lineObj.formatType] : null;

  // Render SMS Summary Card in Inspector
  if (session) {
    const statusMeta = getSessionStatusMeta(session);
    elInspectSmsSummary.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <span style="font-weight:700; font-size:13.5px; color:var(--text-main);">Цепочка SMS (${escapeHtml(session.formatType.toUpperCase())})</span>
        <span class="session-status-tag ${statusMeta.tagClass}">${escapeHtml(statusMeta.text)}</span>
      </div>
      <div style="font-size:12.5px; margin-bottom:4px;">
        Отправитель: <b style="color:var(--c-source)">${escapeHtml(session.sourceAddr)}</b>
      </div>
      <div style="font-size:12.5px; margin-bottom:4px;">
        Получатель: <b style="color:var(--c-phone)">${escapeHtml(formatPhoneNumber(session.destAddr))}</b>
      </div>
      ${session.imsi ? `<div style="font-size:12px; margin-bottom:4px; color:var(--text-muted)">IMSI: <b>${escapeHtml(session.imsi)}</b></div>` : ''}
      <div style="font-size:11.5px; color:var(--text-dim); background:var(--bg-primary); padding:6px 8px; border-radius:4px; font-family:var(--font-mono); margin-top:6px;">
        Ref / Session: ${escapeHtml(session.displayId)}
      </div>
    `;
  }

  // Render Focused Field Card
  if (fieldIdx !== null && schema && schema.fields) {
    const field = schema.fields.find(f => f.index === fieldIdx);
    const rawVal = lineObj.tokens[fieldIdx] || "";
    const decoded = decodeFieldValue(lineObj.formatType, fieldIdx, rawVal, lineObj);

    elInspectFieldFocus.style.display = "block";
    elInspectFieldFocus.innerHTML = `
      <div style="font-size:11px; font-weight:700; color:var(--accent); text-transform:uppercase; margin-bottom:4px;">
        Поле #${fieldIdx}: ${field ? escapeHtml(field.label) : ''}
      </div>
      <div style="font-size:13.5px; font-weight:700; color:var(--text-main); margin-bottom:5px;">
        ${escapeHtml(decoded)}
      </div>
      <div style="font-size:11.5px; color:var(--text-dim); margin-bottom:6px;">
        Сырое значение: <code style="color:var(--accent)">${escapeHtml(rawVal || '(пусто)')}</code>
      </div>
      <div style="font-size:12px; color:var(--text-muted); line-height:1.45;">
        ${field ? escapeHtml(field.desc) : ''}
      </div>
    `;
  } else {
    elInspectFieldFocus.style.display = "none";
  }

  // Render Full Fields List
  elInspectFieldsList.innerHTML = "";
  if (schema && schema.fields) {
    elInspectFieldsCount.textContent = schema.fields.length;
    schema.fields.forEach(f => {
      const rawVal = lineObj.tokens[f.index] || "";
      const decoded = decodeFieldValue(lineObj.formatType, f.index, rawVal, lineObj);

      const item = document.createElement("div");
      item.className = `field-item-row ${f.index === fieldIdx ? 'focused' : ''}`;

      item.innerHTML = `
        <span class="field-idx">#${f.index}</span>
        <div class="field-name-col">
          <span class="field-name-label">${escapeHtml(f.label || f.name)}</span>
          <span class="field-val-raw">${escapeHtml(rawVal !== "" ? rawVal : '—')}</span>
          ${(decoded !== rawVal && !decoded.includes(rawVal)) ? `<span class="field-decoded-text">↳ ${escapeHtml(decoded)}</span>` : ''}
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
function showFieldPopover(e, formatType, fieldIdx, rawVal, lineObj) {
  if (!gConfig) return;
  const schema = (gConfig.profiles && gConfig.profiles[formatType]) ? gConfig.profiles[formatType] : null;
  const field = schema ? schema.fields.find(f => f.index === fieldIdx) : null;

  const decoded = decodeFieldValue(formatType, fieldIdx, rawVal, lineObj);

  elPopoverBadge.textContent = `Поле #${fieldIdx} • ${field ? field.name : ''}`;
  elPopoverTitle.textContent = field ? (field.label || field.name) : `Поле #${fieldIdx}`;
  elPopoverValue.textContent = rawVal !== "" ? rawVal : "(пусто)";

  if (decoded && decoded !== rawVal) {
    elPopoverDecodedRow.style.display = "flex";
    elPopoverDecoded.textContent = decoded;
  } else {
    elPopoverDecodedRow.style.display = "none";
  }

  elPopoverDesc.textContent = field ? (field.desc || "Описание отсутствует") : "";

  // Screen Positioning
  const x = e.clientX + 14;
  const y = e.clientY + 14;

  const maxX = window.innerWidth - 420;
  const maxY = window.innerHeight - 200;

  elFieldPopover.style.left = `${Math.min(x, maxX)}px`;
  elFieldPopover.style.top = `${Math.min(y, maxY)}px`;
  elFieldPopover.classList.add("visible");
}

function hideFieldPopover() {
  elFieldPopover.classList.remove("visible");
}

// ========================================================
// Reference Dictionaries & Config Modal
// ========================================================
function renderReferenceTables() {
  if (!gConfig) return;

  // PROTEI SMSFW Actions & SMPP message_state
  if (elSmsfwActionsTable) {
    const actTbody = elSmsfwActionsTable.querySelector("tbody");
    actTbody.innerHTML = "";
    if (gConfig.smsfw_actions) {
      Object.entries(gConfig.smsfw_actions).forEach(([k, desc]) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `<td><b>Action: ${escapeHtml(k)}</b></td><td>${escapeHtml(desc)}</td>`;
        actTbody.appendChild(tr);
      });
    }
    if (gConfig.smpp_message_states) {
      Object.entries(gConfig.smpp_message_states).forEach(([k, desc]) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `<td><b>State: ${escapeHtml(k)}</b></td><td>${escapeHtml(desc)}</td>`;
        actTbody.appendChild(tr);
      });
    }
  }

  // PROTEI SMSFW TransactionStatus (Table 56)
  if (elSmsfwTxStatusTable) {
    const txTbody = elSmsfwTxStatusTable.querySelector("tbody");
    txTbody.innerHTML = "";
    if (gConfig.smsfw_transaction_statuses) {
      Object.entries(gConfig.smsfw_transaction_statuses).forEach(([k, st]) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `<td><b>${escapeHtml(k)}</b></td><td><code style="color:${st.ok ? 'var(--success)' : 'var(--accent)'}">${escapeHtml(st.code)}</code></td><td>${escapeHtml(st.desc)}</td>`;
        txTbody.appendChild(tr);
      });
    }
  }

  // GSM MAP Errors
  const gsmTbody = elGsmErrorsTable.querySelector("tbody");
  gsmTbody.innerHTML = "";
  if (gConfig.gsm_map_errors) {
    Object.entries(gConfig.gsm_map_errors).forEach(([k, desc]) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td><b>${escapeHtml(k)}</b></td><td>${escapeHtml(desc)}</td>`;
      gsmTbody.appendChild(tr);
    });
  }

  // SMPP Errors
  const smppTbody = elSmppErrorsTable.querySelector("tbody");
  smppTbody.innerHTML = "";
  if (gConfig.smpp_errors) {
    Object.entries(gConfig.smpp_errors).forEach(([decCode, e]) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td><b>${escapeHtml(decCode)}</b></td><td><code style="color:var(--accent)">${escapeHtml(e.code)}</code></td><td><b>${escapeHtml(e.name)}</b>: ${escapeHtml(e.desc)}</td>`;
      smppTbody.appendChild(tr);
    });
  }

  // PROTEI SMSFW Rules (Table 58, ID 1..118)
  if (elSmsfwRulesTable) {
    const rulesTbody = elSmsfwRulesTable.querySelector("tbody");
    rulesTbody.innerHTML = "";
    if (gConfig.smsfw_rules) {
      Object.entries(gConfig.smsfw_rules).forEach(([id, desc]) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `<td><b>#${escapeHtml(id)}</b></td><td>${escapeHtml(desc)}</td>`;
        rulesTbody.appendChild(tr);
      });
    }
  }

  // DBCDR / EDR Statuses
  if (elDbcdrStatusesTable) {
    const dbTbody = elDbcdrStatusesTable.querySelector("tbody");
    dbTbody.innerHTML = "";
    if (gConfig.dbcdr_statuses) {
      Object.entries(gConfig.dbcdr_statuses).forEach(([k, st]) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `<td><b>${escapeHtml(k)}</b></td><td><code style="color:${st.ok ? 'var(--success)' : 'var(--accent)'}">${escapeHtml(st.code)}</code></td><td>${escapeHtml(st.desc)}</td>`;
        dbTbody.appendChild(tr);
      });
    }
  }
}

function filterReferenceErrors() {
  const query = elRefFilterInput.value.trim().toLowerCase();
  const rows = elTabPaneErrors.querySelectorAll("tbody tr");
  rows.forEach(tr => {
    const text = tr.textContent.toLowerCase();
    tr.style.display = text.includes(query) ? "" : "none";
  });
}

function switchModalTab(tab) {
  if (tab === "errors") {
    elTabBtnErrors.classList.add("active");
    elTabBtnSchema.classList.remove("active");
    elTabPaneErrors.classList.add("active");
    elTabPaneSchema.classList.remove("active");
  } else {
    elTabBtnSchema.classList.add("active");
    elTabBtnErrors.classList.remove("active");
    elTabPaneSchema.classList.add("active");
    elTabPaneErrors.classList.remove("active");
  }
}

function openConfigModal() {
  if (!gConfig) return;
  elCfgDelimiter.value = gConfig.delimiter || "|";

  // Fill active schema table
  const fmt = (gActiveProfileKey !== "auto") ? gActiveProfileKey : "msgw";
  const schema = (gConfig.profiles && gConfig.profiles[fmt]) ? gConfig.profiles[fmt] : null;

  elConfigTableBody.innerHTML = "";
  if (schema && schema.fields) {
    schema.fields.forEach(f => {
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
  }

  elConfigModal.classList.add("open");
}

function closeConfigModal() {
  elConfigModal.classList.remove("open");
}

async function saveConfig() {
  const newDelimiter = elCfgDelimiter.value || "|";
  const rows = elConfigTableBody.querySelectorAll("tr");
  const fmt = (gActiveProfileKey !== "auto") ? gActiveProfileKey : "msgw";

  if (gConfig.profiles && gConfig.profiles[fmt]) {
    const newFields = [];
    rows.forEach(tr => {
      const idx = parseInt(tr.dataset.index, 10);
      const oldField = gConfig.profiles[fmt].fields.find(f => f.index === idx) || {};
      newFields.push({
        ...oldField,
        index: idx,
        name: tr.querySelector(".cfg-f-name").value.trim(),
        label: tr.querySelector(".cfg-f-label").value.trim(),
        desc: tr.querySelector(".cfg-f-desc").value.trim()
      });
    });
    gConfig.profiles[fmt].fields = newFields;
  }
  gConfig.delimiter = newDelimiter;

  if (!gHasBackendApi) {
    closeConfigModal();
    parseCdrText();
    renderActiveView();
    showToast("Схема обновлена в RAM на время текущей сессии (статический режим)");
    return;
  }

  try {
    const res = await fetch("api/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ schema_data: gConfig })
    });
    if (res.ok) {
      closeConfigModal();
      parseCdrText();
      renderActiveView();
      showToast("Конфигурация обновлена");
    }
  } catch (err) {
    showToast("Ошибка сохранения схемы", "error");
  }
}

async function resetConfig() {
  if (confirm("Сбросить конфигурацию к заводским настройкам?")) {
    try {
      const embedded = readEmbeddedSchema();
      if (embedded && !gHasBackendApi) {
        gConfig = embedded;
      } else if (gHasBackendApi) {
        const res = await fetch("api/config/reset", { method: "POST" });
        gConfig = await res.json();
      } else {
        const res = await fetch("config/default_schema.json", { cache: "no-store", credentials: "omit", mode: "same-origin" });
        gConfig = await res.json();
      }
      closeConfigModal();
      parseCdrText();
      renderActiveView();
      showToast("Конфигурация сброшена");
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
