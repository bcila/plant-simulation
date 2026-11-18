import type { CSSProperties } from 'react'
import { useRef, useState } from 'react'
import './App.css'
import { SeedPicker } from './components/SeedPicker'
import { InfoModal } from './components/InfoModal'
import { SceneView } from './components/SceneView'
import type { PlantScene } from './three/PlantScene'
import {
  getAdvice,
  GROWTH_SPEEDS,
  healthLabel,
  nutrientStatus,
  usePlantopia,
  waterStatus,
  type CareResult,
} from './game/usePlantopia'
import { STAGE_COUNT, type PlantId } from './data/plants'

function Meter({
  value,
  label,
  icon,
  status,
  tone,
  accent,
}: {
  value: number
  label: string
  icon: string
  status: string
  tone: string
  accent: string
}) {
  return (
    <div className={`meter meter--${tone}`}>
      <div className="meter__head">
        <span className="meter__label">
          <span aria-hidden="true">{icon}</span> {label}
        </span>
        <span className="meter__value">{Math.round(value)}%</span>
      </div>
      <div
        className="meter__track"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(value)}
        aria-valuetext={`${label}: %${Math.round(value)} — ${status}`}
      >
        <div
          className="meter__fill"
          style={{ width: `${value}%`, background: accent }}
        />
      </div>
      <span className={`meter__status status--${tone}`}>{status}</span>
    </div>
  )
}

function App() {
  const [manualStage, setManualStage] = useState<number | null>(null)
  const [rootsVisible, setRootsVisible] = useState(false)
  const [careEvent, setCareEvent] = useState<{ kind: 'water' | 'fertilizer'; id: number } | null>(null)
  const [note, setNote] = useState<CareResult | null>(null)
  const sceneRef = useRef<PlantScene | null>(null)

  const {
    state,
    plant,
    modal,
    plantSeed,
    waterPlant,
    fertilizePlant,
    setSpeed,
    dismissModal,
    resetGame,
  } = usePlantopia(manualStage !== null)

  const advice = getAdvice(state)
  const waterInfo = waterStatus(state.water)
  const nutrientInfo = nutrientStatus(state.nutrients)
  const healthInfo = healthLabel(state.health)

  const currentStage = plant?.stages[state.stage] ?? null

  const caret = (kind: 'water' | 'fertilizer') => {
    if (state.completed) return
    const result = kind === 'water' ? waterPlant() : fertilizePlant()
    setNote(result)
    setCareEvent({ kind, id: Date.now() })
    window.setTimeout(() => setCareEvent(null), 2500)
  }

  const pickSeed = (id: PlantId) => {
    plantSeed(id)
    setNote(null)
    setRootsVisible(false)
    setManualStage(null)
  }

  const handleReset = () => {
    if (state.plantId && !window.confirm('Bitkini ve tüm ilerlemeni silmek istediğinden emin misin?')) {
      return
    }
    resetGame()
    setNote(null)
    setRootsVisible(false)
    setManualStage(null)
  }

  if (!plant || !state.plantId) {
    return (
      <div className="app app--start">
        <div className="sky-blobs" aria-hidden="true" />
        <header className="topbar topbar--start">
          <div className="brand">
            <span className="brand__mark">🌿</span>
            <span className="brand__text">
              Plantopia
              <small>Bitki yaşam döngüsü atölyesi</small>
            </span>
          </div>
        </header>
        <SeedPicker onPick={pickSeed} />
        <footer className="start-footer">
          Sürükle & döndür · Doğru zamanda sula · Gerektiğinde gübrele
        </footer>
      </div>
    )
  }

  const accentStyle = {
    '--accent': plant.accent,
    '--accent-soft': plant.accentSoft,
  } as CSSProperties

  return (
    <div className="app" style={accentStyle}>
      <div className="sky-blobs" aria-hidden="true" />

      <header className="topbar">
        <div className="brand">
          <span className="brand__mark">🌿</span>
          <span className="brand__text">
            Plantopia
            <small>Bitki yaşam döngüsü atölyesi</small>
          </span>
        </div>

        <div className="plant-chip">
          <span className="plant-chip__emoji" aria-hidden="true">
            {plant.emoji}
          </span>
          <span className="plant-chip__text">
            <strong>{plant.name}</strong>
            <small>
              {currentStage?.emoji} {currentStage?.name}
            </small>
          </span>
          <span className="plant-chip__percent">
            {Math.round(
              ((state.stage + (state.completed ? 1 : state.progress)) / STAGE_COUNT) * 100,
            )}
            %
          </span>
        </div>

        <button type="button" className="ghost-button" onClick={handleReset}>
          ↺ Yeni tohum
        </button>
      </header>

      <main className="board">
        <section className="stage-area">
          <div className="scene-shell">
            <SceneView
              plantId={state.plantId}
              stage={state.stage}
              progress={state.progress}
              health={state.health}
              rootsVisible={rootsVisible}
              careEvent={careEvent}
              onReady={(scene) => {
                sceneRef.current = scene
              }}
            />

            <div className="scene-float scene-float--tl">
              <div className="scene-tools">
                <span className="stage-pill">
                  <span className="stage-pill__full">
                    Aşama {state.stage + 1}/{STAGE_COUNT} · {currentStage?.name}
                  </span>
                  <span className="stage-pill__short">
                    Aşama {state.stage + 1}/{STAGE_COUNT}
                  </span>
                </span>
                <button
                  type="button"
                  className="root-toggle view-reset"
                  onClick={() => sceneRef.current?.resetView()}
                  title="Kamerayı başlangıç açısına döndür"
                >
                  <span aria-hidden="true">🧭</span>
                  <span className="view-reset__label">Sıfırla</span>
                </button>
              </div>
            </div>

            <div className="scene-float scene-float--tr">
              <button
                type="button"
                className={`root-toggle ${rootsVisible ? 'is-active' : ''}`}
                onClick={() => setRootsVisible((v) => !v)}
                aria-pressed={rootsVisible}
                title={rootsVisible ? 'Kökleri gizle' : 'Kökleri göster'}
              >
                <span aria-hidden="true">🌰</span>
                <span className="root-toggle__label">
                  {rootsVisible ? 'Kökler görünür' : 'Kökleri gör'}
                </span>
              </button>
            </div>

            <div className="scene-float scene-float--bl">
              <span className="drag-hint">
                <span aria-hidden="true">🖱️</span> Sürükle: döndür · Tekerlek/pinç: yakınlaştır
              </span>
            </div>

            <div
              className="stage-progress"
              role="progressbar"
              aria-label="Aşama ilerlemesi"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(
                Math.min(100, ((state.stage + state.progress) / STAGE_COUNT) * 100),
              )}
            >
              <div className="stage-progress__bar">
                <div
                  className="stage-progress__fill"
                  style={{ width: `${Math.min(100, (state.stage + state.progress) / STAGE_COUNT * 100)}%` }}
                />
              </div>
              <span className="stage-progress__label">
                {state.completed
                  ? 'Yaşam döngüsü tamamlandı 🎉'
                  : `Bir sonraki aşamaya %${Math.round(state.progress * 100)}`}
              </span>
            </div>
          </div>

          <ol className="stage-rail" aria-label="Gelişim aşamaları">
            {plant.stages.map((stage, index) => {
              const reached = index <= state.stage
              const current = index === state.stage
              return (
                <li key={stage.name}>
                  <button
                    type="button"
                    className={`stage-step ${current ? 'is-current' : ''} ${reached ? 'is-reached' : ''}`}
                    onClick={() => reached && setManualStage(index)}
                    disabled={!reached}
                    aria-current={current ? 'step' : undefined}
                    title={reached ? `${stage.name} bilgisini aç` : 'Henüz ulaşılmadı'}
                  >
                    <span className="stage-step__dot">{reached ? stage.emoji : '•'}</span>
                    <span className="stage-step__name">{stage.name}</span>
                  </button>
                </li>
              )
            })}
          </ol>
        </section>

        <aside className="panel">
          <div className="card card--care">
            <div className="care-head">
              <div>
                <span className="eyebrow">Şu anki aşama</span>
                <h2>
                  {currentStage?.emoji} {currentStage?.name}
                </h2>
                <p className="care-head__short">{currentStage?.short}</p>
              </div>
              <div
                className={`health-ring health-ring--${healthInfo.tone}`}
                role="img"
                aria-label={`Sağlık: %${Math.round(state.health)} — ${healthInfo.label}`}
              >
                <svg viewBox="0 0 40 40" aria-hidden="true">
                  <circle cx="20" cy="20" r="16" className="health-ring__track" />
                  <circle
                    cx="20"
                    cy="20"
                    r="16"
                    className="health-ring__value"
                    style={{ strokeDasharray: `${(state.health / 100) * 100.5} 200` }}
                  />
                </svg>
                <span>{Math.round(state.health)}</span>
              </div>
            </div>

            <div className="health-line">
              <span className={`dot dot--${healthInfo.tone}`} />
              Sağlık: <strong>{healthInfo.label}</strong>
            </div>

            <div className="meters">
              <Meter
                value={state.water}
                label="Su"
                icon="💧"
                status={waterInfo.label}
                tone={waterInfo.tone}
                accent="linear-gradient(90deg,#63c7f0,#3aa4df)"
              />
              <Meter
                value={state.nutrients}
                label="Besin"
                icon="🌾"
                status={nutrientInfo.label}
                tone={nutrientInfo.tone}
                accent="linear-gradient(90deg,#e0b25f,#c98a3a)"
              />
            </div>

            <div className="speed-control">
              <div className="speed-control__head">
                <span className="eyebrow">Büyüme hızı</span>
                <span className="speed-control__value">
                  {state.speed === 1 ? 'Normal' : `${state.speed}× hızlı`}
                </span>
              </div>
              <div className="speed-options" role="group" aria-label="Büyüme hızı">
                {GROWTH_SPEEDS.map((speed) => (
                  <button
                    key={speed}
                    type="button"
                    className={`speed-option ${state.speed === speed ? 'is-active' : ''}`}
                    onClick={() => setSpeed(speed)}
                    aria-pressed={state.speed === speed}
                    title={
                      speed === 1
                        ? 'Normal büyüme hızı'
                        : `Bitki ${speed} kat daha hızlı büyüsün`
                    }
                  >
                    {speed}×
                  </button>
                ))}
              </div>
              <p className="speed-control__hint">
                Hız arttıkça bitki daha çok su ve besin tüketir; bakımı ona göre ayarla.
              </p>
            </div>

            <div className="care-actions">
              <button
                type="button"
                className="care-button care-button--water"
                onClick={() => caret('water')}
                disabled={state.completed}
              >
                <span className="care-button__icon" aria-hidden="true">💧</span>
                <span>
                  <strong>Sula</strong>
                  <small>{state.completed ? 'Döngü tamamlandı' : 'Toprağa su ver'}</small>
                </span>
              </button>
              <button
                type="button"
                className="care-button care-button--fertilize"
                onClick={() => caret('fertilizer')}
                disabled={state.completed}
              >
                <span className="care-button__icon" aria-hidden="true">🌾</span>
                <span>
                  <strong>Gübrele</strong>
                  <small>{state.completed ? 'Döngü tamamlandı' : 'Besin ekle'}</small>
                </span>
              </button>
            </div>

            <div className={`note note--${note?.tone ?? advice.tone}`} aria-live="polite">
              {note ? note.message : advice.message}
            </div>
          </div>

          <div className="card card--science">
            <div className="science-head">
              <span className="science-icon" aria-hidden="true">🔬</span>
              <div>
                <span className="eyebrow">Bilimsel bilgi</span>
                <h3>{currentStage?.name} aşamasında neler oluyor?</h3>
              </div>
            </div>
            <p className="science-text">{currentStage?.detail}</p>
            <button type="button" className="link-button" onClick={() => setManualStage(state.stage)}>
              Bu aşamayı detaylı oku →
            </button>
            <div className="cycle-mini">
              {plant.stages.map((stage, index) => (
                <span
                  key={stage.name}
                  className={`cycle-mini__item ${index === state.stage ? 'is-current' : ''} ${
                    index < state.stage ? 'is-done' : ''
                  }`}
                  title={stage.name}
                >
                  {stage.emoji}
                </span>
              ))}
            </div>
          </div>

          <div className="card card--tip">
            <span className="tip-emoji" aria-hidden="true">🌤️</span>
            <div>
              <strong>Doğru bakımın sırrı</strong>
              <p>
                Su ve besin göstergeleri yeşil bölgede kaldığında bitkin en hızlı şekilde büyür.
                Aşırı sulama da, aşırı gübre de köklere zarar verir.
              </p>
            </div>
          </div>
        </aside>
      </main>

      {modal && manualStage === null ? (
        <InfoModal
          plant={plant}
          stage={modal.type === 'stage' ? modal.stage : state.stage}
          type={modal.type}
          onClose={dismissModal}
        />
      ) : null}

      {manualStage !== null ? (
        <InfoModal
          plant={plant}
          stage={manualStage}
          type="stage"
          onClose={() => setManualStage(null)}
        />
      ) : null}
    </div>
  )
}

export default App
