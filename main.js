const { app, BrowserWindow, clipboard, ipcMain, Tray, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
// ================= FIX CACHE ERROR =================
app.disableHardwareAcceleration();

// ================= PATH =================
app.setPath('userData', path.join(app.getPath('appData'), 'clipboard-history'));

const dataFile = path.join(app.getPath('userData'), 'history.json');

// ================= STATE =================
let mainWindow;
let tray;

let history = [];
let lastText = '';
let isInternalCopy = false;

const MAX_ITEMS = 100;

// ================= STORAGE =================
function loadHistory() {
  try {
    if (fs.existsSync(dataFile)) {
      const data = fs.readFileSync(dataFile, 'utf-8');
      history = JSON.parse(data) || [];
    }
  } catch (err) {
    console.error('Load history error:', err);
    history = [];
  }
}

function saveHistory() {
  try {
    fs.writeFileSync(dataFile, JSON.stringify(history, null, 2));
  } catch (err) {
    console.error('Save history error:', err);
  }
}

// ================= WINDOW =================
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 400,
    height: 600,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile('index.html');

  // không đóng app, chỉ hide
  mainWindow.on('close', (e) => {
    if (!app.isQuiting) {
      e.preventDefault();
      mainWindow.hide();
    }
  });

  // show khi ready
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });
}

// ================= CLIPBOARD =================
function startClipboardWatcher() {
  setInterval(() => {
    const text = clipboard.readText();

    if (!text || text === lastText) return;

    // bỏ qua copy từ app
    if (isInternalCopy) {
      isInternalCopy = false;
      lastText = text;
      return;
    }

    lastText = text;

    // remove duplicate
    history = history.filter(item => item !== text);

    // thêm vào đầu
    history.unshift(text);

    // limit 100 items
    if (history.length > MAX_ITEMS) {
      history.pop();
    }

    // lưu file
    saveHistory();

    // update UI
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('clipboard:update', history);
    }

  }, 500);
}

// ================= TRAY =================
function createTray() {
  tray = new Tray(path.join(__dirname, 'icon.png'));

  const menu = Menu.buildFromTemplate([
    {
      label: 'Open',
      click: () => toggleWindow()
    },
    {
      label: 'Quit',
      click: () => {
        app.isQuiting = true;
        app.quit();
      }
    }
  ]);

  tray.setToolTip('Clipboard Manager');
  tray.setContextMenu(menu);

  tray.on('click', () => toggleWindow());
}

function toggleWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    return;
  }

  if (mainWindow.isVisible()) {
    mainWindow.hide();
  } else {
    mainWindow.show();
    mainWindow.focus();
  }
}

// ================= IPC =================
ipcMain.handle('get-history', () => history);

ipcMain.on('copy-item', (event, text) => {
  isInternalCopy = true;
  clipboard.writeText(text);
});

// ================= APP =================
app.whenReady().then(() => {
  // tránh lấy clipboard cũ
  lastText = clipboard.readText();

  // load data từ file
  loadHistory();

  createWindow();
  createTray();
  startClipboardWatcher();
});

// MacOS behavior
app.on('activate', () => {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
  } else {
    mainWindow.show();
  }
});

// // giữ app chạy nền
// app.on('window-all-closed', () => {
//   // không quit
// });


ipcMain.on('show-context-menu', (event, text) => {
  const menu = Menu.buildFromTemplate([
    {
      label: 'Dịch',
      click: async () => {
        event.sender.send('translate-loading', text);
        const result = await translateWithOllama(text);

        event.sender.send('translate-result', {
          original: text,
          result
        });
      }
    },
    {
      label: 'Hỏi AI',
      click: async () => {
        event.sender.send('translate-loading', text);
        const result = await handleAskAI(text);

        event.sender.send('translate-result', {
          original: text,
          result
        });
      }
    }
  ]);

  menu.popup({
    window: BrowserWindow.fromWebContents(event.sender)
  });
});

async function translateWithOllama(text) {

  const msg = `Dịch sang tiếng việt "${text}" chỉ trả ra kết quả dịch, không giải thích`;

  return await curl(msg)
}

async function handleAskAI(text){
  return await curl(`Đọc hiểu: "${text}". \nTrả lời ngắn gọn`)
}


async function curl(msg){
  return new Promise((resolve, reject) => {
    const data = JSON.stringify({
      model: "gemma3",
      messages: [
        {
          role: "user",
          content: msg
        }
      ],
      stream: false
    });

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: 11434,
        path: '/api/chat',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        }
      },
      (res) => {
        let body = '';

        res.on('data', chunk => body += chunk);
        res.on('end', () => {
          try {
            const json = JSON.parse(body);

            resolve(json.message.content);
          } catch (err) {
            reject(err);
          }
        });
      }
    );

    req.on('error', reject);
    req.write(data);
    req.end();
  });
}