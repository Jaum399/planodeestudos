import { describe, expect, it } from 'vitest';
import {
  buildWeeklyPlanSuggestions,
  getCourseProfile,
  getCourseTopics,
  hasRecognizedCourse,
} from '../src/utils/courseProfiles';

describe('courseProfiles', () => {
  it('resolve trilhas específicas antes das áreas gerais', () => {
    expect(getCourseProfile('Residência Médica').area).toBe('Residência Médica');
    expect(getCourseProfile('OAB').area).toBe('OAB');
    expect(getCourseProfile('Magistratura').area).toBe('Magistratura');
    expect(getCourseProfile('Revalida').area).toBe('Revalida');
  });

  it('cobre todas as áreas oferecidas no cadastro', () => {
    const areas = [
      'Faculdade', 'Residência Médica', 'OAB', 'ENEM & Vestibulares',
      'Concursos Públicos', 'Revalida', 'Pós-Graduação', 'Militares',
      'Línguas', 'Magistratura', 'Engenharia', 'Direito', 'Medicina',
    ];
    for (const area of areas) {
      const profile = getCourseProfile(area);
      expect(profile.area).toBe(area);
      expect(profile.subjects.length).toBeGreaterThan(0);
      expect(profile.curriculum.every((s) => s.topics.length > 0)).toBe(true);
      expect(profile.studyCycle.length).toBeGreaterThan(0);
    }
  });

  it('infere o curso pelo objetivo quando a área está vazia', () => {
    expect(getCourseProfile('', 'passar no ENEM').area).toBe('ENEM & Vestibulares');
    expect(hasRecognizedCourse('', 'passar no ENEM')).toBe(true);
  });

  it('usa fallback seguro sem curso definido', () => {
    expect(hasRecognizedCourse('', '')).toBe(false);
    expect(getCourseProfile('', '').subjects.length).toBeGreaterThan(0);
  });

  it('tópicos prioritários vêm das disciplinas do curso', () => {
    const topics = getCourseTopics('OAB', '', 3);
    expect(topics[0]).toContain('Ética Profissional');
  });

  it('semana sugerida distribui minutos pelas disciplinas do curso', () => {
    const plan = buildWeeklyPlanSuggestions('ENEM & Vestibulares', '', 12);
    expect(plan.length).toBeGreaterThan(0);
    expect(plan.every((item) => item.minutes >= 25)).toBe(true);
    expect(plan.map((item) => item.subject)).toContain('Matemática');
  });
});
