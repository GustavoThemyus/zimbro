import i18n from 'i18next'
import { beforeAll, describe, expect, it } from 'vitest'
import ptBR from '../../i18n/pt-BR'
import en from '../../i18n/en'
import { reasonLabel } from './activity'

// every code the server writes today (FinanceService, RoutineService, TrainingService, ClosingService, ShopService, AchievementService)
const CODES = ['finance.log', 'finance.streak.7', 'finance.budget.2026-11', 'finance.goal.contribution', 'finance.goal.completed', 'finance.no-log',
  'routine.habit', 'routine.formed', 'routine.task', 'routine.week', 'routine.appointment', 'routine.chapter', 'routine.pages', 'routine.book', 'routine.streak.30', 'routine.task-overdue',
  'training.session', 'training.pr', 'training.week', 'training.streak.4', 'closing:FINANCE', 'closing-pending:ROUTINE', 'goals.step', 'goals.progress', 'goals.completed']

describe('reasonLabel', () => {
  beforeAll(async () => { await i18n.init({ lng: 'pt-BR', resources: { 'pt-BR': { translation: ptBR }, en: { translation: en } } }) })

  for (const lng of ['pt-BR', 'en']) {
    it(`never shows a raw code (${lng})`, async () => {
      await i18n.changeLanguage(lng)
      for (const c of CODES) {
        const s = reasonLabel(c, i18n.t)
        expect(s, c).not.toMatch(/^(finance|routine|training|goals|closing|activity)[.:]/)
        expect(s, c).not.toContain('activity.')
        expect(s.length, c).toBeGreaterThan(3)
      }
    })
  }

  it('reads naturally', async () => {
    await i18n.changeLanguage('pt-BR')
    expect(reasonLabel('routine.habit', i18n.t)).toBe('Hábito concluído')
    expect(reasonLabel('finance.streak.7', i18n.t)).toBe('Sequência de 7 dias no Financeiro')
    expect(reasonLabel('closing:FINANCE', i18n.t)).toBe('Fechamento do dia: Financeiro')
    expect(reasonLabel('something.new', i18n.t)).toBe('Atividade no app')
  })
})

describe('undone rewards', () => {
  beforeAll(async () => { await i18n.init({ lng: 'pt-BR', resources: { 'pt-BR': { translation: ptBR }, en: { translation: en } } }) })
  it('reads as the original reward, marked as undone', async () => {
    await i18n.changeLanguage('pt-BR')
    expect(reasonLabel('revoke:routine.habit', i18n.t)).toBe('Desfeito: Hábito concluído')
    expect(reasonLabel('revoke:achievement:HABITS_DONE:1', i18n.t)).not.toContain('revoke')
  })
})
