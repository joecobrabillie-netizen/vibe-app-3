import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeQuestProgress,
  normalizeQuestDetails,
  resolveEffectiveQuestStatus,
  SIDEQUEST_DIFFICULTY_META,
  validateCreateSidequestInput,
} from './sidequests.ts';
import { EXTREME_QUEST_XP, getQuestXpByDifficulty, getQuestXpReward } from './vibeRules.ts';
import { validateRealXpEventPayload } from './progression.ts';
import type { Quest } from '../types/vibe.ts';

test('supports all 4 SIDEQUEST difficulty XP rewards', () => {
  assert.equal(getQuestXpByDifficulty('easy'), 5);
  assert.equal(getQuestXpByDifficulty('medium'), 25);
  assert.equal(getQuestXpByDifficulty('hard'), 25);
  assert.equal(getQuestXpByDifficulty('extreme'), EXTREME_QUEST_XP);
  assert.equal(getQuestXpReward('daily', 'extreme'), 50);
  assert.equal(SIDEQUEST_DIFFICULTY_META.extreme.labelFr, 'Extrême');
});

test('validates extreme quest XP payload in progression rules', () => {
  const valid = validateRealXpEventPayload({
    actionType: 'quest_completed',
    sourceId: 'quest_extreme_1',
    labelFr: 'Sprint créatif 72h',
    labelEn: '72h Creative Sprint',
    xpAmount: 50,
    questMeta: {
      scope: 'global',
      difficulty: 'extreme',
      category: 'Création',
    },
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.value.xpAmount, 50);
    assert.equal(valid.value.questMeta?.difficulty, 'extreme');
  }
});

test('resolves all 4 statuses: Disponible, En cours, Terminée, Expirée', () => {
  const future = '2099-01-01T00:00:00.000Z';
  const past = '2020-01-01T00:00:00.000Z';
  const nowMs = Date.parse('2026-12-12T12:00:00.000Z');

  assert.equal(resolveEffectiveQuestStatus({ userStatus: 'open', expiresAt: future, nowMs }), 'available');
  assert.equal(resolveEffectiveQuestStatus({ userStatus: 'joined', expiresAt: future, nowMs }), 'in_progress');
  assert.equal(resolveEffectiveQuestStatus({ userStatus: 'completed', expiresAt: past, nowMs }), 'completed');
  assert.equal(resolveEffectiveQuestStatus({ userStatus: 'open', expiresAt: past, nowMs }), 'expired');
  assert.equal(resolveEffectiveQuestStatus({ userStatus: 'joined', expiresAt: past, nowMs }), 'expired');
});

test('computes measurable objective progress bar percentage accurately', () => {
  const step0 = computeQuestProgress({ status: 'in_progress', currentStep: 0, targetSteps: 3 });
  assert.deepEqual(step0, { current: 0, target: 3, percent: 0, isReadyToComplete: false });

  const step2 = computeQuestProgress({ status: 'in_progress', currentStep: 2, targetSteps: 3 });
  assert.deepEqual(step2, { current: 2, target: 3, percent: 67, isReadyToComplete: false });

  const step3 = computeQuestProgress({ status: 'in_progress', currentStep: 3, targetSteps: 3 });
  assert.deepEqual(step3, { current: 3, target: 3, percent: 100, isReadyToComplete: true });

  const done = computeQuestProgress({ status: 'completed', currentStep: 1, targetSteps: 3 });
  assert.deepEqual(done, { current: 3, target: 3, percent: 100, isReadyToComplete: false });
});

test('normalizes full 9-field quest details and mission conditions', () => {
  const sample: Quest = {
    id: 'quest_test_1',
    title: { fr: 'Défi photo nocturne', en: 'Night photo quest' },
    description: { fr: 'Prends 3 clichés nocturnes.', en: 'Take 3 night shots.' },
    detailedDescription: {
      fr: 'Sors après le coucher du soleil et capture 3 ambiances urbaines.',
      en: 'Go out after sunset and capture 3 urban scenes.',
    },
    scope: 'weekly',
    difficulty: 'extreme',
    xpReward: 50,
    creatorId: 'user_sora',
    participantsCount: 12,
    category: 'Photo & Cinéma',
    deadlineLabel: { fr: '7 jours', en: '7 days' },
    durationLabel: { fr: '7 jours', en: '7 days' },
    expiresAt: '2099-01-01T00:00:00.000Z',
    objectiveLabel: { fr: '3 clichés nocturnes publiés', en: '3 night shots published' },
    targetSteps: 3,
    conditions: [
      { fr: 'Rejoindre la quête.', en: 'Join the quest.' },
      { fr: 'Prendre 3 photos en lumière faible.', en: 'Capture 3 low-light photos.' },
      { fr: 'Partager sans filtre externe.', en: 'Share without external links.' },
    ],
  };

  const normalized = normalizeQuestDetails(sample, {
    userStatus: 'joined',
    currentStep: 2,
    locale: 'fr',
    nowMs: Date.parse('2026-12-12T12:00:00.000Z'),
  });

  assert.equal(normalized.difficultyMeta.labelFr, 'Extrême');
  assert.equal(normalized.statusMeta.labelFr, 'En cours');
  assert.equal(normalized.progress.current, 2);
  assert.equal(normalized.progress.target, 3);
  assert.equal(normalized.conditions.length, 3);
  assert.equal(normalized.conditions[0].satisfied, true);
  assert.equal(normalized.conditions[1].satisfied, true);
  assert.equal(normalized.conditions[2].satisfied, false);
});

test('validates custom quest creation input and rejects unsafe contact info', () => {
  const ok = validateCreateSidequestInput({
    title: 'Atelier Synthé Nocturne',
    description: 'Compose une boucle de 30 secondes avec un ami ce week-end.',
    detailedDescription: 'Prends 2 pistes de synthé et assemblez-les dans le studio.',
    scope: 'weekly',
    difficulty: 'extreme',
    category: 'Musique & Prod',
    durationPreset: '7d',
    objectiveLabel: '2 boucles audio assemblées',
    targetSteps: 2,
    conditions: ['Rejoindre la mission', 'Enregistrer 2 boucles audio'],
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.sanitized.xpReward, 50);
    assert.equal(ok.sanitized.targetSteps, 2);
  }

  const unsafe = validateCreateSidequestInput({
    title: 'Défi contact externe',
    description: 'Écris-moi sur test@example.com pour participer.',
    scope: 'daily',
    difficulty: 'easy',
    category: 'Culture',
    objectiveLabel: '1 message',
    targetSteps: 1,
    conditions: ['Envoyer un mail'],
  });
  assert.equal(unsafe.ok, false);
  if (!unsafe.ok) {
    assert.equal(unsafe.errorKey, 'unsafeContactInfo');
  }
});
