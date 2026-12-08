import type {
  ComfortTier,
  SeatComfortResult,
  SeatItem,
  SeatStatus,
  StudioConfig,
} from '@/types/cinema'

const RAD_TO_DEG = 180 / Math.PI

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

/**
 * Evaluates seat viewing comfort (0-100) directly from studio & seat geometry:
 * - Horizontal FOV (40%): ideal 36-45 deg
 * - Upper screen elevation angle (35%): ideal 5-25 deg, steeper penalty above 35 deg
 * - Off-axis lateral angle (25%): ideal 0-12 deg
 */
export function calculateSeatComfort(
  seat: SeatItem,
  studio: StudioConfig,
): SeatComfortResult {
  const eyeX = seat.posX
  const eyeY = seat.posY + (seat.eyeOffsetY ?? studio.defaultEyeOffsetY)
  const eyeZ = seat.posZ - 0.15

  const dz = Math.max(0.5, eyeZ - studio.screenPosZ)
  const dx = eyeX - studio.screenPosX
  const screenHalfWidth = studio.screenWidth / 2
  const screenTopY = studio.screenPosY + studio.screenHeight / 2

  const leftAngle = Math.atan2(studio.screenPosX - screenHalfWidth - eyeX, dz)
  const rightAngle = Math.atan2(studio.screenPosX + screenHalfWidth - eyeX, dz)
  const hfovDeg = Math.abs(rightAngle - leftAngle) * RAD_TO_DEG

  const horizontalDist = Math.hypot(dx, dz)
  const verticalTopDeg =
    Math.atan2(screenTopY - eyeY, Math.max(0.5, horizontalDist)) * RAD_TO_DEG

  const offAxisDeg = Math.abs(Math.atan2(dx, dz)) * RAD_TO_DEG

  let hfovScore: number
  if (hfovDeg >= 36 && hfovDeg <= 45) {
    hfovScore = 100
  } else if (hfovDeg < 36) {
    hfovScore = clamp(100 - (36 - hfovDeg) * 3.2, 15, 100)
  } else {
    hfovScore = clamp(100 - (hfovDeg - 45) * 2.8, 10, 100)
  }

  let verticalScore: number
  if (verticalTopDeg >= 5 && verticalTopDeg <= 25) {
    verticalScore = 100
  } else if (verticalTopDeg < 5) {
    verticalScore = clamp(100 - (5 - verticalTopDeg) * 3.5, 45, 100)
  } else if (verticalTopDeg <= 35) {
    verticalScore = clamp(100 - (verticalTopDeg - 25) * 3.5, 40, 100)
  } else {
    verticalScore = clamp(65 - (verticalTopDeg - 35) * 4.5, 5, 65)
  }

  let offAxisScore: number
  if (offAxisDeg <= 12) {
    offAxisScore = 100
  } else {
    offAxisScore = clamp(100 - (offAxisDeg - 12) * 3.6, 15, 100)
  }

  const score = Math.round(
    hfovScore * 0.4 + verticalScore * 0.35 + offAxisScore * 0.25,
  )

  let tier: ComfortTier
  if (score >= 90) {
    tier = 'Sweet Spot'
  } else if (score >= 76) {
    tier = 'Nyaman'
  } else if (score >= 60) {
    tier = 'Cukup'
  } else {
    tier = 'Kurang Ideal'
  }

  return {
    score,
    tier,
    hfovDeg: Number(hfovDeg.toFixed(1)),
    verticalTopDeg: Number(verticalTopDeg.toFixed(1)),
    offAxisDeg: Number(offAxisDeg.toFixed(1)),
    distanceMeters: Number(horizontalDist.toFixed(1)),
  }
}

export function findBestAvailableSeat(
  seats: SeatItem[],
  studio: StudioConfig,
  statusMap: Record<number, SeatStatus>,
): { seat: SeatItem; comfort: SeatComfortResult } | null {
  let best: { seat: SeatItem; comfort: SeatComfortResult } | null = null

  for (const seat of seats) {
    if (!seat.isUsable) continue
    const status = statusMap[seat.id] ?? 'AVAILABLE'
    if (status !== 'AVAILABLE') continue

    const comfort = calculateSeatComfort(seat, studio)
    if (!best || comfort.score > best.comfort.score) {
      best = { seat, comfort }
    }
  }

  return best
}

