"use strict";

// Project URLをここに入力してください
const SUPABASE_URL = "https://ucpvijvpaaonduxamujt.supabase.co";
// Publishable keyをここに入力してください（Secret keyは使用しないでください）
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_m_wu8w2DEmara3Xp_ZN5Bg_HTbmnxiC";
const REPORTS_TABLE = "projection_reports";
const STORAGE_KEY = "manufacturing-daily-reports";
const form = document.querySelector("#report-form");
const dateInput = document.querySelector("#report-date");
const timeInput = document.querySelector("#report-time");
const sugarTypeInput = document.querySelector("#sugar-type");
const auxiliaryWashField = document.querySelector("#auxiliary-wash-field");
const auxiliaryWashInput = document.querySelector("#auxiliary-wash");
const recordsList = document.querySelector("#records-list");
const emptyState = document.querySelector("#empty-state");
const recordCount = document.querySelector("#record-count");
const formMessage = document.querySelector("#form-message");
const storageError = document.querySelector("#storage-error");
const deleteAllButton = document.querySelector("#delete-all-button");
const deleteMessage = document.querySelector("#delete-message");
const submitButton = form.querySelector("button[type='submit']");
const REPORT_COLUMNS = "report_date,report_time,product,strike_no,braking_time,aux_wash,moisture,created_at";

function getLocalDateTime() {
  const now = new Date();
  const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 16);
}

function setDefaultDateTime() {
  const localDateTime = getLocalDateTime();
  dateInput.value = localDateTime.slice(0, 10);
  timeInput.value = localDateTime.slice(11, 16);
}

function updateAuxiliaryWashVisibility() {
  const needsAuxiliaryWash = sugarTypeInput.value === "B製品";
  auxiliaryWashField.hidden = !needsAuxiliaryWash;
  auxiliaryWashInput.disabled = !needsAuxiliaryWash;
  auxiliaryWashInput.required = needsAuxiliaryWash;
  if (!needsAuxiliaryWash) {
    auxiliaryWashInput.value = "";
  }
}

function loadReports() {
  const storedReports = localStorage.getItem(STORAGE_KEY);
  if (storedReports === null) {
    return [];
  }

  const parsedReports = JSON.parse(storedReports);
  if (!Array.isArray(parsedReports)) {
    throw new Error("保存データの形式が正しくありません。");
  }
  return parsedReports;
}

function getApiUrl(query = "") {
  const projectUrl = SUPABASE_URL.replace(/\/+$/, "");
  return `${projectUrl}/rest/v1/${REPORTS_TABLE}${query}`;
}

function getApiHeaders() {
  return {
    apikey: SUPABASE_PUBLISHABLE_KEY,
    Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
    "Content-Type": "application/json"
  };
}

async function getApiError(response) {
  const responseText = await response.text();
  if (!responseText) {
    return new Error(`Supabase APIエラー (${response.status})`);
  }

  try {
    const body = JSON.parse(responseText);
    const message = body.message || body.error || response.statusText;
    const detail = body.details ? ` ${body.details}` : "";
    const hint = body.hint ? ` ${body.hint}` : "";
    return new Error(`${message}${detail}${hint} (HTTP ${response.status})`);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return new Error(`${responseText} (HTTP ${response.status})`);
    }
    return error;
  }
}

async function insertReport(report) {
  const setupError = getSupabaseSetupError();
  if (setupError) {
    throw new Error(setupError);
  }

  const response = await fetch(getApiUrl(), {
    method: "POST",
    headers: { ...getApiHeaders(), Prefer: "return=minimal" },
    body: JSON.stringify(report)
  });
  if (!response.ok) {
    throw await getApiError(response);
  }
}

async function fetchRecentReports() {
  const setupError = getSupabaseSetupError();
  if (setupError) {
    throw new Error(setupError);
  }

  const query = `?select=${REPORT_COLUMNS}&order=created_at.desc&limit=10`;
  const response = await fetch(getApiUrl(query), {
    method: "GET",
    headers: getApiHeaders()
  });
  if (!response.ok) {
    throw await getApiError(response);
  }
  const reports = await response.json();
  if (!Array.isArray(reports)) {
    throw new Error("Supabaseから想定外の形式のデータが返されました。");
  }
  return reports;
}

function toLocalBackup(report) {
  return {
    date: report.report_date,
    time: report.report_time,
    sugarType: report.product,
    strikeNumber: String(report.strike_no),
    coolingTime: String(report.braking_time),
    auxiliaryWash: report.aux_wash === null ? "" : String(report.aux_wash),
    moisture: String(report.moisture)
  };
}

function saveLocalBackup(report) {
  const backups = loadReports();
  const backup = toLocalBackup(report);
  const isAlreadySaved = backups.some((saved) =>
    saved.date === backup.date &&
    saved.time === backup.time &&
    saved.sugarType === backup.sugarType &&
    saved.strikeNumber === backup.strikeNumber &&
    saved.coolingTime === backup.coolingTime &&
    (saved.auxiliaryWash || "") === backup.auxiliaryWash &&
    saved.moisture === backup.moisture
  );
  if (!isAlreadySaved) {
    backups.unshift(backup);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(backups));
  }
}

function getSupabaseSetupError() {
  if (!SUPABASE_URL || SUPABASE_URL.includes("ここに入力")) {
    return "script.jsのSUPABASE_URLにProject URLを設定してください。";
  }
  if (!SUPABASE_PUBLISHABLE_KEY || SUPABASE_PUBLISHABLE_KEY.includes("ここに入力")) {
    return "script.jsのSUPABASE_PUBLISHABLE_KEYにPublishable keyを設定してください。";
  }
}

function resetFormForNextReport() {
  form.reset();
  setDefaultDateTime();
  sugarTypeInput.value = "A製品";
  updateAuxiliaryWashVisibility();
}

function createDetail(label, value) {
  const item = document.createElement("div");
  const term = document.createElement("dt");
  const description = document.createElement("dd");
  term.textContent = label;
  description.textContent = value;
  item.append(term, description);
  return item;
}

function renderReports(reports) {
  recordsList.replaceChildren();
  recordCount.textContent = `${reports.length}件`;
  emptyState.hidden = reports.length > 0;
  emptyState.textContent = "まだデータがありません。";

  for (const report of reports) {
    const item = document.createElement("li");
    const top = document.createElement("div");
    const date = document.createElement("span");
    const badge = document.createElement("span");
    const details = document.createElement("dl");

    item.className = "record";
    top.className = "record-top";
    date.className = "record-date";
    date.textContent = `${report.report_date} ${report.report_time}`;
    badge.className = "product-badge";
    badge.textContent = report.product;
    details.className = "record-details";

    top.append(date, badge);
    details.append(
      createDetail("ストライクNo.", report.strike_no),
      createDetail("制動時間", `${report.braking_time} 秒`),
      createDetail("水分", report.moisture)
    );
    if (report.product === "B製品") {
      details.append(createDetail("補助洗浄", `${report.aux_wash} 秒`));
    }

    item.append(top, details);
    recordsList.append(item);
  }
}

function showStorageFailure(error) {
  storageError.hidden = false;
  storageError.textContent = `Supabaseからデータを読み込めませんでした。Project URL、Publishable key、通信状態、projection_reportsのSELECT権限を確認してください。 (${error.message})`;
}

function showFormMessage(message, isError = false) {
  formMessage.textContent = message;
  formMessage.classList.toggle("is-error", isError);
}

function showDeleteMessage(message, isError = false) {
  deleteMessage.textContent = message;
  deleteMessage.classList.toggle("is-error", isError);
}

async function refreshRecentReports() {
  const reports = await fetchRecentReports();
  renderReports(reports);
  storageError.hidden = true;
}

sugarTypeInput.addEventListener("change", updateAuxiliaryWashVisibility);
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  showFormMessage("");

  if (!form.reportValidity()) {
    return;
  }

  submitButton.disabled = true;
  const report = {
    report_date: dateInput.value,
    report_time: timeInput.value,
    product: sugarTypeInput.value,
    strike_no: form.elements.strikeNumber.value.trim(),
    braking_time: Number(form.elements.coolingTime.value),
    aux_wash: sugarTypeInput.value === "B製品" ? Number(auxiliaryWashInput.value) : null,
    moisture: Number(form.elements.moisture.value)
  };

  try {
    await insertReport(report);
  } catch (error) {
    console.error("Supabaseへの日報登録に失敗しました。", error);
    try {
      saveLocalBackup(report);
      showFormMessage(`Supabaseへの登録に失敗しました。入力内容はこの端末にバックアップしました。Supabaseの設定・通信状態・テーブルのINSERT権限を確認してください。 (${error.message})`, true);
    } catch (backupError) {
      console.error("端末へのバックアップ保存にも失敗しました。", backupError);
      showFormMessage(`Supabaseへの登録に失敗しました。入力内容はフォームに残していますが、端末へのバックアップも失敗しました。入力内容を控えてください。 (${error.message}; バックアップ: ${backupError.message})`, true);
    } finally {
      submitButton.disabled = false;
    }
    return;
  }

  resetFormForNextReport();
  showFormMessage("登録しました");
  try {
    await refreshRecentReports();
  } catch (error) {
    console.error("Supabaseから直近データを再取得できませんでした。", error);
    showStorageFailure(error);
    showFormMessage(`登録しました。ただし、一覧の再読み込みに失敗しました。通信状態とprojection_reportsのSELECT権限を確認してください。 (${error.message})`, true);
  }
  submitButton.disabled = false;
});

deleteAllButton.addEventListener("click", () => {
  showDeleteMessage("");
  if (!window.confirm("この端末のlocalStorageに保存された日報データを削除します。Supabaseの共有データは削除されません。よろしいですか？")) {
    return;
  }

  try {
    localStorage.removeItem(STORAGE_KEY);
    deleteAllButton.disabled = true;
    showDeleteMessage("この端末のバックアップを削除しました。Supabaseの共有データには影響ありません。");
  } catch (error) {
    showDeleteMessage(`端末内データを削除できませんでした。 (${error.message})`, true);
  }
});

setDefaultDateTime();
updateAuxiliaryWashVisibility();

try {
  deleteAllButton.disabled = loadReports().length === 0;
} catch (error) {
  deleteAllButton.disabled = false;
  console.error("端末のバックアップを読み込めませんでした。", error);
}

emptyState.textContent = "Supabaseからデータを読み込んでいます…";
refreshRecentReports().catch((error) => {
  console.error("Supabaseから直近データを読み込めませんでした。", error);
  showStorageFailure(error);
  emptyState.textContent = "共有データを読み込めませんでした。";
  emptyState.hidden = false;
});
