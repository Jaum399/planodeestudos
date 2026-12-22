'use strict';
/**
 * Isca "Plano de Estudos de 7 Dias" (kit isca-captura, seção 1).
 *
 * O PDF é gerado no backend, sem dependência nova, porque o push por
 * snapshot UTF-8 não transporta binário: o link do e-mail aponta para
 * GET /api/leads/plano-7-dias.pdf. A versão HTML imprimível vive em
 * frontend/public/plano-7-dias.html (essa sim vai no snapshot).
 * Um PDF binário idêntico também foi gerado localmente em
 * frontend/public/plano-7-dias.pdf para conferência.
 */

const TITLE = 'Plano de Estudos de 7 Dias';
const SUBTITLE = 'Saia do zero mesmo com 2h/dia — monte sua primeira semana em 15 minutos.';

const SECTIONS = [
  {
    heading: 'Passo 1 — Defina o alvo (2 min)',
    lines: [
      'Escreva: prova/objetivo + data + horas REAIS por dia (não as ideais).',
      'Exemplo: "ENEM, novembro, 2h/dia de segunda a sábado".',
      'Sem alvo e sem data, qualquer matéria parece urgente — e nada anda.',
    ],
  },
  {
    heading: 'Passo 2 — Corte o excesso (3 min)',
    lines: [
      'Escolha só 3 matérias para esta semana. O resto espera a próxima.',
      'Preencha:  Matéria A: ____________  Matéria B: ____________  Matéria C: ____________',
      'Critério: o que mais cai na prova + onde você está mais fraco.',
    ],
  },
  {
    heading: 'Passo 3 — Grade de 7 dias (modelo 2h/dia)',
    lines: [
      'Cada dia: 50 min matéria A + 50 min matéria B + 20 min revisão do dia anterior.',
      'Seg: A + B + revisão   Ter: B + C + revisão   Qua: A + C + revisão',
      'Qui: A + B + revisão   Sex: B + C + revisão   Sáb: A + C + revisão',
      'Dom: revisão da semana (30–60 min) ou descanso — sem culpa.',
      'Só tem 1h/dia? 25 + 25 + 10 min. Tem 4h/dia? Dois blocos de 2h, com pausa no meio.',
    ],
  },
  {
    heading: 'Passo 4 — Revisão que fixa',
    lines: [
      'Revise cada conteúdo em 24h, 7 dias e 30 dias. É isso que impede o esquecimento.',
      'Ao fim de cada sessão, crie 5 flashcards: pergunta na frente, resposta curta atrás.',
      'Errou um flashcard? Ele volta amanhã. Acertou fácil? Só na revisão de 7 dias.',
    ],
  },
  {
    heading: 'Passo 5 — Checklist diário (cole na parede)',
    lines: [
      '[ ] Sessão 1    [ ] Sessão 2    [ ] Revisão do dia anterior',
      '[ ] 5 flashcards    [ ] Anotar 1 erro (e o porquê dele)',
      'Dia cumprido é dia com os 5 itens marcados — não dia perfeito.',
    ],
  },
  {
    heading: 'Atalho',
    lines: [
      'Quer isso montado automaticamente pro seu curso, com revisão agendada',
      'e flashcards por IA? Teste o Ordex Estudos 7 dias grátis, sem cartão:',
      'https://www.ordexestudos.com  (depois R$ 19,90/mês; sem cobrança automática)',
    ],
  },
];

function pdfEscape(text) {
  return String(text).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

/** Quebra linhas longas para caber na página A4 com Helvetica 11. */
function wrapLine(line, maxChars = 92) {
  const words = String(line).split(' ');
  const out = [];
  let current = '';
  for (const word of words) {
    if ((current + ' ' + word).trim().length > maxChars && current) {
      out.push(current);
      current = word;
    } else {
      current = current ? `${current} ${word}` : word;
    }
  }
  if (current) out.push(current);
  return out.length ? out : [''];
}

/**
 * Gera um PDF 1.4 válido (A4, Helvetica, WinAnsi/latin1 p/ acentos pt-BR)
 * sem nenhuma dependência. Retorna Buffer.
 */
function buildPlanoPdf() {
  // Monta a lista de comandos de texto por página: {text, size, bold, gap}
  const items = [
    { text: TITLE, size: 20, bold: true, gap: 26 },
    { text: SUBTITLE, size: 11, bold: false, gap: 22 },
  ];
  for (const section of SECTIONS) {
    items.push({ text: section.heading, size: 13, bold: true, gap: 20, before: 10 });
    for (const line of section.lines) {
      for (const wrapped of wrapLine(line)) {
        items.push({ text: wrapped, size: 11, bold: false, gap: 15 });
      }
    }
  }
  items.push({ text: 'Criado pela equipe do Ordex Estudos — ordexestudos.com', size: 9, bold: false, gap: 14, before: 16 });

  const PAGE_H = 842;
  const TOP = 790;
  const BOTTOM = 60;
  const pages = [[]];
  let y = TOP;
  for (const item of items) {
    const needed = (item.before || 0) + item.gap;
    if (y - needed < BOTTOM) {
      pages.push([]);
      y = TOP;
    }
    y -= item.before || 0;
    pages[pages.length - 1].push({ ...item, y });
    y -= item.gap;
  }

  const objects = [];
  const addObject = (content) => {
    objects.push(content);
    return objects.length; // 1-based
  };

  // 1: Catalog, 2: Pages (preenchidos depois), 3/4: fontes
  addObject('<< /Type /Catalog /Pages 2 0 R >>');
  addObject(''); // placeholder Pages
  const fontRegular = addObject('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const fontBold = addObject('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

  const pageIds = [];
  for (const pageItems of pages) {
    const streamLines = pageItems.map((item) => {
      const font = item.bold ? fontBold : fontRegular;
      return `BT /F${font} ${item.size} Tf 48 ${item.y} Td (${pdfEscape(item.text)}) Tj ET`;
    });
    const stream = streamLines.join('\n');
    const streamBuf = Buffer.from(stream, 'latin1');
    const contentId = addObject(
      Buffer.concat([
        Buffer.from(`<< /Length ${streamBuf.length} >>\nstream\n`, 'latin1'),
        streamBuf,
        Buffer.from('\nendstream', 'latin1'),
      ])
    );
    const pageId = addObject(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 ${PAGE_H}] ` +
      `/Resources << /Font << /F${fontRegular} ${fontRegular} 0 R /F${fontBold} ${fontBold} 0 R >> >> ` +
      `/Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  }
  objects[1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  const chunks = [Buffer.from('%PDF-1.4\n', 'latin1')];
  const offsets = [0];
  let length = chunks[0].length;
  objects.forEach((content, index) => {
    offsets[index + 1] = length;
    const body = Buffer.isBuffer(content) ? content : Buffer.from(content, 'latin1');
    const chunk = Buffer.concat([
      Buffer.from(`${index + 1} 0 obj\n`, 'latin1'),
      body,
      Buffer.from('\nendobj\n', 'latin1'),
    ]);
    chunks.push(chunk);
    length += chunk.length;
  });

  const xrefStart = length;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  xref += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  chunks.push(Buffer.from(xref, 'latin1'));
  return Buffer.concat(chunks);
}

module.exports = { TITLE, SUBTITLE, SECTIONS, buildPlanoPdf };
