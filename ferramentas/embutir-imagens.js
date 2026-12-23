// Gera imagens.js com as imagens em base64, para o PDF funcionar também em file://
const fs = require('fs');
const path = require('path');

const raiz = path.join(__dirname, '..');
const imagens = { logo: 'imagem/logo-web.png', cabecalho: 'imagem/cabecalho.png' };

const linhas = Object.entries(imagens).map(
  ([nome, arquivo]) => `  ${nome}: 'data:image/png;base64,${fs.readFileSync(path.join(raiz, arquivo)).toString('base64')}'`
);
fs.writeFileSync(
  path.join(raiz, 'imagens.js'),
  `// Arquivo gerado por ferramentas/embutir-imagens.js - não editar\nwindow.IMAGENS = {\n${linhas.join(',\n')}\n};\n`
);
