const path = require('path');
const { db } = require(path.join(__dirname, 'database.js'));

try {
  db.exec('ALTER TABLE pedidos ADD COLUMN motivo_contestacao TEXT;');
} catch(e) {}

db.exec("UPDATE cardapio_itens SET nome = 'Batata Solar', descricao_curta = 'Batata frita sequinha e crocante com tempero especial da casa', foto_url = '/images/batata-solar.svg' WHERE id_item = 2 OR nome = 'Porção de Camarão'");
db.exec("UPDATE cardapio_itens SET nome = 'Camarão Alho e Óleo', descricao_curta = 'Camarões dourados na manteiga de garrafa, alho e cheiro verde', foto_url = '/images/camarao-alho-oleo.svg' WHERE id_item = 3 OR nome LIKE 'Bolinho de Bacalhau%'");
db.exec("UPDATE cardapio_itens SET foto_url = '/images/isca-peixe.svg' WHERE id_item = 1 OR nome = 'Isca de Peixe'");

db.exec("UPDATE cardapio_itens SET nome = 'Limonada da Casa', descricao_curta = 'Limonada suíça cremosa, geladinha e refrescante', foto_url = '/images/limonada-casa.svg' WHERE id_item = 5 OR nome = 'Caipirinha de Limão'");
db.exec("UPDATE cardapio_itens SET nome = 'Long Neck Heineken', descricao_curta = 'Cerveja puro malte verde super gelada 330ml', foto_url = '/images/long-neck-heineken.svg' WHERE id_item = 6 OR nome = 'Cerveja Long Neck'");

db.exec("UPDATE cardapio_itens SET nome = 'PF Solar', descricao_curta = 'Prato feito com bife grelhado suculento, arroz, feijão, fritas e salada', foto_url = '/images/pf-solar.svg' WHERE id_item = 8 OR nome = 'Moqueca de Camarão'");
db.exec("UPDATE cardapio_itens SET nome = 'Peixe Grelhado', descricao_curta = 'Filé de peixe fresco grelhado com arroz, farofa e salada', foto_url = '/images/peixe-grelhado.svg' WHERE id_item = 7 OR nome LIKE 'Peixe Grelhado%'");

console.log('OK! Itens no cardápio agora:');
console.log(db.prepare('SELECT id_item, categoria, nome, foto_url FROM cardapio_itens').all());
