"use strict";

// Project URLをここに入力してください
const SUPABASE_URL = "https://ucpvijvpaaonduxamujt.supabase.co";
// Publishable keyをここに入力してください（Secret keyは使用しないでください）
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_m_wu8w2DEmara3Xp_ZN5Bg_HTbmnxiC";
const REPORTS_TABLE = "projection_reports";
const STORAGE_KEY = "manufacturing-daily-reports";
const authView = document.querySelector("#auth-view");
const authForm = document.querySelector("#auth-form");
const authControls = document.querySelector("#auth-controls");
const authEmailInput = document.querySelector("#auth-email");
const authPasswordInput = document.querySelector("#auth-password");
const authMessage = document.querySelector("#auth-message");
const signupButton = document.querySelector("#signup-button");
const logoutButton = document.querySelector("#logout-button");
const reportApp = document.querySelector("#report-app");
const csvExportForm = document.querySelector("#csv-export-form");
const csvStartDateInput = document.querySelector("#csv-start-date");
const csvEndDateInput = document.querySelector("#csv-end-date");
const csvDownloadButton = document.querySelector("#csv-download-button");
const csvMessage = document.querySelector("#csv-message");
const userEmail = document.querySelector("#user-email");
const accountMessage = document.querySelector("#account-message");
const form = document.querySelector("#report-form");
const dateInput = document.querySelector("#report-date");
const timeInput = document.querySelector("#report-time");
const sugarTypeInput = document.querySelector("#sugar-type");
const auxiliaryWashField = document.querySelector("#auxiliary-wash-field");
const auxiliaryWashInput = document.querySelector("#auxiliary-wash");
const waterActivityField = document.querySelector("#water-activity-field");
const waterActivityInput = document.querySelector("#water-activity");
const sedimentField = document.querySelector("#sediment-field");
const sedimentInput = document.querySelector("#sediment");
const recordsList = document.querySelector("#records-list");
const emptyState = document.querySelector("#empty-state");
const recordCount = document.querySelector("#record-count");
const formMessage = document.querySelector("#form-message");
const storageError = document.querySelector("#storage-error");
const analysisUpdateMessage = document.querySelector("#analysis-update-message");
const deleteAllButton = document.querySelector("#delete-all-button");
const deleteMessage = document.querySelector("#delete-message");
const submitButton = form.querySelector("button[type='submit']");
const REPORT_COLUMNS = "id,report_date,report_time,product,strike_no,braking_time,aux_wash,moisture,water_activity,sediment,created_at";
const CSV_COLUMNS = [
  { header: "日付", field: "report_date" },
  { header: "時刻", field: "report_time" },
  { header: "糖種", field: "product" },
  { header: "ストライクNo.", field: "strike_no" },
  { header: "制動時間", field: "braking_time" },
  { header: "補助洗浄", field: "aux_wash" },
  { header: "水分", field: "moisture" },
  { header: "水分活性", field: "water_activity" },
  { header: "セジメント", field: "sediment" }
];
const CSV_PAGE_SIZE = 1000;
const supabaseClient = !getSupabaseSetupError() &&
  window.supabase && typeof window.supabase.createClient === "function"
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)
  : null;
let currentSession = null;
let authInitialized = false;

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
  const needsDirectSugarMeasurements = sugarTypeInput.value === "直消糖";
  auxiliaryWashField.hidden = !needsAuxiliaryWash;
  auxiliaryWashInput.disabled = !needsAuxiliaryWash;
  auxiliaryWashInput.required = needsAuxiliaryWash;
  if (!needsAuxiliaryWash) {
    auxiliaryWashInput.value = "";
  }

  waterActivityField.hidden = !needsDirectSugarMeasurements;
  waterActivityInput.disabled = !needsDirectSugarMeasurements;
  waterActivityInput.required = false;
  sedimentField.hidden = !needsDirectSugarMeasurements;
  sedimentInput.disabled = !needsDirectSugarMeasurements;
  sedimentInput.required = false;
  if (!needsDirectSugarMeasurements) {
    waterActivityInput.value = "";
    sedimentInput.value = "";
  }
}

function getFiniteNumber(input) {
  const value = input.value.trim();
  if (!value) {
    return null;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : null;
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

function getApiHeaders(session) {
  if (!session || !session.access_token) {
    throw new Error("ログインしてください。");
  }

  return {
    apikey: SUPABASE_PUBLISHABLE_KEY,
    Authorization: `Bearer ${session.access_token}`,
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
  const session = currentSession;
  if (!session) {
    throw new Error("ログインしてください。");
  }

  const setupError = getSupabaseSetupError();
  if (setupError) {
    throw new Error(setupError);
  }

  const response = await fetch(getApiUrl(), {
    method: "POST",
    headers: { ...getApiHeaders(session), Prefer: "return=minimal" },
    body: JSON.stringify(report)
  });
  if (!response.ok) {
    throw await getApiError(response);
  }
}

async function updateReportAnalysis(reportId, analysisValues) {
  const session = currentSession;
  if (!session) {
    throw new Error("ログインしてください。");
  }
  if (reportId === null || reportId === undefined || reportId === "") {
    throw new Error("更新対象の日報を特定できません。");
  }

  const setupError = getSupabaseSetupError();
  if (setupError) {
    throw new Error(setupError);
  }

  const query = `?id=eq.${encodeURIComponent(String(reportId))}&select=id`;
  const response = await fetch(getApiUrl(query), {
    method: "PATCH",
    headers: { ...getApiHeaders(session), Prefer: "return=representation" },
    body: JSON.stringify(analysisValues)
  });
  if (!response.ok) {
    throw await getApiError(response);
  }

  const updatedReports = await response.json();
  if (
    !Array.isArray(updatedReports) ||
    updatedReports.length !== 1 ||
    String(updatedReports[0].id) !== String(reportId)
  ) {
    throw new Error("対象の日報を1件更新できませんでした。");
  }
}

async function fetchRecentReports(session = currentSession) {
  if (!session) {
    throw new Error("ログインしてください。");
  }

  const setupError = getSupabaseSetupError();
  if (setupError) {
    throw new Error(setupError);
  }

  const query = `?select=${REPORT_COLUMNS}&order=created_at.desc&limit=10`;
  const response = await fetch(getApiUrl(query), {
    method: "GET",
    headers: getApiHeaders(session)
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

async function fetchReportsForCsv(startDate, endDate, session = currentSession) {
  if (!session) {
    throw new Error("ログインしてください。");
  }

  const setupError = getSupabaseSetupError();
  if (setupError) {
    throw new Error(setupError);
  }

  const params = new URLSearchParams({
    select: CSV_COLUMNS.map((column) => column.field).join(","),
    and: `(report_date.gte.${startDate},report_date.lte.${endDate})`,
    order: "report_date.asc,report_time.asc"
  });
  const reports = [];
  let offset = 0;

  while (true) {
    const response = await fetch(getApiUrl(`?${params.toString()}`), {
      method: "GET",
      headers: {
        ...getApiHeaders(session),
        "Range-Unit": "items",
        Range: `${offset}-${offset + CSV_PAGE_SIZE - 1}`,
        Prefer: "count=exact"
      }
    });
    if (!response.ok) {
      const error = new Error("CSV data request failed.");
      error.status = response.status;
      throw error;
    }

    const pageReports = await response.json();
    if (!Array.isArray(pageReports)) {
      throw new Error("CSV data response was not an array.");
    }
    reports.push(...pageReports);

    const contentRange = response.headers.get("content-range") || "";
    const totalMatch = /\/(\d+)$/.exec(contentRange);
    const total = totalMatch ? Number(totalMatch[1]) : null;
    if (
      pageReports.length === 0 ||
      (total !== null && reports.length >= total) ||
      (total === null && pageReports.length < CSV_PAGE_SIZE)
    ) {
      break;
    }
    offset += pageReports.length;
  }

  return reports;
}

function escapeCsvValue(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function createCsvContent(reports) {
  const header = CSV_COLUMNS.map((column) => column.header).join(",");
  const rows = reports.map((report) =>
    CSV_COLUMNS.map((column) => escapeCsvValue(report[column.field])).join(",")
  );
  return `\uFEFF${[header, ...rows].join("\r\n")}`;
}

function downloadCsv(reports, startDate, endDate) {
  const blob = new Blob([createCsvContent(reports)], { type: "text/csv;charset=utf-8;" });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = `製造日報_${startDate}_${endDate}.csv`;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
}

function showCsvMessage(message, isError = false) {
  csvMessage.textContent = message;
  csvMessage.classList.toggle("is-error", isError);
}

async function handleCsvExport(event) {
  event.preventDefault();
  showCsvMessage("");

  if (!currentSession) {
    showCsvMessage("ログインしてください。", true);
    return;
  }

  const startDate = csvStartDateInput.value;
  const endDate = csvEndDateInput.value;
  if (!startDate || !endDate) {
    showCsvMessage("開始日と終了日を入力してください。", true);
    return;
  }
  if (startDate > endDate) {
    showCsvMessage("開始日は終了日以前の日付を指定してください。", true);
    return;
  }

  csvDownloadButton.disabled = true;
  try {
    let reports;
    try {
      reports = await fetchReportsForCsv(startDate, endDate);
    } catch (error) {
      const status = error && Number.isInteger(error.status) ? ` (HTTP ${error.status})` : "";
      showCsvMessage(`CSV出力用データの取得に失敗しました。${status}`, true);
      return;
    }

    if (reports.length === 0) {
      showCsvMessage("指定期間のデータがありません。", true);
      return;
    }

    try {
      downloadCsv(reports, startDate, endDate);
      showCsvMessage("CSVをダウンロードしました。");
    } catch (error) {
      showCsvMessage("CSVファイルの生成に失敗しました。", true);
    }
  } finally {
    csvDownloadButton.disabled = false;
  }
}

function toLocalBackup(report) {
  return {
    date: report.report_date,
    time: report.report_time,
    sugarType: report.product,
    strikeNumber: String(report.strike_no),
    coolingTime: String(report.braking_time),
    auxiliaryWash: report.aux_wash === null ? "" : String(report.aux_wash),
    moisture: String(report.moisture),
    waterActivity: report.water_activity == null ? "" : String(report.water_activity),
    sediment: report.sediment == null ? "" : String(report.sediment)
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
    saved.moisture === backup.moisture &&
    (saved.waterActivity == null ? "" : String(saved.waterActivity)) === backup.waterActivity &&
    (saved.sediment == null ? "" : String(saved.sediment)) === backup.sediment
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
  sugarTypeInput.value = "バラA製品";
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

function hasAnalysisValue(value) {
  if (value === null || value === undefined) {
    return false;
  }
  if (typeof value === "number") {
    return Number.isFinite(value);
  }
  if (typeof value !== "string" || value.trim() === "") {
    return false;
  }
  return Number.isFinite(Number(value));
}

function hasMissingAnalysisValues(report, isDirectSugar) {
  const requiredValues = isDirectSugar
    ? [report.moisture, report.water_activity, report.sediment]
    : [report.moisture];
  return requiredValues.some((value) => !hasAnalysisValue(value));
}

function getAnalysisActionLabel(report, isDirectSugar) {
  return hasMissingAnalysisValues(report, isDirectSugar) ? "分析値を追記" : "編集";
}

function createAnalysisField(name, label, value, reportIndex) {
  const field = document.createElement("div");
  const labelElement = document.createElement("label");
  const input = document.createElement("input");
  const inputId = `analysis-${name}-${reportIndex}`;

  field.className = "field";
  labelElement.htmlFor = inputId;
  labelElement.textContent = label;
  input.id = inputId;
  input.name = name;
  input.type = "number";
  input.step = "any";
  input.inputMode = "decimal";
  input.value = value == null ? "" : String(value);
  field.append(labelElement, input);
  return { field, input };
}

function renderReports(reports) {
  recordsList.replaceChildren();
  recordCount.textContent = `${reports.length}件`;
  emptyState.hidden = reports.length > 0;
  emptyState.textContent = "まだデータがありません。";

  for (const [reportIndex, report] of reports.entries()) {
    const item = document.createElement("li");
    const top = document.createElement("div");
    const date = document.createElement("span");
    const badge = document.createElement("span");
    const details = document.createElement("dl");
    const isDirectSugar = report.product === "直消糖";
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
      createDetail("水分", report.moisture == null ? "－" : String(report.moisture))
    );
    switch (report.product) {
      case "バラA製品":
      case "A製品":
        break;
      case "B製品":
        details.append(createDetail("補助洗浄", `${report.aux_wash} 秒`));
        break;
      case "直消糖":
        details.append(
          createDetail("水分活性", report.water_activity == null ? "－" : String(report.water_activity)),
          createDetail("セジメント", report.sediment == null ? "－" : String(report.sediment))
        );
        break;
    }

    const editButton = document.createElement("button");
    const editForm = document.createElement("form");
    const saveButton = document.createElement("button");
    const moistureField = createAnalysisField("moisture", "水分", report.moisture, reportIndex);
    const analysisInputs = { moisture: moistureField.input };
    const analysisActionLabel = getAnalysisActionLabel(report, isDirectSugar);
    editButton.type = "button";
    editButton.className = "analysis-edit-toggle";
    editButton.textContent = analysisActionLabel;
    editButton.setAttribute("aria-expanded", "false");
    editForm.id = `analysis-edit-${reportIndex}`;
    editForm.className = "analysis-edit-form";
    editForm.hidden = true;
    editForm.append(moistureField.field);

    if (isDirectSugar) {
      const waterActivityField = createAnalysisField(
        "water_activity",
        "水分活性",
        report.water_activity,
        reportIndex
      );
      const sedimentField = createAnalysisField(
        "sediment",
        "セジメント",
        report.sediment,
        reportIndex
      );
      analysisInputs.water_activity = waterActivityField.input;
      analysisInputs.sediment = sedimentField.input;
      editForm.append(waterActivityField.field, sedimentField.field);
    }

    saveButton.type = "submit";
    saveButton.className = "submit-button";
    saveButton.textContent = "分析値を保存";
    editForm.append(saveButton);
    editButton.setAttribute("aria-controls", editForm.id);
    editButton.disabled = report.id === null || report.id === undefined || report.id === "";
    editButton.addEventListener("click", () => {
      const isOpening = editForm.hidden;
      editForm.hidden = !isOpening;
      editButton.textContent = isOpening ? "閉じる" : analysisActionLabel;
      editButton.setAttribute("aria-expanded", String(isOpening));
      if (isOpening) {
        moistureField.input.value = report.moisture == null ? "" : String(report.moisture);
        if (isDirectSugar) {
          analysisInputs.water_activity.value = report.water_activity == null
            ? ""
            : String(report.water_activity);
          analysisInputs.sediment.value = report.sediment == null
            ? ""
            : String(report.sediment);
        }
        moistureField.input.focus();
      }
    });
    editForm.addEventListener("submit", (event) => {
      handleAnalysisUpdate(event, report, isDirectSugar, analysisInputs, editForm, editButton);
    });

    item.append(top, details, editButton, editForm);
    recordsList.append(item);
  }
}

async function handleAnalysisUpdate(event, report, isDirectSugar, inputs, editForm, editButton) {
  event.preventDefault();
  showAnalysisUpdateMessage("");
  if (!editForm.reportValidity()) {
    return;
  }

  const analysisValues = {
    moisture: getFiniteNumber(inputs.moisture)
  };
  if (isDirectSugar) {
    analysisValues.water_activity = getFiniteNumber(inputs.water_activity);
    analysisValues.sediment = getFiniteNumber(inputs.sediment);
  }
  if (Object.values(analysisValues).some((value) => value !== null && !Number.isFinite(value))) {
    showAnalysisUpdateMessage("数値を正しく入力してください。", true);
    return;
  }

  const saveButton = editForm.querySelector("button[type='submit']");
  saveButton.disabled = true;
  try {
    await updateReportAnalysis(report.id, analysisValues);
    editForm.hidden = true;
    editButton.textContent = getAnalysisActionLabel(
      { ...report, ...analysisValues },
      isDirectSugar
    );
    editButton.setAttribute("aria-expanded", "false");
    showAnalysisUpdateMessage("分析値を更新しました");
    try {
      await refreshRecentReports();
    } catch (error) {
      showAnalysisUpdateMessage(
        `分析値を更新しましたが、直近データを再取得できませんでした。${getAnalysisUpdateErrorMessage(error)}`,
        true
      );
    }
  } catch (error) {
    showAnalysisUpdateMessage(getAnalysisUpdateErrorMessage(error), true);
  } finally {
    saveButton.disabled = false;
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

function showAuthMessage(message, isError = false) {
  authMessage.textContent = message;
  authMessage.classList.toggle("is-error", isError);
}

function showAccountMessage(message, isError = false) {
  accountMessage.textContent = message;
  accountMessage.classList.toggle("is-error", isError);
}

function showDeleteMessage(message, isError = false) {
  deleteMessage.textContent = message;
  deleteMessage.classList.toggle("is-error", isError);
}

function showAnalysisUpdateMessage(message, isError = false) {
  analysisUpdateMessage.textContent = message;
  analysisUpdateMessage.classList.toggle("is-error", isError);
}

function getAnalysisUpdateErrorMessage(error) {
  const message = error instanceof Error ? error.message : "";
  if (error instanceof TypeError) {
    return "通信に失敗しました。インターネット接続を確認してください。";
  }
  if (/(?:sb_secret_|service[_ -]?role|secret|password|access[_ -]?token|refresh[_ -]?token)/i.test(message)) {
    return "分析値を更新できませんでした。認証状態とアクセス権を確認してください。";
  }
  return `分析値を更新できませんでした。${message || "Supabaseからエラーが返されませんでした。"}`;
}

function getAuthErrorMessage(error, action) {
  if (error && error.code === "invalid_credentials") {
    return "メールアドレスまたはパスワードが正しくありません。";
  }
  if (error && error.code === "email_not_confirmed") {
    return "確認メール内のリンクを押して、メールアドレスを確認してからログインしてください。";
  }
  if (error && (error.code === "user_already_exists" || error.code === "email_exists")) {
    return "このメールアドレスは既に登録されています。ログインしてください。";
  }
  if (error && error.code === "weak_password") {
    return "パスワードの条件を満たしていません。別のパスワードを入力してください。";
  }
  if (error && (error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit")) {
    return "操作が短時間に集中しています。しばらく待ってからもう一度お試しください。";
  }
  if (error instanceof TypeError) {
    return "通信に失敗しました。インターネット接続を確認してください。";
  }
  return action === "signup"
    ? "新規登録に失敗しました。入力内容と通信状態を確認してください。"
    : "ログインに失敗しました。入力内容と通信状態を確認してください。";
}

async function handleAuthStateChange(event, session) {
  currentSession = session;
  if (!authInitialized) {
    authInitialized = true;
    authControls.disabled = false;
  }

  if (!session) {
    authView.hidden = false;
    reportApp.hidden = true;
    userEmail.textContent = "";
    renderReports([]);
    storageError.hidden = true;
    showAccountMessage("");
    showAuthMessage(event === "SIGNED_OUT" ? "ログアウトしました。" : "ログインしてください。");
    return;
  }

  authView.hidden = true;
  reportApp.hidden = false;
  userEmail.textContent = session.user.email || "";
  showAccountMessage("");
  showAuthMessage("");

  if (event === "INITIAL_SESSION" || event === "SIGNED_IN") {
    emptyState.textContent = "Supabaseからデータを読み込んでいます…";
    emptyState.hidden = false;
    try {
      await refreshRecentReports(session);
    } catch (error) {
      showStorageFailure(error);
      emptyState.textContent = "共有データを読み込めませんでした。";
      emptyState.hidden = false;
    }
  }
}

async function refreshRecentReports(session = currentSession) {
  const reports = await fetchRecentReports(session);
  renderReports(reports);
  storageError.hidden = true;
}

authForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  showAuthMessage("");
  if (!authForm.reportValidity()) {
    return;
  }
  if (!supabaseClient) {
    showAuthMessage("認証機能を読み込めませんでした。通信状態を確認してページを再読み込みしてください。", true);
    return;
  }

  authControls.disabled = true;
  showAuthMessage("ログインしています…");
  try {
    const { error } = await supabaseClient.auth.signInWithPassword({
      email: authEmailInput.value.trim(),
      password: authPasswordInput.value
    });
    if (error) {
      showAuthMessage(getAuthErrorMessage(error, "signin"), true);
    }
  } catch (error) {
    showAuthMessage(getAuthErrorMessage(error, "signin"), true);
  } finally {
    authControls.disabled = !authInitialized;
  }
});

signupButton.addEventListener("click", async () => {
  showAuthMessage("");
  if (!authForm.reportValidity()) {
    return;
  }
  if (!supabaseClient) {
    showAuthMessage("認証機能を読み込めませんでした。通信状態を確認してページを再読み込みしてください。", true);
    return;
  }

  authControls.disabled = true;
  showAuthMessage("新規登録しています…");
  try {
    const emailRedirectTo =
      window.location.origin + window.location.pathname;
    const { data, error } = await supabaseClient.auth.signUp({
      email: authEmailInput.value.trim(),
      password: authPasswordInput.value,
      options: {
        emailRedirectTo
      }
    });
    if (error) {
      showAuthMessage(getAuthErrorMessage(error, "signup"), true);
    } else if (!data.session) {
      showAuthMessage("確認メールを送信しました。メール内のリンクを押してからログインしてください。");
    }
  } catch (error) {
    showAuthMessage(getAuthErrorMessage(error, "signup"), true);
  } finally {
    authControls.disabled = !authInitialized;
  }
});

logoutButton.addEventListener("click", async () => {
  logoutButton.disabled = true;
  showAccountMessage("ログアウトしています…");
  try {
    const { error } = await supabaseClient.auth.signOut();
    if (error) {
      showAccountMessage("ログアウトに失敗しました。通信状態を確認して、もう一度お試しください。", true);
    }
  } catch (error) {
    showAccountMessage("通信に失敗しました。接続を確認して、もう一度お試しください。", true);
  } finally {
    if (currentSession) {
      logoutButton.disabled = false;
    }
  }
});

csvExportForm.addEventListener("submit", handleCsvExport);
sugarTypeInput.addEventListener("change", updateAuxiliaryWashVisibility);
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  showFormMessage("");

  if (!currentSession) {
    showFormMessage("ログインしてください。", true);
    return;
  }

  if (!form.reportValidity()) {
    return;
  }

  const isDirectSugar = sugarTypeInput.value === "直消糖";
  const brakingTime = getFiniteNumber(form.elements.coolingTime);
  const moisture = getFiniteNumber(form.elements.moisture);
  const auxiliaryWash = sugarTypeInput.value === "B製品"
    ? getFiniteNumber(auxiliaryWashInput)
    : null;
  const waterActivity = isDirectSugar ? getFiniteNumber(waterActivityInput) : null;
  const sediment = isDirectSugar ? getFiniteNumber(sedimentInput) : null;
  if (
    brakingTime === null ||
    (sugarTypeInput.value === "B製品" && auxiliaryWash === null)
  ) {
    showFormMessage("数値を正しく入力してください。", true);
    return;
  }

  submitButton.disabled = true;
  const report = {
    report_date: dateInput.value,
    report_time: timeInput.value,
    product: sugarTypeInput.value,
    strike_no: form.elements.strikeNumber.value.trim(),
    braking_time: brakingTime,
    aux_wash: auxiliaryWash,
    moisture,
    water_activity: waterActivity,
    sediment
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

if (!supabaseClient) {
  authControls.disabled = true;
  showAuthMessage(
    getSupabaseSetupError() || "認証機能を読み込めませんでした。インターネット接続を確認してください。",
    true
  );
} else {
  supabaseClient.auth.onAuthStateChange((event, session) => {
    currentSession = session;
    window.setTimeout(() => {
      handleAuthStateChange(event, session).catch(() => {
        showAuthMessage("認証状態を確認できませんでした。ページを再読み込みしてください。", true);
      });
    }, 0);
  });
}
