/**
 * Fontes reais de conteúdo por módulo de curso (grounding da IA).
 *
 * Cada curso/trilha do catálogo (`config/courseCatalog.js`) tem fontes
 * públicas próprias, separadas por módulo, para a IA responder com base em
 * trechos reais recuperados — e citar — em vez de uma resposta genérica
 * única para todo mundo.
 *
 * Fontes integradas (todas públicas, sem chave obrigatória; testadas):
 * - wikipedia_pt : Wikipédia em português (MediaWiki API) — conceitos.
 * - pubmed       : PubMed E-utilities (NCBI) — literatura biomédica.
 * - europe_pmc   : Europe PMC REST — literatura biomédica com abstracts.
 * - crossref     : Crossref REST — artigos/livros acadêmicos (DOI).
 * - arxiv        : arXiv API — exatas/engenharia/computação.
 * - open_library : Open Library Search — livros de referência.
 * - enem_dev     : api.enem.dev — questões reais de provas do ENEM.
 * - dictionary_en: Free Dictionary API — vocabulário/pronúncia em inglês.
 *
 * Variáveis OPCIONAIS (só o nome; valor fica na Vercel):
 * - NCBI_API_KEY                 aumenta o limite do PubMed.
 * - CONTENT_SOURCES_CONTACT_EMAIL e-mail de contato p/ "polite pool"
 *                                 do Crossref e User-Agent das fontes.
 *
 * Falha de uma fonte nunca quebra a resposta: ela é ignorada e o
 * grounding volta com `grounded:false` quando nada foi recuperado,
 * para o prompt mandar a IA dizer que não tem fonte suficiente.
 */

const { resolveCourse } = require('../config/courseCatalog');

const TIMEOUT_MS = Number(process.env.CONTENT_SOURCES_TIMEOUT_MS || 4500);
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const CACHE_MAX = 200;
const cache = new Map();

const CONTACT = process.env.CONTENT_SOURCES_CONTACT_EMAIL || '';
const USER_AGENT = `OrdexEstudos/1.0 (https://www.ordexestudos.com/suporte${CONTACT ? `; ${CONTACT}` : ''})`;

/** Fontes por módulo de curso. Chave = área do catálogo de cursos. */
const COURSE_SOURCES = {
  Medicina: ['pubmed', 'europe_pmc', 'wikipedia_pt'],
  'Residência Médica': ['pubmed', 'europe_pmc', 'wikipedia_pt'],
  Revalida: ['pubmed', 'europe_pmc', 'wikipedia_pt'],
  Direito: ['wikipedia_pt', 'crossref', 'open_library'],
  OAB: ['wikipedia_pt', 'crossref', 'open_library'],
  Magistratura: ['wikipedia_pt', 'crossref', 'open_library'],
  'ENEM & Vestibulares': ['enem_dev', 'wikipedia_pt', 'open_library'],
  'Concursos Públicos': ['wikipedia_pt', 'crossref', 'open_library'],
  Militares: ['wikipedia_pt', 'arxiv', 'open_library'],
  Engenharia: ['arxiv', 'crossref', 'wikipedia_pt', 'open_library'],
  'Pós-Graduação': ['crossref', 'arxiv', 'europe_pmc', 'wikipedia_pt'],
  Línguas: ['dictionary_en', 'wikipedia_pt', 'open_library'],
  Faculdade: ['wikipedia_pt', 'crossref', 'open_library'],
};

const SOURCE_LABELS = {
  wikipedia_pt: 'Wikipédia (pt)',
  pubmed: 'PubMed',
  europe_pmc: 'Europe PMC',
  crossref: 'Crossref',
  arxiv: 'arXiv',
  open_library: 'Open Library',
  enem_dev: 'Questões reais do ENEM (api.enem.dev)',
  dictionary_en: 'Free Dictionary API (inglês)',
};

function sourcesForCourse(area, goal) {
  const course = resolveCourse(area, goal);
  return {
    course,
    sourceIds: COURSE_SOURCES[course.area] || COURSE_SOURCES.Faculdade,
  };
}

function stripHtml(value) {
  return String(value || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function clip(value, max = 700) {
  const text = stripHtml(value);
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

async function fetchJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchText(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': USER_AGENT },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

const enc = encodeURIComponent;

/* ------------------------- adaptadores por fonte ------------------------- */
/* Cada adaptador retorna [{title, url, snippet, year?}] ou lança erro.    */

async function wikipediaPt(query, limit) {
  const search = await fetchJson(
    `https://pt.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=${limit}&srsearch=${enc(query)}`,
  );
  const hits = search?.query?.search || [];
  if (!hits.length) return [];
  const titles = hits.map((h) => h.title).join('|');
  const extracts = await fetchJson(
    `https://pt.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exintro=1&format=json&titles=${enc(titles)}`,
  );
  const pages = Object.values(extracts?.query?.pages || {});
  return pages
    .filter((p) => p.extract)
    .map((p) => ({
      title: p.title,
      url: `https://pt.wikipedia.org/wiki/${enc(p.title.replace(/ /g, '_'))}`,
      snippet: clip(p.extract),
    }));
}

async function pubmed(query, limit) {
  const key = process.env.NCBI_API_KEY ? `&api_key=${enc(process.env.NCBI_API_KEY)}` : '';
  const found = await fetchJson(
    `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&retmode=json&retmax=${limit}&sort=relevance&term=${enc(query)}${key}`,
  );
  const ids = found?.esearchresult?.idlist || [];
  if (!ids.length) return [];
  const summary = await fetchJson(
    `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=${ids.join(',')}${key}`,
  );
  return ids
    .map((id) => summary?.result?.[id])
    .filter(Boolean)
    .map((item) => ({
      title: clip(item.title, 300),
      url: `https://pubmed.ncbi.nlm.nih.gov/${item.uid}/`,
      snippet: clip(
        `${item.fulljournalname || item.source || ''} (${item.pubdate || ''}). ` +
          `Autores: ${(item.authors || []).slice(0, 3).map((a) => a.name).join(', ')}.`,
        400,
      ),
      year: Number(String(item.pubdate || '').slice(0, 4)) || undefined,
    }));
}

async function europePmc(query, limit) {
  const data = await fetchJson(
    `https://www.ebi.ac.uk/europepmc/webservices/rest/search?format=json&pageSize=${limit}&resultType=core&query=${enc(query)}`,
  );
  return (data?.resultList?.result || []).map((item) => ({
    title: clip(item.title, 300),
    url: item.doi
      ? `https://doi.org/${item.doi}`
      : `https://europepmc.org/article/${item.source || 'MED'}/${item.id}`,
    snippet: clip(item.abstractText || `${item.journalInfo?.journal?.title || ''} (${item.pubYear || ''})`),
    year: Number(item.pubYear) || undefined,
  }));
}

async function crossref(query, limit) {
  const mailto = CONTACT ? `&mailto=${enc(CONTACT)}` : '';
  const data = await fetchJson(
    `https://api.crossref.org/works?rows=${limit}&select=title,DOI,abstract,published,container-title&query=${enc(query)}${mailto}`,
  );
  return (data?.message?.items || [])
    .filter((item) => item.title?.[0])
    .map((item) => ({
      title: clip(item.title[0], 300),
      url: item.DOI ? `https://doi.org/${item.DOI}` : '',
      snippet: clip(
        item.abstract ||
          `${item['container-title']?.[0] || 'Publicação acadêmica'} (${item.published?.['date-parts']?.[0]?.[0] || ''}).`,
      ),
      year: item.published?.['date-parts']?.[0]?.[0] || undefined,
    }));
}

async function arxiv(query, limit) {
  const xml = await fetchText(
    `https://export.arxiv.org/api/query?search_query=all:${enc(query)}&start=0&max_results=${limit}&sortBy=relevance`,
  );
  const entries = xml.split('<entry>').slice(1);
  return entries.map((entry) => {
    const pick = (tag) => {
      const match = entry.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
      return match ? clip(match[1], tag === 'summary' ? 700 : 300) : '';
    };
    const id = pick('id');
    return {
      title: pick('title'),
      url: id,
      snippet: pick('summary'),
      year: Number(pick('published').slice(0, 4)) || undefined,
    };
  }).filter((item) => item.title);
}

async function openLibrary(query, limit) {
  const data = await fetchJson(
    `https://openlibrary.org/search.json?limit=${limit}&fields=title,author_name,first_publish_year,key&q=${enc(query)}`,
  );
  return (data?.docs || []).map((doc) => ({
    title: clip(doc.title, 300),
    url: doc.key ? `https://openlibrary.org${doc.key}` : '',
    snippet: clip(
      `Livro de referência${doc.author_name?.length ? ` de ${doc.author_name.slice(0, 3).join(', ')}` : ''}` +
        `${doc.first_publish_year ? ` (${doc.first_publish_year})` : ''}.`,
      400,
    ),
    year: doc.first_publish_year || undefined,
  }));
}

async function enemDev(query, limit) {
  // Questões reais do ENEM mais recente disponível na API pública.
  const exams = await fetchJson('https://api.enem.dev/v1/exams');
  const latest = Array.isArray(exams) && exams.length
    ? Math.max(...exams.map((e) => e.year).filter(Boolean))
    : 2023;
  const data = await fetchJson(
    `https://api.enem.dev/v1/exams/${latest}/questions?limit=20&offset=0`,
  );
  const questions = data?.questions || [];
  const terms = query.toLowerCase().split(/\s+/).filter((t) => t.length > 3);
  const scored = questions
    .map((q) => {
      const haystack = `${q.discipline || ''} ${q.context || ''} ${q.alternativesIntroduction || ''}`.toLowerCase();
      return { q, score: terms.filter((t) => haystack.includes(t)).length };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
  return scored.map(({ q }) => ({
    title: `${q.title || 'Questão do ENEM'} (${q.discipline || 'ENEM'})`,
    url: 'https://enem.dev',
    snippet: clip(`${q.context || ''} ${q.alternativesIntroduction || ''}`),
    year: q.year || latest,
  }));
}

async function dictionaryEn(query, limit) {
  const word = String(query || '').trim().split(/\s+/).filter(Boolean).pop() || '';
  if (!word) return [];
  const data = await fetchJson(
    `https://api.dictionaryapi.dev/api/v2/entries/en/${enc(word.toLowerCase())}`,
  );
  if (!Array.isArray(data)) return [];
  return data.slice(0, limit).map((entry) => {
    const meaning = entry.meanings?.[0];
    const definition = meaning?.definitions?.[0];
    return {
      title: `${entry.word}${entry.phonetic ? ` ${entry.phonetic}` : ''}`,
      url: entry.sourceUrls?.[0] || `https://en.wiktionary.org/wiki/${enc(entry.word)}`,
      snippet: clip(
        `${meaning?.partOfSpeech || ''}: ${definition?.definition || ''}` +
          `${definition?.example ? ` Exemplo: "${definition.example}"` : ''}`,
        500,
      ),
    };
  });
}

const ADAPTERS = {
  wikipedia_pt: wikipediaPt,
  pubmed,
  europe_pmc: europePmc,
  crossref,
  arxiv,
  open_library: openLibrary,
  enem_dev: enemDev,
  dictionary_en: dictionaryEn,
};

/**
 * Busca trechos reais nas fontes do módulo do curso.
 * Nunca lança: fonte que falha é ignorada (registrada em `failedSources`).
 */
async function fetchGrounding({ area, goal, query, subject, limitPerSource = 2, maxSources = 6 } = {}) {
  const { course, sourceIds } = sourcesForCourse(area, goal);
  const effectiveQuery = [subject, query].filter(Boolean).join(' ').trim().slice(0, 220);
  const base = {
    course: { area: course.area, recognized: course.recognized },
    query: effectiveQuery,
    moduleSources: sourceIds.map((id) => ({ id, label: SOURCE_LABELS[id] })),
    sources: [],
    failedSources: [],
    grounded: false,
  };
  if (!effectiveQuery) return base;

  const cacheKey = `${course.area}|${effectiveQuery.toLowerCase()}|${limitPerSource}`;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.value;

  const settled = await Promise.allSettled(
    sourceIds.map(async (id) => {
      const items = await ADAPTERS[id](effectiveQuery, limitPerSource);
      return items.map((item) => ({ ...item, source: id, sourceLabel: SOURCE_LABELS[id] }));
    }),
  );

  const sources = [];
  settled.forEach((result, index) => {
    if (result.status === 'fulfilled') sources.push(...result.value);
    else base.failedSources.push(sourceIds[index]);
  });

  base.sources = sources.filter((s) => s.title && s.snippet).slice(0, maxSources);
  base.grounded = base.sources.length > 0;

  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
  cache.set(cacheKey, { at: Date.now(), value: base });
  return base;
}

/** Bloco de prompt com os trechos reais + regra de citação/honestidade. */
function formatGroundingBlock(grounding) {
  if (!grounding?.grounded) {
    return [
      'FONTES: nenhuma fonte real foi recuperada para esta pergunta.',
      'Se a pergunta exigir fato específico (valor, artigo de lei, critério, data),',
      'diga claramente que não tem fonte suficiente para confirmar e sugira onde',
      'conferir (material do curso, lei seca, diretriz oficial). Não invente',
      'números, artigos ou referências.',
    ].join(' ');
  }
  const lines = grounding.sources.map(
    (s, i) => `[${i + 1}] ${s.sourceLabel} — ${s.title}${s.year ? ` (${s.year})` : ''}: ${s.snippet} (${s.url})`,
  );
  return [
    `FONTES REAIS DO MÓDULO ${grounding.course.area} (use como base factual):`,
    ...lines,
    'REGRAS: baseie os fatos nestes trechos; cite a fonte no formato [n] ao',
    'afirmar algo que veio deles; se os trechos não cobrirem a pergunta, diga',
    'que a fonte recuperada não é suficiente em vez de inventar. Adapte a',
    'explicação ao curso do aluno — nada de resposta genérica igual para todos.',
  ].join('\n');
}

/** Lista pública dos módulos e suas fontes (para UI/documentação). */
function listModuleSources() {
  return Object.entries(COURSE_SOURCES).map(([area, ids]) => ({
    area,
    sources: ids.map((id) => ({ id, label: SOURCE_LABELS[id] })),
  }));
}

module.exports = {
  COURSE_SOURCES,
  SOURCE_LABELS,
  sourcesForCourse,
  fetchGrounding,
  formatGroundingBlock,
  listModuleSources,
};
