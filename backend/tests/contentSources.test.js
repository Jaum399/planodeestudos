const test = require('node:test');
const assert = require('node:assert/strict');
const {
  COURSE_SOURCES, sourcesForCourse, fetchGrounding, formatGroundingBlock, listModuleSources,
} = require('../src/services/contentSources');
const { COURSE_CATALOG } = require('../src/config/courseCatalog');

test('todo curso do catálogo tem fontes próprias separadas por módulo', () => {
  for (const area of Object.keys(COURSE_CATALOG)) {
    assert.ok(COURSE_SOURCES[area]?.length >= 3, `sem fontes: ${area}`);
  }
  assert.ok(COURSE_SOURCES.Medicina.includes('pubmed'));
  assert.ok(COURSE_SOURCES.Engenharia.includes('arxiv'));
  assert.ok(COURSE_SOURCES['ENEM & Vestibulares'].includes('enem_dev'));
  assert.ok(COURSE_SOURCES.Línguas.includes('dictionary_en'));
  assert.notDeepEqual(COURSE_SOURCES.Medicina, COURSE_SOURCES.Direito);
});

test('resolve curso e fontes a partir da área/objetivo', () => {
  assert.equal(sourcesForCourse('OAB').course.area, 'OAB');
  assert.equal(sourcesForCourse('', 'passar em engenharia').course.area, 'Engenharia');
  assert.equal(sourcesForCourse('').course.recognized, false);
});

test('sem consulta, grounding volta vazio sem lançar', async () => {
  const grounding = await fetchGrounding({ area: 'Medicina', query: '' });
  assert.equal(grounding.grounded, false);
  assert.deepEqual(grounding.sources, []);
});

test('bloco de prompt cita fontes e manda admitir falta de fonte', () => {
  const withSources = formatGroundingBlock({
    grounded: true,
    course: { area: 'Medicina' },
    sources: [{ sourceLabel: 'PubMed', title: 'Estudo X', url: 'https://pubmed.ncbi.nlm.nih.gov/1/', snippet: 'Resumo real.' }],
  });
  assert.match(withSources, /\[1\] PubMed/);
  assert.match(withSources, /cite a fonte/);
  const without = formatGroundingBlock({ grounded: false, sources: [] });
  assert.match(without, /nenhuma fonte real/);
  assert.match(without, /Não invente/);
});

test('lista de módulos cobre o catálogo inteiro', () => {
  assert.equal(listModuleSources().length, Object.keys(COURSE_CATALOG).length);
});
