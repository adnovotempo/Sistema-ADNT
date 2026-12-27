// Gera, a partir do logo com fundo transparente, os ícones dos dois
// aplicativos (Portal do Membro e Gestão), o logo leve usado nas telas, o
// ícone da aba do navegador e o ícone pequeno das notificações.
//
//   node scripts/gerar-icones-app.mjs
//
// Usa o pngjs, que já vem instalado junto com o pacote qrcode.
import { readFileSync, writeFileSync } from 'node:fs';
import pngjs from 'pngjs';

const { PNG } = pngjs;
const PUBLIC = new URL('../public/', import.meta.url);

// Fundo de cada aplicativo. Ao trocar o do Gestão, troque também
// background_color e theme_color em public/admin.webmanifest: a tela de
// abertura do aplicativo mostra o ícone sobre essa cor.
const BRANCO = [255, 255, 255];
const GRAFITE = [43, 43, 43]; // #2b2b2b, preto acinzentado

// Ícone comum: a chama ocupa boa parte do quadro.
const CHAMA_COMUM = 0.727;
// Ícone "maskable": o Android recorta as bordas (círculo, quadrado
// arredondado...), então a chama fica menor, dentro da área que nunca é
// cortada, e o fundo vai até a borda. O fundo precisa ser sólido: área
// transparente aparece preta em alguns aparelhos.
const CHAMA_RECORTAVEL = 0.595;

const ICONES = [
  ['icons/icon-192.png', 192, BRANCO, CHAMA_COMUM],
  ['icons/icon-512.png', 512, BRANCO, CHAMA_COMUM],
  ['icons/icon-maskable-512.png', 512, BRANCO, CHAMA_RECORTAVEL],
  ['icons/admin-192.png', 192, GRAFITE, CHAMA_COMUM],
  ['icons/admin-512.png', 512, GRAFITE, CHAMA_COMUM],
  ['icons/admin-maskable-512.png', 512, GRAFITE, CHAMA_RECORTAVEL],
];

const logo = PNG.sync.read(readFileSync(new URL('Logo_AD_Novo_Tempo_transparente.png', PUBLIC)));

/** Retângulo que contém a chama, sem as margens transparentes do arquivo. */
function limitesDaChama() {
  let x0 = logo.width, y0 = logo.height, x1 = -1, y1 = -1;
  for (let y = 0; y < logo.height; y += 1) {
    for (let x = 0; x < logo.width; x += 1) {
      if (logo.data[(y * logo.width + x) * 4 + 3] <= 24) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

const chama = limitesDaChama();

/**
 * Reduz a chama pela média da área e entrega cada ponto ao `pintar`:
 * cor (0-255, já sem o efeito da transparência) e cobertura (0-1).
 */
function reduzir(larguraTotal, alturaTotal, alturaDaChama, pintar) {
  const escala = alturaDaChama / chama.h; // pixels de saída por pixel do logo
  const passo = 1 / escala;
  const esquerda = (larguraTotal - chama.w * escala) / 2;
  const topo = (alturaTotal - chama.h * escala) / 2;
  const area = passo * passo;

  for (let dy = Math.max(0, Math.floor(topo)); dy < Math.min(alturaTotal, Math.ceil(topo + chama.h * escala)); dy += 1) {
    const sy0 = chama.y + (dy - topo) * passo;
    const sy1 = sy0 + passo;
    for (let dx = Math.max(0, Math.floor(esquerda)); dx < Math.min(larguraTotal, Math.ceil(esquerda + chama.w * escala)); dx += 1) {
      const sx0 = chama.x + (dx - esquerda) * passo;
      const sx1 = sx0 + passo;
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = Math.max(chama.y, Math.floor(sy0)); sy < Math.min(chama.y + chama.h, Math.ceil(sy1)); sy += 1) {
        const pesoY = Math.min(sy + 1, sy1) - Math.max(sy, sy0);
        if (pesoY <= 0) continue;
        for (let sx = Math.max(chama.x, Math.floor(sx0)); sx < Math.min(chama.x + chama.w, Math.ceil(sx1)); sx += 1) {
          const pesoX = Math.min(sx + 1, sx1) - Math.max(sx, sx0);
          if (pesoX <= 0) continue;
          const i = (sy * logo.width + sx) * 4;
          const alfa = (logo.data[i + 3] / 255) * pesoX * pesoY;
          r += logo.data[i] * alfa;
          g += logo.data[i + 1] * alfa;
          b += logo.data[i + 2] * alfa;
          a += alfa;
        }
      }
      if (a <= 0) continue;
      pintar(dx, dy, r / a, g / a, b / a, Math.min(1, a / area));
    }
  }
}

/** Ícone de aplicativo: a chama centralizada sobre um fundo sólido. */
function desenhar(tamanho, fundo, proporcao) {
  const saida = new PNG({ width: tamanho, height: tamanho });
  for (let i = 0; i < saida.data.length; i += 4) {
    saida.data[i] = fundo[0];
    saida.data[i + 1] = fundo[1];
    saida.data[i + 2] = fundo[2];
    saida.data[i + 3] = 255;
  }
  reduzir(tamanho, tamanho, tamanho * proporcao, (x, y, r, g, b, cobertura) => {
    const o = (y * tamanho + x) * 4;
    saida.data[o] = Math.round(r * cobertura + fundo[0] * (1 - cobertura));
    saida.data[o + 1] = Math.round(g * cobertura + fundo[1] * (1 - cobertura));
    saida.data[o + 2] = Math.round(b * cobertura + fundo[2] * (1 - cobertura));
  });
  // Sem canal de transparência: o ícone sai totalmente opaco.
  return PNG.sync.write(saida, { colorType: 2, inputHasAlpha: true, deflateLevel: 9 });
}

/**
 * Chama com fundo transparente. `passoCor` arredonda levemente as cores para o
 * arquivo ficar menor (4 não deixa faixas visíveis no degradê). `silhueta`
 * pinta tudo de branco: o Android usa só o contorno no ícone da notificação.
 */
function desenharTransparente(largura, altura, alturaDaChama, { passoCor = 1, silhueta = false } = {}) {
  const saida = new PNG({ width: largura, height: altura });
  const arredondar = (valor) => Math.min(255, Math.round(valor / passoCor) * passoCor);
  reduzir(largura, altura, alturaDaChama, (x, y, r, g, b, cobertura) => {
    const o = (y * largura + x) * 4;
    saida.data[o] = silhueta ? 255 : arredondar(r);
    saida.data[o + 1] = silhueta ? 255 : arredondar(g);
    saida.data[o + 2] = silhueta ? 255 : arredondar(b);
    const alfa = Math.round(cobertura * 255);
    saida.data[o + 3] = alfa >= 250 ? 255 : Math.min(255, Math.round(alfa / (passoCor * 2)) * passoCor * 2);
  });
  return PNG.sync.write(saida, { deflateLevel: 9 });
}

function gravar(arquivo, png, medida) {
  writeFileSync(new URL(arquivo, PUBLIC), png);
  console.log(`${arquivo}  ${medida}  ${(png.length / 1024).toFixed(1)} KB`);
}

for (const [arquivo, tamanho, fundo, proporcao] of ICONES) {
  gravar(arquivo, desenhar(tamanho, fundo, proporcao), `${tamanho}x${tamanho}`);
}

// Logo leve para as telas (cabeçalhos, abertura, página inicial). O arquivo
// grande continua sendo usado no que vai para impressão: documentos, cartões
// e relatórios.
const ALTURA_LOGO = 512;
const larguraLogo = Math.round((chama.w / chama.h) * ALTURA_LOGO) + 8;
gravar('logo-adnt.png', desenharTransparente(larguraLogo, ALTURA_LOGO + 8, ALTURA_LOGO, { passoCor: 4 }), `${larguraLogo}x${ALTURA_LOGO + 8}`);

// Ícone da aba do navegador: quadrado, fundo transparente.
gravar('favicon.png', desenharTransparente(96, 96, 90), '96x96');

// Ícone pequeno das notificações (barra de cima do Android): só o contorno.
gravar('icons/badge-96.png', desenharTransparente(96, 96, 80, { silhueta: true }), '96x96');
