/* DotaSense — настольное приложение.
   Игра лежит внутри приложения (папка game/) и открывается по внутреннему адресу app://game/ —
   ничего не качается с сайта, одиночная игра работает даже без интернета.
   Онлайн, аккаунты и рейтинг идут на игровой сервер из server.json. */
const { app, BrowserWindow, protocol, net, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }
]);
/* слабые видеокарты из «чёрного списка» Chromium иначе рисуют canvas процессором — в разы медленнее */
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const GAME_DIR = path.join(__dirname, 'game');

function readServer(){
  /* 1) server.json рядом с .exe (удобно менять адрес у портативной версии), 2) встроенный в приложение */
  const candidates = [
    path.join(path.dirname(process.execPath), 'server.json'),
    path.join(process.resourcesPath || '', 'server.json'),
    path.join(__dirname, 'server.json')
  ];
  for(const file of candidates){
    try {
      const cfg = JSON.parse(fs.readFileSync(file, 'utf8'));
      if(cfg && typeof cfg.server === 'string' && cfg.server.trim()) return cfg.server.trim().replace(/\/+$/, '');
    } catch(err) {}
  }
  return '';
}

function createWindow(){
  const win = new BrowserWindow({
    width: 1366, height: 800, minWidth: 960, minHeight: 600,
    backgroundColor: '#05070b', autoHideMenuBar: true, title: 'DotaSense',
    webPreferences: { contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, spellcheck: false }
  });
  const server = readServer();
  win.loadURL('app://game/index.html' + (server ? '?server=' + encodeURIComponent(server) : ''));
  /* внешние ссылки — в обычный браузер */
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('before-input-event', (event, input) => {
    if(input.type === 'keyDown' && input.key === 'F11'){ win.setFullScreen(!win.isFullScreen()); event.preventDefault(); }
  });
}

app.whenReady().then(() => {
  protocol.handle('app', request => {
    const url = new URL(request.url);
    let rel = decodeURIComponent(url.pathname);
    if(!rel || rel === '/') rel = '/index.html';
    const file = path.normalize(path.join(GAME_DIR, rel));
    if(!file.startsWith(GAME_DIR)) return new Response('Forbidden', { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
  createWindow();
  app.on('activate', () => { if(BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if(process.platform !== 'darwin') app.quit(); });
