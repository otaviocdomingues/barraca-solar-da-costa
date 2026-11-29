const path = require('path');
const { db } = require(path.join(__dirname, 'database.js'));

console.log('Atualizando numeração dos guarda-sóis para 21 a 30...');

const postosGS = db.prepare("SELECT id_posto, numero FROM postos WHERE tipo = 'guarda-sol' ORDER BY id_posto").all();

postosGS.forEach((p, idx) => {
  const novoNumero = 21 + idx;
  db.prepare("UPDATE postos SET numero = ? WHERE id_posto = ?").run(novoNumero, p.id_posto);
});

console.log('Postos atualizados:');
console.log(db.prepare("SELECT id_posto, tipo, numero, status_ocupacao FROM postos ORDER BY numero").all());
