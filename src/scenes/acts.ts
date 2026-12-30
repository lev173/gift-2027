export type ActId = 'field' | 'countdown' | 'ignition' | 'era2027' | 'core';

export interface SceneConfig {
  id: ActId;
  mode: number; // 0: field, 1: 3, 2: 2, 3: 1, 4: fireworks, 5: 2027, 6: heart
  label: string;
  hint: string;
  cinema: boolean;
  showCard: boolean;
  freq: number;
}

export const SCENES: Record<ActId, SceneConfig> = {
  field: {
    id: 'field',
    mode: 0,
    label: 'ACT I // GRAVITY FIELD',
    hint: 'Наклони iPhone или проведи пальцем — вихрь пересчитывается в GPU',
    cinema: false,
    showCard: false,
    freq: 392
  },
  countdown: {
    id: 'countdown',
    mode: 1,
    label: 'ACT II // T-MINUS 03',
    hint: 'Синхронизация обратного отсчёта…',
    cinema: true,
    showCard: false,
    freq: 440
  },
  ignition: {
    id: 'ignition',
    mode: 4,
    label: 'ACT III // SALVO',
    hint: 'Тапай по экрану — импульсы проходят через GPU и реверб',
    cinema: true,
    showCard: false,
    freq: 659.25
  },
  era2027: {
    id: 'era2027',
    mode: 5,
    label: 'ACT IV // 2027',
    hint: 'Новый цикл запущен',
    cinema: true,
    showCard: false,
    freq: 783.99
  },
  core: {
    id: 'core',
    mode: 6,
    label: 'ACT V // SIGNAL CORE',
    hint: 'Режим ядра — коснись экрана для нового залпа',
    cinema: true,
    showCard: true,
    freq: 880
  }
};