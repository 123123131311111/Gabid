'use strict';
/* Берёт библиотеку из node_modules; если её там нет (сборка на хостинге не выполнила npm install) — из server-libs.js.
   Поэтому игре для запуска достаточно команды: node server.js */
let bundle = null, told = false;
module.exports = name => {
  try { require.resolve(name); } catch(_) {
    if(!told){ told = true; console.log('node_modules нет — беру вшитые библиотеки из server-libs.js'); }
    bundle = bundle || require('./server-libs.js');
    return bundle[name === 'socket.io' ? 'socketio' : name];
  }
  return require(name);
};
