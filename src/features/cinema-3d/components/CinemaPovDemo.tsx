import {
  Component,
  type ErrorInfo,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import {
  formatRupiah,
  getStudioById,
  getStudioSeats,
  LOCAL_STUDIOS,
} from '@/features/cinema-3d/data/localSeed'
import {
  calculateSeatComfort,
  findBestAvailableSeat,
} from '@/features/cinema-3d/utils/seatComfort'
import {
  BTN_TOGGLE_ACTIVE,
  BTN_TOGGLE_IDLE,
} from '@/components/ui/buttonStyles'
import { useBookingStore } from '@/features/cinema-3d/store/useBookingStore'
import { useCinemaStore } from '@/features/cinema-3d/store/useCinemaStore'
import {
  fetchOccupiedSeatsForShowtime,
  isSupabasePaymentMode,
} from '@/features/payment/services/paymentService'
import type { SeatItem, SeatStatus, StudioConfig } from '@/types/cinema'

const COLOR_AVAILABLE = new THREE.Color('#4a3e2b')
const COLOR_BOOKED = new THREE.Color('#dc2626')
const COLOR_LOCKED = new THREE.Color('#7f5510')
const COLOR_SELECTED = new THREE.Color('#ffc24a')
const COLOR_POV = new THREE.Color('#ffd55a')
const COLOR_HOVER = new THREE.Color('#c88a1e')

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Builds one merged low-poly cinema chair BufferGeometry (cushion + backrest + armrests = 48 triangles)
 * so all studio seats still render in 1 single InstancedMesh draw call.
 */
function createCinemaChairGeometry(): THREE.BufferGeometry {
  const parts: THREE.BoxGeometry[] = [
    new THREE.BoxGeometry(0.56, 0.14, 0.5).translate(0, 0.24, 0.04),
    new THREE.BoxGeometry(0.56, 0.72, 0.14).translate(0, 0.64, 0.23),
    new THREE.BoxGeometry(0.08, 0.34, 0.48).translate(-0.31, 0.4, 0.04),
    new THREE.BoxGeometry(0.08, 0.34, 0.48).translate(0.31, 0.4, 0.04),
  ]

  let totalVerts = 0
  for (const g of parts) {
    const nonIndexed = g.index ? g.toNonIndexed() : g
    totalVerts += nonIndexed.attributes.position.count
  }

  const positions = new Float32Array(totalVerts * 3)
  const normals = new Float32Array(totalVerts * 3)

  let offset = 0
  for (const g of parts) {
    const nonIndexed = g.index ? g.toNonIndexed() : g
    const pos = nonIndexed.attributes.position as THREE.BufferAttribute
    const norm = nonIndexed.attributes.normal as THREE.BufferAttribute
    positions.set(pos.array as Float32Array, offset * 3)
    normals.set(norm.array as Float32Array, offset * 3)
    offset += pos.count
    g.dispose()
    if (nonIndexed !== g) nonIndexed.dispose()
  }

  const merged = new THREE.BufferGeometry()
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
  return merged
}

/**
 * Generates an atmospheric 2.39:1 cinema screen CanvasTexture with warm projection vignette,
 * film framing ticks, and the active movie title so POV reads unmistakably as a cinema screen.
 */
function createCinemaScreenTexture(
  movieTitle: string | undefined,
  studioLabel: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 480
  const ctx = canvas.getContext('2d')

  if (ctx) {
    // Deep warm theatrical backdrop
    const bg = ctx.createRadialGradient(512, 220, 30, 512, 240, 560)
    bg.addColorStop(0, '#ffe89e')
    bg.addColorStop(0.28, '#e8ab34')
    bg.addColorStop(0.68, '#7a4f11')
    bg.addColorStop(1, '#1c1409')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, 1024, 480)

    // Subtle cinema horizon & desert/projection light beam
    const beam = ctx.createLinearGradient(0, 140, 0, 420)
    beam.addColorStop(0, 'rgba(255,244,194,0.34)')
    beam.addColorStop(0.55, 'rgba(18,14,8,0.12)')
    beam.addColorStop(1, 'rgba(12,10,7,0.72)')
    ctx.fillStyle = beam
    ctx.fillRect(0, 0, 1024, 480)

    // 2.39:1 letterbox masking bars
    ctx.fillStyle = '#090806'
    ctx.fillRect(0, 0, 1024, 42)
    ctx.fillRect(0, 438, 1024, 42)

    // Fine optical framing corners
    ctx.strokeStyle = 'rgba(255, 228, 138, 0.55)'
    ctx.lineWidth = 2
    const m = 62
    const len = 26
    ctx.beginPath()
    ctx.moveTo(m, m + len)
    ctx.lineTo(m, m)
    ctx.lineTo(m + len, m)
    ctx.moveTo(1024 - m - len, m)
    ctx.lineTo(1024 - m, m)
    ctx.lineTo(1024 - m, m + len)
    ctx.moveTo(m, 480 - m - len)
    ctx.lineTo(m, 480 - m)
    ctx.lineTo(m + len, 480 - m)
    ctx.moveTo(1024 - m - len, 480 - m)
    ctx.lineTo(1024 - m, 480 - m)
    ctx.lineTo(1024 - m, 480 - m - len)
    ctx.stroke()

    // Studio calibration label
    ctx.fillStyle = 'rgba(11, 11, 11, 0.72)'
    ctx.fillRect(392, 64, 240, 30)
    ctx.fillStyle = '#ffd55a'
    ctx.font = '700 15px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(studioLabel.toUpperCase(), 512, 84)

    // Active movie title centered across the illuminated frame
    const displayTitle = (movieTitle || 'NONTONIN 3D SCREENING').toUpperCase()
    ctx.fillStyle = '#120e07'
    ctx.font = '800 52px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(
      displayTitle.length > 26
        ? `${displayTitle.slice(0, 25)}...`
        : displayTitle,
      512,
      258,
    )

    ctx.fillStyle = 'rgba(20, 15, 8, 0.85)'
    ctx.font = '600 18px sans-serif'
    ctx.fillText('PRATINJAU SUDUT PANDANG LAYAR 2.39:1', 512, 304)
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function SeatInstances({ seats }: { seats: SeatItem[] }) {
  const meshRef = useRef<THREE.InstancedMesh>(null)
  const chairGeometry = useMemo(() => createCinemaChairGeometry(), [])
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const currentColorsRef = useRef<THREE.Color[]>([])
  const tempColor = useMemo(() => new THREE.Color(), [])

  useEffect(() => {
    return () => chairGeometry.dispose()
  }, [chairGeometry])

  useEffect(() => {
    const mesh = meshRef.current
    if (!mesh) return

    currentColorsRef.current = seats.map(() => COLOR_AVAILABLE.clone())
    seats.forEach((seat, idx) => {
      dummy.position.set(seat.posX, seat.posY, seat.posZ)
      dummy.rotation.set(0, seat.rotY, 0)
      dummy.scale.set(1, 1, 1)
      dummy.updateMatrix()
      mesh.setMatrixAt(idx, dummy.matrix)
      mesh.setColorAt(idx, COLOR_AVAILABLE)
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [seats, dummy])

  useFrame((_, delta) => {
    const mesh = meshRef.current
    if (!mesh || !mesh.instanceColor) return

    const { povSeat, hoveredSeatId } = useCinemaStore.getState()
    const { seatStatusMap, selectedSeatIds } = useBookingStore.getState()
    const lerpFactor = prefersReducedMotion() ? 1 : Math.min(1, delta * 9)

    let changed = false
    for (let i = 0; i < seats.length; i++) {
      const seat = seats[i]
      const status = seatStatusMap[seat.id] ?? 'AVAILABLE'
      const isSelected = selectedSeatIds.includes(seat.id)
      const isPov = povSeat?.id === seat.id
      const isHovered = hoveredSeatId === seat.id

      let target = COLOR_AVAILABLE
      if (status === 'BOOKED') {
        target = COLOR_BOOKED
      } else if (status === 'LOCKED') {
        target = COLOR_LOCKED
      } else if (isPov) {
        target = COLOR_POV
      } else if (isSelected) {
        target = COLOR_SELECTED
      } else if (isHovered) {
        target = COLOR_HOVER
      }

      const curr = currentColorsRef.current[i]
      if (!curr) continue
      tempColor.copy(curr).lerp(target, lerpFactor)
      if (
        Math.abs(tempColor.r - curr.r) > 0.002 ||
        Math.abs(tempColor.g - curr.g) > 0.002 ||
        Math.abs(tempColor.b - curr.b) > 0.002
      ) {
        curr.copy(tempColor)
        mesh.setColorAt(i, curr)
        changed = true
      }
    }

    if (changed) {
      mesh.instanceColor.needsUpdate = true
    }
  })

  return (
    <instancedMesh
      ref={meshRef}
      geometry={chairGeometry}
      args={[undefined, undefined, seats.length]}
      onClick={(event) => {
        event.stopPropagation()
        if (event.instanceId === undefined) return
        const seat = seats[event.instanceId]
        if (!seat) return
        const status =
          useBookingStore.getState().seatStatusMap[seat.id] ?? 'AVAILABLE'
        if (status !== 'AVAILABLE') return
        useCinemaStore.getState().focusSeatPov(seat)
        useBookingStore.getState().toggleSeat(seat)
      }}
      onPointerOver={(event) => {
        event.stopPropagation()
        if (event.instanceId === undefined) return
        const seat = seats[event.instanceId]
        if (!seat) return
        const status =
          useBookingStore.getState().seatStatusMap[seat.id] ?? 'AVAILABLE'
        if (typeof document !== 'undefined') {
          document.body.style.cursor =
            status === 'AVAILABLE' ? 'pointer' : 'not-allowed'
        }
        if (status === 'AVAILABLE') {
          useCinemaStore.getState().setHoveredSeat(seat.id)
        } else {
          useCinemaStore.getState().setHoveredSeat(null)
        }
      }}
      onPointerOut={() => {
        if (typeof document !== 'undefined') {
          document.body.style.cursor = ''
        }
        useCinemaStore.getState().setHoveredSeat(null)
      }}
    >
      <meshStandardMaterial roughness={0.62} metalness={0.18} />
    </instancedMesh>
  )
}

function CameraRig({ studio }: { studio: StudioConfig }) {
  const { camera } = useThree()
  const targetPos = useMemo(() => new THREE.Vector3(), [])
  const targetLook = useMemo(() => new THREE.Vector3(), [])
  const currentLook = useMemo(
    () =>
      new THREE.Vector3(
        studio.screenPosX,
        studio.screenPosY - 0.55,
        studio.screenPosZ,
      ),
    [studio],
  )

  useFrame((_, delta) => {
    const { cameraMode, povSeat } = useCinemaStore.getState()
    if (cameraMode === 'POV' && povSeat) {
      const eyeY =
        povSeat.posY + (povSeat.eyeOffsetY ?? studio.defaultEyeOffsetY)
      targetPos.set(povSeat.posX, eyeY, povSeat.posZ - 0.15)
      targetLook.set(
        studio.screenPosX,
        studio.screenPosY - 0.55,
        studio.screenPosZ,
      )
    } else {
      targetPos.set(0, 12.2, 27.5)
      targetLook.set(0, 3.2, 8.5)
    }

    const alpha = prefersReducedMotion() ? 1 : 1 - Math.exp(-delta * 6.5)
    camera.position.lerp(targetPos, alpha)
    currentLook.lerp(targetLook, alpha)
    camera.lookAt(currentLook)
  })

  return null
}

function CinemaAuditoriumScene({
  studio,
  seats,
  movieTitle,
}: {
  studio: StudioConfig
  seats: SeatItem[]
  movieTitle?: string
}) {
  const screenTexture = useMemo(
    () =>
      createCinemaScreenTexture(
        movieTitle,
        `${studio.name} · ${studio.studioType}`,
      ),
    [movieTitle, studio.name, studio.studioType],
  )

  useEffect(() => {
    return () => screenTexture.dispose()
  }, [screenTexture])

  const rowTiers = useMemo(() => {
    const byRow = new Map<number, { y: number; z: number }>()
    for (const s of seats) {
      if (!byRow.has(s.gridRow)) {
        byRow.set(s.gridRow, { y: s.posY, z: s.posZ })
      }
    }
    return Array.from(byRow.values())
  }, [seats])

  return (
    <>
      <color attach="background" args={['#100d09']} />
      <fog attach="fog" args={['#100d09', 20, 44]} />
      <ambientLight intensity={0.62} color="#ffe3ab" />
      <pointLight
        position={[0, studio.screenPosY + 0.5, studio.screenPosZ + 5.5]}
        intensity={85}
        distance={38}
        color="#ffd06b"
      />
      <directionalLight
        position={[0, 14, 18]}
        intensity={0.78}
        color="#f5e6c8"
      />

      {/* Framed Cinema Screen with projection CanvasTexture */}
      <group
        position={[studio.screenPosX, studio.screenPosY, studio.screenPosZ]}
      >
        <mesh position={[0, 0, -0.14]}>
          <boxGeometry
            args={[studio.screenWidth + 1.1, studio.screenHeight + 0.9, 0.22]}
          />
          <meshStandardMaterial color="#1a150f" roughness={0.85} />
        </mesh>
        <mesh>
          <planeGeometry args={[studio.screenWidth, studio.screenHeight]} />
          <meshStandardMaterial
            map={screenTexture}
            emissive="#e5a32b"
            emissiveMap={screenTexture}
            emissiveIntensity={0.65}
            roughness={0.35}
          />
        </mesh>
      </group>

      {/* Stepped auditorium floor risers + warm aisle step markers */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.06, 14]}>
        <planeGeometry args={[28, 38]} />
        <meshStandardMaterial color="#16120d" roughness={0.92} />
      </mesh>
      {rowTiers.map((tier, idx) => (
        <group key={`riser-${idx}`}>
          <mesh position={[0, tier.y / 2, tier.z]}>
            <boxGeometry args={[17.5, Math.max(0.18, tier.y), 1.55]} />
            <meshStandardMaterial color="#1b1610" roughness={0.9} />
          </mesh>
          <mesh position={[0, tier.y + 0.04, tier.z - 0.72]}>
            <boxGeometry args={[0.9, 0.03, 0.06]} />
            <meshStandardMaterial
              color="#ffd55a"
              emissive="#e5a32b"
              emissiveIntensity={1.2}
            />
          </mesh>
        </group>
      ))}

      {/* Side acoustic wall ribs catching warm screen bounce */}
      {[-9.8, 9.8].map((x) => (
        <group key={x}>
          <mesh position={[x, 5.2, 13]}>
            <boxGeometry args={[0.3, 11.5, 32]} />
            <meshStandardMaterial color="#1a150f" roughness={0.88} />
          </mesh>
          {[4, 8.5, 13, 17.5, 22].map((z) => (
            <group key={`${x}-${z}`}>
              <mesh position={[x > 0 ? x - 0.24 : x + 0.24, 5.0, z]}>
                <boxGeometry args={[0.22, 9.5, 0.42]} />
                <meshStandardMaterial color="#271f14" roughness={0.78} />
              </mesh>
              <mesh position={[x > 0 ? x - 0.38 : x + 0.38, 4.4, z]}>
                <boxGeometry args={[0.06, 1.1, 0.14]} />
                <meshStandardMaterial
                  color="#ffd55a"
                  emissive="#c88a1e"
                  emissiveIntensity={1.1}
                />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      <SeatInstances seats={seats} />
      <CameraRig studio={studio} />
    </>
  )
}

class WebGLErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: ReactNode; children: ReactNode }) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true }
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Handled gracefully by 2D sightline fallback view
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback
    }
    return this.props.children
  }
}

function SightlineFallbackCanvas({
  seat,
  studio,
}: {
  seat: SeatItem | null
  studio: StudioConfig
}) {
  const comfort = seat ? calculateSeatComfort(seat, studio) : null
  const scale = comfort ? Math.min(1.15, Math.max(0.55, comfort.hfovDeg / 42)) : 0.85
  const shiftX = seat ? Math.max(-22, Math.min(22, -seat.posX * 3.2)) : 0

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-[#0d0b08] p-6">
      <div
        className="border-2 border-[#3b311f] bg-gradient-to-br from-[#ffd55a] via-[#e5a32b] to-[#9a6a12] shadow-[0_0_60px_rgba(229,163,43,0.28)] transition-transform duration-300"
        style={{
          width: `${Math.round(54 * scale)}%`,
          aspectRatio: `${studio.screenWidth} / ${studio.screenHeight}`,
          transform: `translateX(${shiftX}%)`,
        }}
      />
      <p className="mt-5 text-xs text-[#c2b8a3]">
        Mode pratinjau sudut geometris 2D.
      </p>
    </div>
  )
}

interface CinemaPovDemoProps {
  studioId?: number
  movieId?: number
  movieTitle?: string
  showtimeKey?: string
  showtimeLabel?: string
  timeLabel?: string
  compact?: boolean
  seedNumber?: number
}

export function CinemaPovDemo({
  studioId,
  movieId,
  movieTitle,
  showtimeKey,
  showtimeLabel,
  timeLabel,
  compact = false,
  seedNumber = 101,
}: CinemaPovDemoProps) {
  const [activeStudioId, setActiveStudioId] = useState<number>(studioId ?? 1)
  const effectiveStudioId = studioId ?? activeStudioId

  const studio = useCinemaStore((s) => s.studio)
  const seats = useCinemaStore((s) => s.seats)
  const cameraMode = useCinemaStore((s) => s.cameraMode)
  const povSeat = useCinemaStore((s) => s.povSeat)
  const hoveredSeatId = useCinemaStore((s) => s.hoveredSeatId)
  const setLayout = useCinemaStore((s) => s.setLayout)
  const focusSeatPov = useCinemaStore((s) => s.focusSeatPov)
  const resetOverview = useCinemaStore((s) => s.resetOverview)
  const setHoveredSeat = useCinemaStore((s) => s.setHoveredSeat)

  const seatStatusMap = useBookingStore((s) => s.seatStatusMap)
  const selectedSeatIds = useBookingStore((s) => s.selectedSeatIds)
  const initStatusMap = useBookingStore((s) => s.initStatusMap)
  const markSeatsStatus = useBookingStore((s) => s.markSeatsStatus)
  const recordBookedSeats = useBookingStore((s) => s.recordBookedSeats)
  const toggleSeat = useBookingStore((s) => s.toggleSeat)

  const [webglReady] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    try {
      const canvas = document.createElement('canvas')
      return Boolean(
        canvas.getContext('webgl2') || canvas.getContext('webgl'),
      )
    } catch {
      return false
    }
  })

  useEffect(() => {
    let active = true
    const nextStudio = getStudioById(effectiveStudioId)
    const nextSeats = getStudioSeats(effectiveStudioId)

    // Semua kursi default AVAILABLE (tidak ada kursi merah/terkunci acak palsu).
    // Status BOOKED (merah) dan LOCKED (dikunci) diambil dari database Supabase yang nyata.
    const nextStatusMap: Record<number, SeatStatus> = {}
    for (const seat of nextSeats) {
      nextStatusMap[seat.id] = 'AVAILABLE'
    }

    const useSupabase = isSupabasePaymentMode()

    // Pada mode lokal tanpa Supabase, gunakan catatan kursi lunas lokal per jadwal
    if (!useSupabase && showtimeKey) {
      const persistedCodes =
        useBookingStore.getState().bookedSeatCodesByShowtime[showtimeKey] ?? []
      if (persistedCodes.length > 0) {
        const codeSet = new Set(persistedCodes.map((c) => c.toUpperCase()))
        for (const seat of nextSeats) {
          if (codeSet.has(seat.seatCode.toUpperCase())) {
            nextStatusMap[seat.id] = 'BOOKED'
          }
        }
      }
    }

    setLayout(nextStudio, nextSeats)
    initStatusMap(nextStatusMap)
    const best = findBestAvailableSeat(nextSeats, nextStudio, nextStatusMap)
    if (best) {
      focusSeatPov(best.seat)
    }

    // Ambil status kursi nyata (BOOKED = lunas, LOCKED = sedang dibayar) dari Supabase
    if (useSupabase && (movieId || movieTitle)) {
      void fetchOccupiedSeatsForShowtime({
        tmdbMovieId: movieId,
        movieTitle,
        studioName: nextStudio.name,
        studioType: nextStudio.studioType,
      }).then(({ bookedSeatCodes, lockedSeatCodes }) => {
        if (!active) return
        const bookedSet = new Set(bookedSeatCodes.map((c) => c.toUpperCase()))
        const lockedSet = new Set(lockedSeatCodes.map((c) => c.toUpperCase()))

        const bookedIds: number[] = []
        const lockedIds: number[] = []
        const updatedMap: Record<number, SeatStatus> = { ...nextStatusMap }

        for (const seat of nextSeats) {
          const upperCode = seat.seatCode.toUpperCase()
          if (bookedSet.has(upperCode)) {
            bookedIds.push(seat.id)
            updatedMap[seat.id] = 'BOOKED'
          } else if (lockedSet.has(upperCode)) {
            lockedIds.push(seat.id)
            updatedMap[seat.id] = 'LOCKED'
          }
        }

        if (showtimeKey && bookedSeatCodes.length > 0) {
          recordBookedSeats(showtimeKey, bookedSeatCodes)
        }
        if (lockedIds.length > 0) {
          markSeatsStatus(lockedIds, 'LOCKED')
        }
        if (bookedIds.length > 0) {
          markSeatsStatus(bookedIds, 'BOOKED')
        }

        const unavailableIds = new Set([...bookedIds, ...lockedIds])
        const currentPov = useCinemaStore.getState().povSeat
        if (currentPov && unavailableIds.has(currentPov.id)) {
          const fallbackBest = findBestAvailableSeat(
            nextSeats,
            nextStudio,
            updatedMap,
          )
          if (fallbackBest) {
            focusSeatPov(fallbackBest.seat)
          }
        }
      })
    }

    return () => {
      active = false
      if (typeof document !== 'undefined') {
        document.body.style.cursor = ''
      }
    }
  }, [
    effectiveStudioId,
    seedNumber,
    showtimeKey,
    movieId,
    movieTitle,
    timeLabel,
    setLayout,
    initStatusMap,
    markSeatsStatus,
    recordBookedSeats,
    focusSeatPov,
  ])

  const activeStudio = studio ?? getStudioById(effectiveStudioId)
  const comfort = useMemo(() => {
    if (!povSeat) return null
    return calculateSeatComfort(povSeat, activeStudio)
  }, [povSeat, activeStudio])

  const rowsGrouped = useMemo(() => {
    const map = new Map<string, SeatItem[]>()
    for (const seat of seats) {
      const list = map.get(seat.rowLabel) ?? []
      list.push(seat)
      map.set(seat.rowLabel, list)
    }
    return Array.from(map.entries())
  }, [seats])

  const selectedSeats = useMemo(
    () => seats.filter((s) => selectedSeatIds.includes(s.id)),
    [seats, selectedSeatIds],
  )

  const totalPrice = useMemo(
    () =>
      selectedSeats.reduce(
        (sum, seat) => sum + activeStudio.basePrice + seat.priceModifier,
        0,
      ),
    [selectedSeats, activeStudio.basePrice],
  )

  return (
    <div className="space-y-5">
      {!studioId && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#332b1c] pb-4">
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label="Pilih studio"
          >
            {LOCAL_STUDIOS.map((st) => {
              const isCurrent = st.id === effectiveStudioId
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setActiveStudioId(st.id)}
                  className={`min-h-10 border px-3.5 py-2 text-xs font-bold uppercase tracking-[0.07em] transition-colors ${isCurrent
                    ? 'border-[#ffc24a] bg-[#ffc24a] text-[#0b0b0b]'
                    : 'border-[#3b311f] bg-[#1b1812] text-[#f4efe4] hover:border-[#c88a1e]'
                    }`}
                >
                  {st.name} · {st.studioType}
                </button>
              )
            })}
          </div>
          <span className="tabular text-xs text-[#c2b8a3]">
            Layar {activeStudio.screenWidth}m × {activeStudio.screenHeight}m
          </span>
        </div>
      )}

      <div
        className={`grid grid-cols-1 gap-5 ${compact ? '' : 'lg:grid-cols-12'
          }`}
      >
        {/* 3D Seat-POV Viewport */}
        <div className={compact ? '' : 'lg:col-span-7'}>
          <div
            className={`relative overflow-hidden border border-[#3b311f] bg-[#100d09] ${compact ? 'h-[270px] sm:h-[310px]' : 'h-[330px] sm:h-[430px]'
              }`}
          >
            {webglReady ? (
              <WebGLErrorBoundary
                fallback={
                  <SightlineFallbackCanvas seat={povSeat} studio={activeStudio} />
                }
              >
                <Canvas
                  dpr={[1, 1.75]}
                  camera={{ fov: activeStudio.defaultFov, position: [0, 3.4, 18] }}
                >
                  <CinemaAuditoriumScene
                    studio={activeStudio}
                    seats={seats}
                    movieTitle={movieTitle}
                  />
                </Canvas>
              </WebGLErrorBoundary>
            ) : (
              <SightlineFallbackCanvas seat={povSeat} studio={activeStudio} />
            )}

            {/* Top HUD bar */}
            <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-wrap items-center justify-between gap-2">
              <div className="border border-[#3b311f] bg-[#0b0b0b]/90 px-3 py-1.5 text-xs font-semibold text-[#f4efe4]">
                {movieTitle
                  ? `${movieTitle}${showtimeLabel ? ` · ${showtimeLabel}` : ''}`
                  : `${activeStudio.name} (${activeStudio.studioType})`}
              </div>
              <div className="pointer-events-auto flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (povSeat) focusSeatPov(povSeat)
                  }}
                  className={`${cameraMode === 'POV' ? BTN_TOGGLE_ACTIVE : BTN_TOGGLE_IDLE
                    } inline-flex min-h-9 items-center justify-center px-3 text-[11px] font-bold uppercase tracking-[0.06em]`}
                >
                  <span className="relative z-[1]">Kursi</span>
                </button>
                <button
                  type="button"
                  onClick={resetOverview}
                  className={`${cameraMode === 'OVERVIEW'
                    ? BTN_TOGGLE_ACTIVE
                    : BTN_TOGGLE_IDLE
                    } inline-flex min-h-9 items-center justify-center px-3 text-[11px] font-bold uppercase tracking-[0.06em]`}
                >
                  <span className="relative z-[1]">Tampak Studio</span>
                </button>
              </div>
            </div>

            {/* Bottom Comfort HUD */}
            {povSeat && comfort && (
              <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-3 border border-[#6e4a0d] bg-[#0b0b0b]/92 px-3.5 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="tabular font-bold text-[#ffd55a]">
                    Kursi {povSeat.seatCode} ({povSeat.seatType})
                  </span>
                  <span className="bg-[#ffc24a] px-2 py-0.5 text-[11px] font-extrabold uppercase text-[#0b0b0b]">
                    {comfort.tier} · {comfort.score}/100
                  </span>
                </div>
                <div className="tabular flex flex-wrap items-center gap-x-3 gap-y-1 text-[#d7cfbf]">
                  <span>HFOV {comfort.hfovDeg}°</span>
                  <span>Dongak {comfort.verticalTopDeg}°</span>
                  <span>Miring {comfort.offAxisDeg}°</span>
                  <span>Jarak {comfort.distanceMeters}m</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Synchronized 2D Seat Map (fits all 12 columns cleanly at 390px) */}
        <div
          className={`flex flex-col justify-between border border-[#332b1c] bg-[#1b1812] p-3 sm:p-4 ${compact ? '' : 'lg:col-span-5'
            }`}
        >
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#2d2518] pb-2.5">
              <span className="whitespace-nowrap text-xs font-bold uppercase tracking-[0.08em] text-[#f4efe4]">
                Denah Kursi 2D
              </span>
              <span className="whitespace-nowrap text-[11px] font-semibold text-[#e5a32b]">
                Arah Layar di Atas
              </span>
            </div>

            <div className="mb-3.5 h-1.5 w-full bg-gradient-to-r from-transparent via-[#ffc24a] to-transparent" />

            <div className="w-full overflow-x-auto pb-1">
              <div className="mx-auto flex w-full max-w-[440px] flex-col gap-1 sm:gap-1.5">
                {rowsGrouped.map(([rowLabel, rowSeats]) => {
                  const maxCol = activeStudio.colsCount + 1
                  const seatByCol = new Map(rowSeats.map((s) => [s.gridCol, s]))
                  return (
                    <div
                      key={rowLabel}
                      className="flex items-center justify-center gap-1 sm:gap-1.5"
                    >
                      <span className="tabular w-3.5 shrink-0 text-center text-[10px] font-bold text-[#c2b8a3] sm:w-5 sm:text-[11px]">
                        {rowLabel}
                      </span>
                      <div className="flex items-center gap-[2px] sm:gap-1">
                        {Array.from({ length: maxCol }).map((_, idx) => {
                          const col = idx + 1
                          const seat = seatByCol.get(col)
                          if (!seat) {
                            return (
                              <span
                                key={`${rowLabel}-aisle-${col}`}
                                aria-hidden="true"
                                className="inline-block w-1.5 sm:w-3"
                              />
                            )
                          }

                          const status = seatStatusMap[seat.id] ?? 'AVAILABLE'
                          const isSelected = selectedSeatIds.includes(seat.id)
                          const isPov = povSeat?.id === seat.id
                          const isHovered = hoveredSeatId === seat.id
                          const price = activeStudio.basePrice + seat.priceModifier

                          let cellClass =
                            'border-[#4a3d26] bg-[#2a2317] text-[#f4efe4] hover:border-[#ffc24a]'
                          if (status === 'BOOKED') {
                            cellClass =
                              'cursor-not-allowed border-red-500/80 bg-red-900/80 text-red-100'
                          } else if (status === 'LOCKED') {
                            cellClass =
                              'cursor-not-allowed border-[#6e4a0d] bg-[#36260b] text-[#e5a32b]'
                          } else if (isSelected) {
                            cellClass =
                              'border-[#ffd55a] bg-[#ffc24a] text-[#0b0b0b] font-extrabold'
                          } else if (isPov || isHovered) {
                            cellClass =
                              'border-[#ffd55a] bg-[#463616] text-[#ffd55a]'
                          }

                          return (
                            <button
                              key={seat.id}
                              type="button"
                              disabled={status !== 'AVAILABLE'}
                              aria-label={
                                status === 'BOOKED'
                                  ? `Kursi ${seat.seatCode} sudah dibeli dan tidak tersedia`
                                  : `Kursi ${seat.seatCode}, tipe ${seat.seatType}, status ${status}, harga ${formatRupiah(price)}`
                              }
                              title={
                                status === 'BOOKED'
                                  ? 'Kursi sudah dibeli (Lunas)'
                                  : status === 'LOCKED'
                                    ? 'Kursi sedang dikunci'
                                    : undefined
                              }
                              aria-pressed={isSelected}
                              onMouseEnter={() => {
                                if (status === 'AVAILABLE') {
                                  setHoveredSeat(seat.id)
                                }
                              }}
                              onMouseLeave={() => setHoveredSeat(null)}
                              onClick={() => {
                                if (status !== 'AVAILABLE') return
                                focusSeatPov(seat)
                                toggleSeat(seat)
                              }}
                              className={`tabular flex h-6 w-[21px] items-center justify-center border text-[9px] font-bold transition-colors sm:h-7 sm:w-7 sm:text-[10px] ${cellClass} ${isPov && status === 'AVAILABLE' ? 'ring-1 ring-[#ffd55a] ring-offset-1 ring-offset-[#1b1812]' : ''
                                }`}
                            >
                              {seat.seatType === 'WHEELCHAIR' ? 'W' : seat.seatNumber}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Legend */}
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-[#2d2518] pt-3 text-[11px] text-[#c2b8a3]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 border border-[#4a3d26] bg-[#2a2317]" />
                Tersedia
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 border border-[#ffd55a] bg-[#ffc24a]" />
                Dipilih
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 border border-[#6e4a0d] bg-[#36260b]" />
                Dikunci
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 border border-red-500/80 bg-red-900/80" />
                Sudah Dibeli
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="tabular font-bold text-[#e5a32b]">W</span>
                Kursi Roda
              </span>
            </div>
          </div>

          {/* Selection summary */}
          <div className="mt-4 border-t border-[#332b1c] pt-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#c2b8a3]">
                Kursi dipilih ({selectedSeats.length}/6):{' '}
                <strong className="tabular text-[#f4efe4]">
                  {selectedSeats.length > 0
                    ? selectedSeats.map((s) => s.seatCode).join(', ')
                    : 'Belum ada'}
                </strong>
              </span>
              <span className="tabular text-sm font-bold text-[#ffc24a]">
                {formatRupiah(totalPrice)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
