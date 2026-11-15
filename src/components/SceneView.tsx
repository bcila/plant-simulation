import { useEffect, useRef } from 'react'
import { PlantScene } from '../three/PlantScene'
import type { PlantId } from '../data/plants'

interface Props {
  plantId: PlantId | null
  stage: number
  progress: number
  health: number
  rootsVisible: boolean
  careEvent: { kind: 'water' | 'fertilizer'; id: number } | null
  onReady?: (scene: PlantScene) => void
}

export function SceneView({
  plantId,
  stage,
  progress,
  health,
  rootsVisible,
  careEvent,
  onReady,
}: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<PlantScene | null>(null)
  const lastCare = useRef(0)

  useEffect(() => {
    if (!hostRef.current) return
    const scene = new PlantScene(hostRef.current)
    sceneRef.current = scene
    onReady?.(scene)
    return () => {
      scene.dispose()
      sceneRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    sceneRef.current?.setPlant(plantId, stage, progress)
  }, [plantId, stage, progress])

  useEffect(() => {
    sceneRef.current?.setHealth(health)
  }, [health])

  useEffect(() => {
    sceneRef.current?.setRootsVisible(rootsVisible)
  }, [rootsVisible])

  useEffect(() => {
    if (!careEvent || careEvent.id === lastCare.current) return
    lastCare.current = careEvent.id
    if (careEvent.kind === 'water') sceneRef.current?.water()
    else sceneRef.current?.fertilize()
  }, [careEvent])

  return <div className="scene-host" ref={hostRef} />
}
