import { useEffect, useMemo, useRef, useState } from 'react'
import { PLANTS, STAGE_COUNT, type PlantId } from '../data/plants'

export type ModalState =
  | { type: 'stage'; stage: number }
  | { type: 'complete' }
  | null

/** Büyüme hızı çarpanı. */
export type GrowthSpeed = 1 | 2 | 3 | 4

export const GROWTH_SPEEDS: GrowthSpeed[] = [1, 2, 3, 4]

export interface GameState {
  plantId: PlantId | null
  stage: number
  progress: number
  water: number
  nutrients: number
  health: number
  speed: GrowthSpeed
  completed: boolean
  /** Bilgilendirme penceresi gösterilmiş aşamalar. */
  seenStages: number[]
  /** Yaşam döngüsü kutlaması gösterildi mi? */
  celebrated: boolean
}

export interface CareResult {
  tone: 'good' | 'warn' | 'info'
  message: string
}

const SAVE_KEY = 'plantopia.save.v1'

const STAGE_SECONDS = [24, 30, 36, 42, 48, 54]

/** Tek sulama / gübrelemede eklenen miktar. */
const CARE_AMOUNT = 20

/** Bu değerin üzerindeki toprağa bakım yapmak taşmaya yol açar. */
const CARE_LIMIT = 88

const INITIAL: GameState = {
  plantId: null,
  stage: 0,
  progress: 0,
  water: 56,
  nutrients: 52,
  health: 100,
  speed: 1,
  completed: false,
  seenStages: [],
  celebrated: false,
}

function clamp(value: number, min = 0, max = 100) {
  return Math.min(max, Math.max(min, value))
}

function loadState(): GameState {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    if (!raw) return INITIAL
    const parsed = JSON.parse(raw) as Partial<GameState>
    const plantId =
      parsed.plantId === 'bean' ||
      parsed.plantId === 'sunflower' ||
      parsed.plantId === 'tomato'
        ? parsed.plantId
        : null
    if (!plantId) return INITIAL
    return {
      plantId,
      stage: Math.min(STAGE_COUNT - 1, Math.max(0, Number(parsed.stage) || 0)),
      progress: Math.min(1, Math.max(0, Number(parsed.progress) || 0)),
      water: clamp(Number(parsed.water) || 0),
      nutrients: clamp(Number(parsed.nutrients) || 0),
      health: clamp(Number(parsed.health) || 0),
      speed:
        parsed.speed === 2 || parsed.speed === 3 || parsed.speed === 4
          ? parsed.speed
          : 1,
      completed: Boolean(parsed.completed),
      seenStages: Array.isArray(parsed.seenStages)
        ? parsed.seenStages.filter((s) => typeof s === 'number')
        : [],
      celebrated: Boolean(parsed.celebrated),
    }
  } catch {
    return INITIAL
  }
}

function saveState(state: GameState) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state))
  } catch {
    // Depolama kapalıysa oyun çalışmaya devam eder.
  }
}

/** 0 (yetersiz) → 1 (ideal) → düşük (aşırı) verim çarpanı. */
function careFactor(value: number, dry: number, idealLow: number, idealHigh: number) {
  if (value < dry) return 0.05
  if (value < idealLow) return 0.05 + ((value - dry) / (idealLow - dry)) * 0.9
  if (value <= idealHigh) return 1
  if (value <= 97) return 1 - ((value - idealHigh) / (97 - idealHigh)) * 0.75
  return 0.15
}

export function healthLabel(health: number) {
  if (health >= 82) return { label: 'Çok sağlıklı', tone: 'great' as const }
  if (health >= 60) return { label: 'İyi durumda', tone: 'good' as const }
  if (health >= 38) return { label: 'Biraz yorgun', tone: 'meh' as const }
  if (health >= 18) return { label: 'Yardım istiyor', tone: 'bad' as const }
  return { label: 'Acil bakım gerek', tone: 'critical' as const }
}

export function waterStatus(water: number) {
  if (water < 22) return { label: 'Toprak kuru', tone: 'bad' as const }
  if (water < 40) return { label: 'Biraz susamış', tone: 'meh' as const }
  if (water <= 88) return { label: 'İdeal nem', tone: 'good' as const }
  return { label: 'Fazla ıslak', tone: 'bad' as const }
}

export function nutrientStatus(nutrients: number) {
  if (nutrients < 20) return { label: 'Besin azaldı', tone: 'bad' as const }
  if (nutrients < 38) return { label: 'Az gübreli', tone: 'meh' as const }
  if (nutrients <= 88) return { label: 'İdeal besin', tone: 'good' as const }
  return { label: 'Fazla gübre', tone: 'bad' as const }
}

export function getAdvice(state: GameState): CareResult {
  if (state.completed) {
    return {
      tone: 'good',
      message:
        'Tebrikler! Bitkin tam bir yaşam döngüsünü tamamladı. Tohumlarından yeni bir bitki yetiştirebilirsin.',
    }
  }
  if (state.water > 92) {
    return {
      tone: 'warn',
      message:
        'Toprak çok ıslak. Fazla su köklerin hava almasını zorlaştırır; bir süre sulama yapma.',
    }
  }
  if (state.nutrients > 92) {
    return {
      tone: 'warn',
      message:
        'Gübre fazla olabilir. Aşırı gübre kökleri yakabilir; toprağın dinlenmesini bekle.',
    }
  }
  if (state.water < 30) {
    return {
      tone: 'warn',
      message: 'Toprak kurumaya başladı. Sulama butonuna basarak bitkine su ver.',
    }
  }
  if (state.nutrients < 30) {
    return {
      tone: 'warn',
      message:
        'Topraktaki besin azalıyor. Gübreleme yaparak bitkinin mineral ihtiyacını karşıla.',
    }
  }
  if (state.health < 45) {
    return {
      tone: 'warn',
      message:
        'Bitkin yorgun görünüyor. Su ve besini ideal aralıkta tutarsan yeniden güçlenecek.',
    }
  }
  return {
    tone: 'good',
    message:
      'Bakımın harika! Su ve besin dengede. Bitkin büyümeye devam ediyor, birazdan yeni bir aşamaya geçebilir.',
  }
}

export function usePlantopia(extraPaused = false) {
  const [state, setState] = useState<GameState>(loadState)
  const stateRef = useRef(state)

  const modal = useMemo<ModalState>(() => {
    if (!state.plantId) return null
    if (!state.seenStages.includes(state.stage)) {
      return { type: 'stage', stage: state.stage }
    }
    if (state.completed && !state.celebrated) {
      return { type: 'complete' }
    }
    return null
  }, [state.plantId, state.stage, state.seenStages, state.completed, state.celebrated])

  // Bilgi penceresi açıkken veya sekme arka plandayken zaman dursun.
  const modalOpenRef = useRef(false)
  const hiddenRef = useRef(false)
  const pausedRef = useRef(false)
  const manualPauseRef = useRef(extraPaused)

  useEffect(() => {
    stateRef.current = state
  }, [state])

  useEffect(() => {
    manualPauseRef.current = extraPaused
    pausedRef.current = modalOpenRef.current || hiddenRef.current || extraPaused
  }, [extraPaused])

  useEffect(() => {
    modalOpenRef.current = modal !== null
    pausedRef.current = modalOpenRef.current || hiddenRef.current || manualPauseRef.current
  }, [modal])

  useEffect(() => {
    const onVisibility = () => {
      hiddenRef.current = document.visibilityState !== 'visible'
      pausedRef.current =
        modalOpenRef.current || hiddenRef.current || manualPauseRef.current
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  // Oyunu tarayıcıda sakla.
  useEffect(() => {
    saveState(state)
  }, [state])

  // Büyüme, tükenme ve sağlık döngüsü.
  useEffect(() => {
    if (!state.plantId || state.completed) return
    const timer = window.setInterval(() => {
      if (pausedRef.current) return
      setState((prev) => {
        if (!prev.plantId || prev.completed) return prev

        const stage = prev.stage
        const water = clamp(prev.water - (0.09 + stage * 0.03) * prev.speed)
        const nutrients = clamp(prev.nutrients - (0.07 + stage * 0.02) * prev.speed)

        let healthDelta = 0
        if (water < 22) healthDelta -= 0.9
        else if (water > 94) healthDelta -= 0.6
        else if (water >= 40 && water <= 88) healthDelta += 0.45

        if (nutrients < 20) healthDelta -= 0.7
        else if (nutrients > 92) healthDelta -= 0.5
        else if (nutrients >= 38 && nutrients <= 88) healthDelta += 0.3

        const health = clamp(prev.health + healthDelta)

        const growth =
          (1 / STAGE_SECONDS[stage]) *
          careFactor(water, 20, 40, 88) *
          careFactor(nutrients, 18, 38, 88) *
          (0.15 + (health / 100) * 0.85) *
          prev.speed

        let progress = prev.progress + growth
        let nextStage = stage
        let completed: boolean = prev.completed

        while (progress >= 1 && nextStage < STAGE_COUNT - 1) {
          progress -= 1
          nextStage += 1
        }

        if (nextStage === STAGE_COUNT - 1 && progress >= 1) {
          progress = 1
          completed = true
        }

        return {
          ...prev,
          stage: nextStage,
          progress,
          water,
          nutrients,
          health,
          completed,
        }
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [state.plantId, state.completed])

  const dismissModal = () => {
    if (!modal) return
    if (modal.type === 'stage') {
      const stage = modal.stage
      setState((prev) =>
        prev.seenStages.includes(stage)
          ? prev
          : { ...prev, seenStages: [...prev.seenStages, stage] },
      )
    } else {
      setState((prev) => ({ ...prev, celebrated: true }))
    }
  }

  const plantSeed = (plantId: PlantId) => {
    setState({
      ...INITIAL,
      plantId,
      speed: stateRef.current.speed,
      seenStages: [],
    })
  }

  const setSpeed = (speed: GrowthSpeed) => {
    setState((prev) => ({ ...prev, speed }))
  }

  const waterPlant = (): CareResult => {
    const prev = stateRef.current
    if (!prev.plantId || prev.completed) {
      return { tone: 'info', message: 'Şu anda sulama yapılamaz.' }
    }
    if (prev.water >= CARE_LIMIT) {
      const next = { ...prev, water: clamp(prev.water + CARE_AMOUNT), health: clamp(prev.health - 5) }
      stateRef.current = next
      setState(next)
      return {
        tone: 'warn',
        message: 'Fazla su! Toprak suya doydu, kökler hava alamaz. Bir süre bekle.',
      }
    }
    const next = { ...prev, water: clamp(prev.water + CARE_AMOUNT) }
    stateRef.current = next
    setState(next)
    return { tone: 'good', message: 'Toprak nemlendi. Kökler suyu almaya başladı. 💧' }
  }

  const fertilizePlant = (): CareResult => {
    const prev = stateRef.current
    if (!prev.plantId || prev.completed) {
      return { tone: 'info', message: 'Şu anda gübreleme yapılamaz.' }
    }
    if (prev.nutrients >= CARE_LIMIT) {
      const next = {
        ...prev,
        nutrients: clamp(prev.nutrients + CARE_AMOUNT),
        health: clamp(prev.health - 5),
      }
      stateRef.current = next
      setState(next)
      return {
        tone: 'warn',
        message: 'Fazla gübre! Kökler zarar görebilir. Toprağın besin dengesi bozuldu.',
      }
    }
    const next = { ...prev, nutrients: clamp(prev.nutrients + CARE_AMOUNT) }
    stateRef.current = next
    setState(next)
    return {
      tone: 'good',
      message: 'Besin toprağa karıştı. Bitki mineralleri almaya hazır. 🌾',
    }
  }

  const resetGame = () => {
    setState(INITIAL)
    try {
      localStorage.removeItem(SAVE_KEY)
    } catch {
      // yoksay
    }
  }

  const plant = state.plantId ? PLANTS[state.plantId] : null

  return {
    state,
    plant,
    modal,
    plantSeed,
    waterPlant,
    fertilizePlant,
    setSpeed,
    dismissModal,
    resetGame,
  }
}
