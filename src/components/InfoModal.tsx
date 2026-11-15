import type { CSSProperties, MouseEvent } from 'react'
import { useEffect, useRef } from 'react'
import type { PlantDef } from '../data/plants'
import { STAGE_LABELS } from '../data/plants'

interface Props {
  plant: PlantDef
  stage: number
  type: 'stage' | 'complete'
  onClose: () => void
}

/** Kapanışta odağı pencereyi açan düğmeye geri ver. */
function useModalBehavior(onClose: () => void) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null
    const scrollY = window.scrollY
    const body = document.body
    const prevOverflow = body.style.overflow
    const prevPaddingRight = body.style.paddingRight
    const scrollbar = window.innerWidth - document.documentElement.clientWidth

    body.style.overflow = 'hidden'
    if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`
    closeRef.current?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab' || !dialogRef.current) return
      const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      )
      if (focusables.length === 0) return
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      body.style.overflow = prevOverflow
      body.style.paddingRight = prevPaddingRight
      window.scrollTo(0, scrollY)
      previousFocus?.focus?.()
    }
  }, [])

  return { dialogRef, closeRef }
}

export function InfoModal({ plant, stage, type, onClose }: Props) {
  const { dialogRef, closeRef } = useModalBehavior(onClose)

  const handleBackdrop = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) onClose()
  }

  if (type === 'complete') {
    return (
      <div
        className="modal-backdrop"
        role="presentation"
        onMouseDown={handleBackdrop}
      >
        <div
          className="modal modal--complete"
          style={{ '--accent': plant.accent } as CSSProperties}
          role="dialog"
          aria-modal="true"
          aria-labelledby="complete-title"
          ref={dialogRef}
        >
          <div className="modal__confetti" aria-hidden="true">
            <span>🌱</span>
            <span>✨</span>
            <span>🍃</span>
            <span>🎉</span>
            <span>🌼</span>
            <span>✨</span>
          </div>
          <span className="modal__emoji" aria-hidden="true">🏆</span>
          <span className="modal__badge">Yaşam döngüsü tamamlandı</span>
          <h2 id="complete-title">{plant.name} tohumdan tohuma!</h2>
          <p className="modal__text">
            {plant.name} bitkin artık tam bir yaşam döngüsünü tamamladı: tohumdan çimlendi,
            filizlendi, büyüdü, çiçek açtı ve yeni tohumlar oluşturdu. Bu döngü sayesinde
            bitkiler nesiller boyu devam eder.
          </p>
          <div className="fact-box">
            <strong>Biliyor muydun?</strong>
            <p>{plant.stages[5].fact}</p>
          </div>
          <button type="button" className="primary-button" onClick={onClose} ref={closeRef}>
            Bahçeme dön 🌿
          </button>
        </div>
      </div>
    )
  }

  const info = plant.stages[stage]

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={handleBackdrop}>
      <div
        className="modal"
        style={{ '--accent': plant.accent } as CSSProperties}
        role="dialog"
        aria-modal="true"
        aria-labelledby="stage-title"
        ref={dialogRef}
      >
        <div className="modal__top">
          <span className="modal__emoji" aria-hidden="true">{info.emoji}</span>
          <span className="modal__badge">
            {stage + 1}. aşama · {STAGE_LABELS[stage]}
          </span>
        </div>
        <h2 id="stage-title">{stage === 0 ? 'Tohum ekildi!' : `${info.name} başladı!`}</h2>
        <p className="modal__text">{info.detail}</p>
        <div className="fact-box">
          <strong>💡 Biliyor muydun?</strong>
          <p>{info.fact}</p>
        </div>
        <button type="button" className="primary-button" onClick={onClose} ref={closeRef}>
          Anladım, devam et 🌱
        </button>
      </div>
    </div>
  )
}
