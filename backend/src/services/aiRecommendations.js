const { callGemini, QualityMetrics, TIMEOUTS, parseJsonResponse } = require('./geminiService');
const { RECOMMENDATION_PROMPTS } = require('../config/aiPrompts');
const { resolveCourse, topicsForSubject, priorityTopics, subjectNames } = require('../config/courseCatalog');
const { fetchGrounding, formatGroundingBlock } = require('./contentSources');

class AIRecommendationService {
  async analyzeUserLearningPattern(userStats) {
    const metrics = new QualityMetrics('user_analysis');

    try {
      const accuracyBySubject = userStats.subjectAccuracy || {};
      const weakAreas = Object.entries(accuracyBySubject)
        .filter(([, acc]) => acc < 60)
        .sort((a, b) => a[1] - b[1])
        .slice(0, 3);

      const learningPace = this.detectLearningPace(userStats);
      const nextDifficulty = this.suggestDifficulty(userStats);

      const course = resolveCourse(userStats.area, userStats.goal);
      const recommendedTopics = this.extractTopicsFromWeakAreas(weakAreas, course);

      metrics.parseSuccess = true;
      metrics.record({ retryCount: 0 });

      return {
        weak_areas: weakAreas.map(([subject, accuracy]) => ({ subject, accuracy })),
        learning_pace: learningPace,
        next_difficulty: nextDifficulty,
        recommended_topics: recommendedTopics,
        course: { area: course.area, recognized: course.recognized, subjects: subjectNames(course) },
      };
    } catch (error) {
      metrics.record({ parseSuccess: false, error: error.message });
      throw error;
    }
  }

  detectLearningPace(userStats) {
    const avgTimePerFlashcard = (userStats.totalTimeMinutes || 0) / (userStats.totalFlashcardsReviewed || 1);
    const overallAccuracy = userStats.overallAccuracy || 0;

    if (avgTimePerFlashcard < 0.5 && overallAccuracy > 75) return 'fast';
    if (avgTimePerFlashcard > 2 || overallAccuracy < 50) return 'slow';
    return 'medium';
  }

  suggestDifficulty(userStats) {
    const overallAccuracy = userStats.overallAccuracy || 0;

    if (overallAccuracy < 40) return 'iniciante';
    if (overallAccuracy < 70) return 'intermediário';
    return 'avançado';
  }

  extractTopicsFromWeakAreas(weakAreas, course) {
    const topics = weakAreas.flatMap(([subject]) => {
      const fromCatalog = topicsForSubject(course, subject);
      return fromCatalog.length
        ? fromCatalog.slice(0, 3).map((topic) => `${subject}: ${topic}`)
        : [`Fundamentos de ${subject}`, `Prática em ${subject}`];
    });
    // Sem áreas fracas (aluno novo), recomenda os tópicos prioritários
    // do curso escolhido em vez de uma lista genérica.
    if (!topics.length && course) {
      return priorityTopics(course, 6).map((t) => `${t.subject}: ${t.topic}`);
    }
    return topics;
  }

  async suggestDecksWithAI(userAnalysis, availableDecks, userProfile) {
    const metrics = new QualityMetrics('deck_suggestion');

    try {
      const analysisJson = JSON.stringify(userAnalysis, null, 2);
      const decksJson = JSON.stringify(
        availableDecks.slice(0, 20).map(d => ({
          id: d._id,
          name: d.name,
          subject: d.subject,
          rating: d.rating || 0,
          usageCount: d.usage_count || 0,
        })),
        null,
        2
      );

      const prompt = RECOMMENDATION_PROMPTS.suggestDeck
        .replace('{{userAnalysis}}', analysisJson)
        .replace('{{deckList}}', decksJson);

      const raw = await callGemini(prompt, null, {
        timeout: TIMEOUTS.recommendation,
        temperature: 0.5, // Moderate for balanced recommendations
        topP: 0.9,
      });

      metrics.responseLength = raw.length;

      const suggestions = parseJsonResponse(raw);
      if (!Array.isArray(suggestions)) throw new Error('Invalid_suggestions_array');

      const validated = suggestions
        .filter(s => s.deck_id && typeof s.confidence === 'number')
        .sort((a, b) => b.confidence - a.confidence)
        .slice(0, 3)
        .map(s => ({
          deck_id: s.deck_id,
          reason: s.reason || 'personalized',
          confidence: Math.min(Math.max(s.confidence, 0), 1),
          justification: s.justification || '',
        }));

      if (validated.length === 0) throw new Error('No_valid_suggestions');

      metrics.parseSuccess = true;
      metrics.record({ retryCount: 0 });
      return validated;
    } catch (error) {
      metrics.record({ parseSuccess: false, error: error.message });
      return this.fallbackDeckSuggestions(userAnalysis, availableDecks);
    }
  }

  fallbackDeckSuggestions(userAnalysis, availableDecks) {
    if (!userAnalysis.weak_areas || userAnalysis.weak_areas.length === 0) {
      return availableDecks.slice(0, 3).map((d, i) => ({
        deck_id: d._id,
        reason: 'peer_favorite',
        confidence: 0.7 - i * 0.1,
        justification: 'Populares entre seus peers',
      }));
    }

    const weakSubjects = userAnalysis.weak_areas.map(w => w.subject);
    const relevant = availableDecks
      .filter(d => weakSubjects.some(s => d.subject?.toLowerCase().includes(s.toLowerCase())))
      .sort((a, b) => (b.rating || 0) - (a.rating || 0))
      .slice(0, 3);

    return relevant.map((d, i) => ({
      deck_id: d._id,
      reason: 'weak_area',
      confidence: 0.85 - i * 0.15,
      justification: `Melhora sua área fraca: ${d.subject}`,
    }));
  }

  async generateStudyStrategy(userAnalysis, userProfile) {
    const metrics = new QualityMetrics('study_strategy');

    try {
      const course = resolveCourse(userProfile?.area, userProfile?.goal);
      const focusTopic = userAnalysis.weak_areas[0]
        ? `${userAnalysis.weak_areas[0].subject} ${topicsForSubject(course, userAnalysis.weak_areas[0].subject)[0] || ''}`
        : (priorityTopics(course, 1)[0]
          ? `${priorityTopics(course, 1)[0].subject} ${priorityTopics(course, 1)[0].topic}` : course.area);
      const grounding = await fetchGrounding({
        area: userProfile?.area, goal: userProfile?.goal, query: focusTopic,
      }).catch(() => null);
      const prompt = `${formatGroundingBlock(grounding)}

Baseado na análise do aluno:
- Curso/trilha: ${course.area} (disciplinas: ${subjectNames(course).join(', ')})
- Áreas fracas: ${userAnalysis.weak_areas.map(w => `${w.subject} (${w.accuracy}%)`).join(', ') || 'nenhuma registrada ainda'}
- Ritmo de aprendizado: ${userAnalysis.learning_pace}
- Próxima dificuldade: ${userAnalysis.next_difficulty}
- Objetivo: ${userProfile.goal}
Use somente disciplinas e tópicos do curso acima; não sugira conteúdo de outras áreas.

Sugira uma estratégia de estudo personalizada com 3-4 passos concretos e prazos. Retorne SOMENTE JSON:
{
  "strategy": "título breve",
  "steps": [
    {"step": 1, "action": "ação específica", "estimated_hours": número},
    ...
  ],
  "rationale": "por que esta estratégia ajuda este aluno"
}`;

      const raw = await callGemini(prompt, null, {
        timeout: TIMEOUTS.recommendation,
        temperature: 0.6,
      });

      metrics.responseLength = raw.length;
      const parsed = parseJsonResponse(raw);

      metrics.parseSuccess = true;
      metrics.record({ retryCount: 0 });
      return { ...parsed, sources: grounding?.sources || [], grounded: Boolean(grounding?.grounded) };
    } catch (error) {
      metrics.record({ parseSuccess: false, error: error.message });
      return this.fallbackStrategy(userAnalysis, userProfile);
    }
  }

  fallbackStrategy(userAnalysis, userProfile) {
    const course = resolveCourse(userProfile?.area, userProfile?.goal);
    const weakSteps = userAnalysis.weak_areas.slice(0, 3).map((area, i) => {
      const topics = topicsForSubject(course, area.subject).slice(0, 2);
      return {
        step: i + 1,
        action: topics.length
          ? `Revisar ${area.subject} (${topics.join(' e ')}) com questões comentadas`
          : `Revisar e reforçar ${area.subject}`,
        estimated_hours: 3 + i * 2,
      };
    });
    const steps = weakSteps.length
      ? weakSteps
      : priorityTopics(course, 3).map((t, i) => ({
          step: i + 1,
          action: `Estudar ${t.subject}: ${t.topic} com teoria curta e questões`,
          estimated_hours: 3 + i * 2,
        }));
    return {
      strategy: course.recognized ? `Trilha de ${course.area}: reforço orientado` : 'Reforço de áreas fracas',
      steps,
      rationale: 'Foco nas disciplinas e tópicos que o curso do aluno realmente cobra, começando pelas mais frágeis.',
    };
  }
}

module.exports = new AIRecommendationService();
