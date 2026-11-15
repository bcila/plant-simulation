import type { CSSProperties } from 'react'
import { PLANT_ORDER, PLANTS, type PlantId } from '../data/plants'
import { SeedArt } from './SeedArt'

interface Props {
  onPick: (id: PlantId) => void
}

export function SeedPicker({ onPick }: Props) {
  return (
    <div className="seed-picker">
      <div className="seed-picker__card">
        <span className="eyebrow">🌱 Hoş geldin, küçük bahçıvan!</span>
        <h1>
          Hangi tohumu <span className="hl">ekelim?</span>
        </h1>
        <p className="seed-picker__lead">
          Saksın hazır, toprağın besleyici. Bir tohum seç, birlikte büyütelim. Doğru zamanda
          sula, gerektiğinde gübrele; bitkinin yaşam döngüsünü adım adım keşfet.
        </p>

        <div className="seed-grid">
          {PLANT_ORDER.map((id) => {
            const plant = PLANTS[id]
            return (
              <button
                key={id}
                type="button"
                className="seed-card"
                style={{ '--accent': plant.accent, '--accent-soft': plant.accentSoft } as CSSProperties}
                onClick={() => onPick(id)}
              >
                <span className="seed-card__art">
                  <SeedArt id={id} />
                </span>
                <span className="seed-card__name">
                  {plant.emoji} {plant.name}
                </span>
                <span className="seed-card__desc">{plant.subtitle}</span>
                <span className="seed-card__traits">
                  {plant.traits.map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </span>
                <span className="seed-card__cta">Bu tohumu ek →</span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
