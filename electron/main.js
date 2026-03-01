const { app, BrowserWindow, shell } = require("electron");
const { spawn } = require("child_process");
const path = require("path");
const http = require("http");

// ── 설정 ──────────────────────────────────────────────────────────────────────
const API_PORT = 8000;
const DEV_MODE = process.env.NODE_ENV === "development";

// 개발: Vite dev server, 프로덕션: 빌드된 index.html
const FRONTEND_URL = DEV_MODE
  ? "http://localhost:5173"
  : `file://${path.join(__dirname, "../frontend/dist/index.html")}`;

// Python 실행 파일 경로
// - 개발: backend/venv 내부
// - 프로덕션(패키징 후): resources/python_server/server.exe
const PYTHON_EXEC = DEV_MODE
  ? path.join(__dirname, "../backend/venv/Scripts/python.exe")
  : path.join(process.resourcesPath, "python_server", "server.exe");

const PYTHON_ARGS = DEV_MODE
  ? ["-m", "uvicorn", "main:app", `--port=${API_PORT}`, "--log-level=warning"]
  : [];  // 패키징된 exe는 인자 없이 실행

const PYTHON_CWD = DEV_MODE
  ? path.join(__dirname, "../backend")
  : undefined;

// ── Python 서버 관리 ──────────────────────────────────────────────────────────
let pythonProcess = null;

function startPythonServer() {
  console.log("[Python] 서버 시작:", PYTHON_EXEC, PYTHON_ARGS.join(" "));

  pythonProcess = spawn(PYTHON_EXEC, PYTHON_ARGS, {
    cwd: PYTHON_CWD,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });

  pythonProcess.stdout.on("data", (d) => process.stdout.write(`[API] ${d}`));
  pythonProcess.stderr.on("data", (d) => process.stderr.write(`[API] ${d}`));

  pythonProcess.on("exit", (code) => {
    console.log(`[Python] 종료 (code=${code})`);
    pythonProcess = null;
  });

  pythonProcess.on("error", (err) => {
    console.error("[Python] 시작 실패:", err.message);
  });
}

function stopPythonServer() {
  if (pythonProcess) {
    pythonProcess.kill();
    pythonProcess = null;
  }
}

// ── API 준비 대기 ─────────────────────────────────────────────────────────────
function waitForApi(retries = 30, intervalMs = 500) {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    const check = () => {
      const req = http.get(`http://127.0.0.1:${API_PORT}/health`, (res) => {
        if (res.statusCode === 200) return resolve();
        tryAgain();
      });
      req.on("error", tryAgain);
    };
    const tryAgain = () => {
      if (++attempts >= retries) return reject(new Error("FastAPI 서버 응답 없음"));
      setTimeout(check, intervalMs);
    };
    check();
  });
}

// ── Electron 창 ───────────────────────────────────────────────────────────────
let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 600,
    title: "ResaleTracker",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
    // 창이 준비되기 전까지 숨김
    show: false,
  });

  mainWindow.loadURL(FRONTEND_URL);

  // 준비되면 표시
  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
    if (DEV_MODE) mainWindow.webContents.openDevTools();
  });

  // 외부 링크는 기본 브라우저에서 열기
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });

  mainWindow.on("closed", () => { mainWindow = null; });
}

// ── 앱 생명주기 ───────────────────────────────────────────────────────────────
app.whenReady().then(async () => {
  startPythonServer();

  try {
    await waitForApi();
    console.log("[Electron] FastAPI 준비 완료");
  } catch (e) {
    console.error("[Electron]", e.message);
    // 서버가 안 떠도 창은 열기 (오프라인 상태 UI 표시 가능)
  }

  createWindow();
});

app.on("window-all-closed", () => {
  stopPythonServer();
  if (process.platform !== "darwin") app.quit();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

app.on("before-quit", () => stopPythonServer());
