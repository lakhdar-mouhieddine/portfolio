import { useEffect, useRef } from 'react'
import { createLilyScene } from '../lily/lilyEngine'

// Hand-picked seed for the first bouquet; "re-bloom" grows random ones.
const DEFAULT_SEED = 7

export default function LilyBackground() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const scene = createLilyScene(canvas, { seed: DEFAULT_SEED, reducedMotion })
    const rebloom = () => scene.rebloom((Math.random() * 2 ** 31) | 0)
    window.addEventListener('lily:rebloom', rebloom)
    return () => {
      window.removeEventListener('lily:rebloom', rebloom)
      scene.destroy()
    }
  }, [])

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 w-full h-full z-0 pointer-events-none"
      />
      {/* darkens the middle of the screen so the text stays readable over the flowers */}
      <div aria-hidden="true" className="lily-scrim fixed inset-0 z-0 pointer-events-none" />
    </>
  )
}
