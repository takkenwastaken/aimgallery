import { app, session, BrowserWindow } from 'electron';
import path from 'node:path';
import started from 'electron-squirrel-startup';
import {setupMessaging, setupProtocol} from "./main/messaging";

const partition = "aimgallery";
setupProtocol();

app.enableSandbox();
if (started) {
  app.quit();
}

const bindHooks = (() => {
  const s = session.fromPartition(partition);
  setupMessaging(s);

  // Define a CSP
  s.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': ['script-src \'self\' http://localhost:5173/']
      }
    });
  });
});

const createWindow = (() => {
  const mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: {
      partition,
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true
    },
    autoHideMenuBar: true
  });

  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL)
        .catch(console.error);
  } else {
    mainWindow.loadFile(path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`))
        .catch(console.error);
  }

  mainWindow.webContents.openDevTools();
});

app.on('ready', () => {
  bindHooks();
  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

