import type { MouseEvent } from 'react'
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react'
import nontoninCrest from '@/assets/nontonin.png'

const EXTRUSION_SLICES: { z: number; filter: string; opacity: number }[] = [
  { z: -26, filter: 'brightness(0.04)', opacity: 0.92 },
  { z: -24, filter: 'brightness(0.05)', opacity: 0.95 },
  { z: -22, filter: 'brightness(0.06)', opacity: 0.96 },
  { z: -20, filter: 'brightness(0.06)', opacity: 0.96 },
  { z: -18, filter: 'brightness(0.07)', opacity: 0.98 },
  { z: -16, filter: 'brightness(0.08)', opacity: 0.98 },
  { z: -14, filter: 'brightness(0.09)', opacity: 1 },
  { z: -12, filter: 'brightness(0.1)', opacity: 1 },
  { z: -10, filter: 'brightness(0.12)', opacity: 1 },
  { z: -8, filter: 'brightness(0.16)', opacity: 1 },
  { z: -6, filter: 'brightness(0.24) saturate(1.4)', opacity: 1 },
  { z: -4, filter: 'brightness(0.38) saturate(1.6)', opacity: 1 },
  { z: -2, filter: 'brightness(0.62) saturate(1.35)', opacity: 1 },
]

export function HeroLogo3D() {
  const reduced = useReducedMotion()

  const pointerX = useMotionValue(0)
  const pointerY = useMotionValue(0)

  const tiltY = useSpring(pointerX, { stiffness: 130, damping: 18 })
  const tiltX = useSpring(pointerY, { stiffness: 130, damping: 18 })

  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    if (reduced) return
    const rect = event.currentTarget.getBoundingClientRect()
    const nx = (event.clientX - rect.left) / rect.width - 0.5
    const ny = (event.clientY - rect.top) / rect.height - 0.5
    pointerX.set(nx * 24)
    pointerY.set(-ny * 18)
  }

  const handleMouseLeave = () => {
    pointerX.set(0)
    pointerY.set(0)
  }

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      aria-label="Logo 3D Nontonin"
      className="relative flex items-center justify-center py-2 select-none lg:py-0"
      style={{ perspective: '1100px' }}
    >
      {/* Interactive pointer-tilt wrapper */}
      <motion.div
        style={{
          rotateX: reduced ? 6 : tiltX,
          rotateY: reduced ? -14 : tiltY,
          transformStyle: 'preserve-3d',
        }}
        className="relative flex flex-col items-center justify-center"
      >
        {/* Continuous smooth 3D sculptural rotation & subtle levitation */}
        <motion.div
          animate={
            reduced
              ? undefined
              : {
                  rotateY: [-18, 18, -18],
                  rotateX: [7, -5, 7],
                  y: [-7, 5, -7],
                }
          }
          transition={
            reduced
              ? undefined
              : {
                  duration: 7.5,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }
          }
          style={{ transformStyle: 'preserve-3d' }}
          className="relative -my-4 h-[250px] w-[250px] sm:h-[320px] sm:w-[320px] lg:-my-12 lg:h-[420px] lg:w-[420px]"
        >
          {/* Extruded dark obsidian-to-bronze 3D thickness layers */}
          {EXTRUSION_SLICES.map((slice) => (
            <img
              key={slice.z}
              src={nontoninCrest}
              alt=""
              aria-hidden="true"
              width={420}
              height={420}
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain"
              style={{
                transform: `translateZ(${slice.z}px)`,
                filter: slice.filter,
                opacity: slice.opacity,
              }}
            />
          ))}

          {/* Primary metallic gold crest front face */}
          <img
            src={nontoninCrest}
            alt="Logo 3D Nontonin"
            width={420}
            height={420}
            fetchPriority="high"
            draggable={false}
            className="pointer-events-none relative h-full w-full object-contain"
            style={{
              transform: 'translateZ(0px)',
              filter:
                'contrast(1.08) saturate(1.12) drop-shadow(0 12px 22px rgba(11, 11, 11, 0.36))',
            }}
          />

          {/* Subtle front specular sheen layer */}
          <img
            src={nontoninCrest}
            alt=""
            aria-hidden="true"
            width={420}
            height={420}
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full object-contain mix-blend-screen"
            style={{
              transform: 'translateZ(2px)',
              opacity: 0.22,
              filter: 'brightness(1.25)',
            }}
          />
        </motion.div>

        {/* Grounded architectural contact shadow beneath the 3D emblem */}
        <motion.div
          aria-hidden="true"
          animate={
            reduced
              ? undefined
              : {
                  scaleX: [0.88, 1.04, 0.88],
                  opacity: [0.34, 0.48, 0.34],
                }
          }
          transition={
            reduced
              ? undefined
              : {
                  duration: 7.5,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }
          }
          className="-mt-5 h-5 w-44 rounded-full blur-[7px] sm:w-56 lg:-mt-7 lg:w-64"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(11,11,11,0.72) 0%, rgba(11,11,11,0) 74%)',
          }}
        />
      </motion.div>
    </div>
  )
}
