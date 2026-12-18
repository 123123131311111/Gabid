/* Копирует игру (../public) в desktop/game и кладёт рядом клиент socket.io — приложение работает без сайта. */
const fs = require('fs');
const path = require('path');
const SRC = path.join(__dirname, '..', 'public');
const DST = path.join(__dirname, 'game');
fs.rmSync(DST, { recursive: true, force: true });
fs.cpSync(SRC, DST, { recursive: true });
const client = path.join(__dirname, 'node_modules', 'socket.io-client', 'dist', 'socket.io.min.js');
if(!fs.existsSync(client)){
  console.error('Нет socket.io-client. Сначала выполни: npm install');
  process.exit(1);
}
fs.mkdirSync(path.join(DST, 'vendor'), { recursive: true });
fs.copyFileSync(client, path.join(DST, 'vendor', 'socket.io.min.js'));
console.log('Игра скопирована в desktop/game');
