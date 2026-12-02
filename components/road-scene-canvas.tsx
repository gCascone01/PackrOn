"use client"

import { useEffect, useRef } from "react"
import { nextRoadSceneQuality, type RoadSceneQuality } from "@/lib/road-scene-performance"

type Point = readonly [number, number]
type Segment = readonly [Point, Point, Point, Point]

const ROUTES: Segment[][] = [
  [
    [[-0.08, 0.22], [0.1, 0.05], [0.17, 0.36], [0.37, 0.31]],
    [[0.37, 0.31], [0.58, 0.26], [0.49, 0.04], [0.72, 0.1]],
    [[0.72, 0.1], [0.96, 0.16], [0.84, 0.42], [1.08, 0.38]],
  ],
  [
    [[-0.12, 0.72], [0.08, 0.86], [0.27, 0.55], [0.47, 0.62]],
    [[0.47, 0.62], [0.67, 0.69], [0.55, 0.94], [0.79, 0.84]],
    [[0.79, 0.84], [1.02, 0.75], [0.92, 0.57], [1.12, 0.65]],
  ],
  [
    [[0.04, 1.12], [0.17, 0.88], [0.03, 0.57], [0.21, 0.48]],
    [[0.21, 0.48], [0.4, 0.39], [0.53, 0.56], [0.65, 0.5]],
    [[0.65, 0.5], [0.8, 0.43], [0.82, 0.22], [1.04, 0.18]],
  ],
]

const CAR_COLORS = ["#f1b866", "#f38b72", "#9bd5c5"]
const HEADLIGHT_RADIUS = 75
const ROAD_HOVER_RADIUS = 150

type ScenePalette = {
  background: string
  roadShoulder: string
  roadSurface: string
  roadCenter: string
  routeAccent: string
  routeMuted: string
  carColors: string[]
  carShadow: string
}

const DEFAULT_SCENE_PALETTE: ScenePalette = {
  background: "#10272b",
  roadShoulder: "rgba(116, 161, 161, 0.43)",
  roadSurface: "#1a353a",
  roadCenter: "rgba(155, 213, 197, 0.42)",
  routeAccent: "rgba(241, 184, 102, 0.72)",
  routeMuted: "rgba(228, 230, 207, 0.48)",
  carColors: CAR_COLORS,
  carShadow: "rgba(7, 18, 21, 0.48)",
}

function doubleFlashIntensity(elapsedMs: number) {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) return 0
  const phase = elapsedMs % 650
  const pulse = (start: number) => {
    const progress = (phase - start) / 110
    return progress >= 0 && progress <= 1 ? Math.sin(progress * Math.PI) : 0
  }
  return Math.max(pulse(0), pulse(180))
}

function routePath(
  ctx: CanvasRenderingContext2D,
  route: Segment[],
  width: number,
  height: number,
) {
  ctx.beginPath()
  route.forEach(([start, control1, control2, end], index) => {
    const point = ([x, y]: Point): Point => [x * width, y * height]
    const [sx, sy] = point(start)
    const [c1x, c1y] = point(control1)
    const [c2x, c2y] = point(control2)
    const [ex, ey] = point(end)
    if (index === 0) ctx.moveTo(sx, sy)
    ctx.bezierCurveTo(c1x, c1y, c2x, c2y, ex, ey)
  })
}

function sampleRoute(route: Segment[], progress: number, width: number, height: number) {
  const scaled = progress * route.length
  const segmentIndex = Math.min(Math.floor(scaled), route.length - 1)
  const t = scaled - segmentIndex
  const [p0, p1, p2, p3] = route[segmentIndex]
  const [x0, y0] = [p0[0] * width, p0[1] * height]
  const [x1, y1] = [p1[0] * width, p1[1] * height]
  const [x2, y2] = [p2[0] * width, p2[1] * height]
  const [x3, y3] = [p3[0] * width, p3[1] * height]
  const inverse = 1 - t
  const x = inverse ** 3 * x0 + 3 * inverse ** 2 * t * x1 + 3 * inverse * t ** 2 * x2 + t ** 3 * x3
  const y = inverse ** 3 * y0 + 3 * inverse ** 2 * t * y1 + 3 * inverse * t ** 2 * y2 + t ** 3 * y3
  const dx = 3 * inverse ** 2 * (x1 - x0) + 6 * inverse * t * (x2 - x1) + 3 * t ** 2 * (x3 - x2)
  const dy = 3 * inverse ** 2 * (y1 - y0) + 6 * inverse * t * (y2 - y1) + 3 * t ** 2 * (y3 - y2)
  return { x, y, angle: Math.atan2(dy, dx), dx, dy }
}

function sampleRoutePoints(route: Segment[], width: number, height: number): Point[] {
  const points: Point[] = []
  const samplesPerSegment = 48
  route.forEach((_, segmentIndex) => {
    const firstSample = segmentIndex === 0 ? 0 : 1
    for (let sample = firstSample; sample <= samplesPerSegment; sample += 1) {
      const progress = (segmentIndex + sample / samplesPerSegment) / route.length
      const { x, y } = sampleRoute(route, progress, width, height)
      points.push([x, y])
    }
  })
  return points
}

function smoothstep(value: number) {
  const progress = Math.max(0, Math.min(1, value))
  return progress * progress * (3 - 2 * progress)
}

function drawRoadProximity(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  pointer: Point,
  intensity: number,
) {
  if (intensity <= 0.01) return
  ctx.save()
  ctx.globalCompositeOperation = "screen"
  ctx.lineCap = "round"
  ctx.lineJoin = "round"

  for (let index = 0; index < points.length - 1; index += 1) {
    const [startX, startY] = points[index]
    const [endX, endY] = points[index + 1]
    const distance = Math.hypot(pointer[0] - (startX + endX) / 2, pointer[1] - (startY + endY) / 2)
    const proximity = Math.max(0, 1 - distance / ROAD_HOVER_RADIUS)
    const localIntensity = intensity * smoothstep(proximity)
    if (localIntensity <= 0.01) continue

    ctx.beginPath()
    ctx.moveTo(startX, startY)
    ctx.lineTo(endX, endY)
    ctx.strokeStyle = `rgba(171, 224, 201, ${0.2 * localIntensity})`
    ctx.lineWidth = 40 + 14 * localIntensity
    ctx.shadowColor = `rgba(241, 184, 102, ${0.35 * localIntensity})`
    ctx.shadowBlur = 9 * localIntensity
    ctx.stroke()
  }

  ctx.restore()
}

function drawCar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  color: string,
  shadowColor: string,
) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.fillStyle = shadowColor
  ctx.beginPath()
  ctx.ellipse(0, 3, 18, 9, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = "#0b171a"
  ctx.fillRect(-10, -8, 5, 3)
  ctx.fillRect(5, -8, 5, 3)
  ctx.fillRect(-10, 5, 5, 3)
  ctx.fillRect(5, 5, 5, 3)

  ctx.fillStyle = color
  ctx.beginPath()
  ctx.roundRect(-13, -6.5, 26, 13, 5)
  ctx.fill()
  ctx.fillStyle = "rgba(17, 39, 43, 0.9)"
  ctx.beginPath()
  ctx.roundRect(-5, -4.5, 10, 9, 3)
  ctx.fill()
  ctx.fillStyle = "rgba(255, 246, 220, 0.9)"
  ctx.fillRect(10, -3.8, 2, 2)
  ctx.fillRect(10, 1.8, 2, 2)
  ctx.restore()
}

function drawHeadlights(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  intensity: number,
) {
  if (intensity <= 0) return
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.globalCompositeOperation = "screen"

  for (const side of [-1, 1]) {
    const beam = ctx.createLinearGradient(10, side * 2, 104, side * 12)
    beam.addColorStop(0, `rgba(255, 239, 191, ${0.72 * intensity})`)
    beam.addColorStop(0.38, `rgba(255, 223, 155, ${0.38 * intensity})`)
    beam.addColorStop(1, "rgba(255, 219, 143, 0)")
    ctx.fillStyle = beam
    ctx.beginPath()
    ctx.moveTo(11, side * 2)
    ctx.quadraticCurveTo(58, side * 8, 104, side * 22)
    ctx.lineTo(104, side * 7)
    ctx.closePath()
    ctx.fill()
  }

  ctx.restore()
}

export function RoadSceneCanvas({ themeAware = false }: { themeAware?: boolean } = {}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext("2d")
    if (!canvas || !context) return

    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)")
    const pointerPreference = window.matchMedia("(hover: hover) and (pointer: fine)")
    const pointer = { x: -1000, y: -1000 }
    const scenePalette: ScenePalette = { ...DEFAULT_SCENE_PALETTE }
    const roadResponse = ROUTES.map(() => 0)
    const headlightProximity = ROUTES.map(() => 0)
    const flashStates = ROUTES.map(() => ({
      wasNear: false,
      startedAt: Number.NEGATIVE_INFINITY,
    }))
    let routePoints: Point[][] = []
    let width = 0
    let height = 0
    let frame = 0
    let lastFrameTimestamp = 0
    let lastDrawTimestamp = 0
    let reducedMotion = motionPreference.matches
    let pointerInteractionEnabled = pointerPreference.matches
    let canvasVisible = true
    let pageVisible = document.visibilityState === "visible"
    let quality: RoadSceneQuality = 0
    const drawSamples: number[] = []

    const isCanvasActive = () => canvasVisible && pageVisible

    const resetPointerInteraction = () => {
      pointer.x = -1000
      pointer.y = -1000
      roadResponse.fill(0)
      headlightProximity.fill(0)
      flashStates.forEach((state) => {
        state.wasNear = false
        state.startedAt = Number.NEGATIVE_INFINITY
      })
    }

    const draw = (timestamp: number) => {
      if (!width || !height) return 0
      const drawStartedAt = performance.now()
      const deltaMs = lastFrameTimestamp ? Math.min(timestamp - lastFrameTimestamp, 80) : 16.7
      lastFrameTimestamp = timestamp
      const time = reducedMotion ? 0 : timestamp / 1000
      context.fillStyle = scenePalette.background
      context.fillRect(0, 0, width, height)

      ROUTES.forEach((route, index) => {
        const points = routePoints[index]
        const pointerInside = pointerInteractionEnabled
          && pointer.x >= 0 && pointer.x <= width && pointer.y >= 0 && pointer.y <= height
        let target = 0
        if (quality < 2 && !reducedMotion && pointerInside) {
          let nearestDistance = Number.POSITIVE_INFINITY
          for (const [x, y] of points) {
            nearestDistance = Math.min(nearestDistance, Math.hypot(pointer.x - x, pointer.y - y))
          }
          target = smoothstep(1 - nearestDistance / ROAD_HOVER_RADIUS)
        }
        const current = roadResponse[index]
        const easing = 1 - Math.exp(-deltaMs / 120)
        roadResponse[index] = quality < 2 ? current + (target - current) * easing : 0
        if (quality < 2) {
          drawRoadProximity(
            context,
            points,
            [pointer.x, pointer.y],
            roadResponse[index],
          )
        }

        routePath(context, route, width, height)
        context.lineCap = "round"
        context.lineJoin = "round"
        context.setLineDash([])
        context.strokeStyle = scenePalette.roadShoulder
        context.lineWidth = 40
        context.stroke()
        routePath(context, route, width, height)
        context.strokeStyle = scenePalette.roadSurface
        context.lineWidth = 34
        context.stroke()
        routePath(context, route, width, height)
        context.strokeStyle = index === 1
          ? scenePalette.roadCenter
          : scenePalette.routeMuted
        context.lineWidth = 1.5
        context.stroke()
        routePath(context, route, width, height)
        context.setLineDash([8, 17])
        context.strokeStyle = index === 0
          ? scenePalette.routeAccent
          : scenePalette.routeMuted
        context.lineWidth = 1.5
        context.stroke()
        context.setLineDash([])
      })

      ROUTES.forEach((route, index) => {
        const progress = ((time * 0.035 + index * 0.31) % 1 + 1) % 1
        const car = sampleRoute(route, progress, width, height)
        const magnitude = Math.hypot(car.dx, car.dy) || 1
        const normalX = -car.dy / magnitude
        const normalY = car.dx / magnitude
        const pointerInside = pointerInteractionEnabled
          && pointer.x >= 0 && pointer.x <= width && pointer.y >= 0 && pointer.y <= height
        const mousePull = pointerInside
          ? Math.max(0, 1 - Math.hypot(pointer.x - car.x, pointer.y - car.y) / 240)
            * ((pointer.x - car.x) * normalX + (pointer.y - car.y) * normalY)
          : 0
        const mouseShift = Math.max(-8, Math.min(8, mousePull * 0.06))
        const laneChange = Math.sin(time * 1.2 + index * 2.1) * 4 + mouseShift
        const bob = reducedMotion ? 0 : Math.sin(time * 3.2 + index) * 2.5
        const x = car.x + normalX * laneChange
        const y = car.y + normalY * laneChange + bob
        if (quality === 0) {
          const flashState = flashStates[index]
          const headlightDistance = Math.hypot(pointer.x - x, pointer.y - y)
          const isNear = !reducedMotion && pointerInside && headlightDistance <= HEADLIGHT_RADIUS
          if (isNear && !flashState.wasNear) {
            flashState.startedAt = timestamp
          }
          flashState.wasNear = isNear
          const targetProximity = isNear ? smoothstep(1 - headlightDistance / HEADLIGHT_RADIUS) : 0
          const currentProximity = headlightProximity[index]
          const proximityEase = 1 - Math.exp(-deltaMs / (targetProximity < currentProximity ? 170 : 90))
          headlightProximity[index] = currentProximity + (targetProximity - currentProximity) * proximityEase
          const flash = doubleFlashIntensity(timestamp - flashState.startedAt)
          drawHeadlights(context, x, y, car.angle, flash * headlightProximity[index])
        } else {
          flashStates[index].wasNear = false
          headlightProximity[index] = 0
        }
        drawCar(
          context,
          x,
          y,
          car.angle + Math.max(-0.09, Math.min(0.09, mousePull * 0.0015)),
          scenePalette.carColors[index],
          scenePalette.carShadow,
        )
      })
      return performance.now() - drawStartedAt
    }

    const updateScenePalette = () => {
      const styles = getComputedStyle(canvas)
      const readColor = (name: string, fallback: string) =>
        styles.getPropertyValue(name).trim() || fallback
      scenePalette.background = readColor("--road-scene-background", DEFAULT_SCENE_PALETTE.background)
      scenePalette.roadShoulder = readColor("--road-scene-shoulder", DEFAULT_SCENE_PALETTE.roadShoulder)
      scenePalette.roadSurface = readColor("--road-scene-surface", DEFAULT_SCENE_PALETTE.roadSurface)
      scenePalette.roadCenter = readColor("--road-scene-center", DEFAULT_SCENE_PALETTE.roadCenter)
      scenePalette.routeAccent = readColor("--road-scene-accent", DEFAULT_SCENE_PALETTE.routeAccent)
      scenePalette.routeMuted = readColor("--road-scene-muted", DEFAULT_SCENE_PALETTE.routeMuted)
      scenePalette.carColors = CAR_COLORS.map((fallback, index) =>
        readColor(`--road-scene-car-${index + 1}`, fallback),
      )
      scenePalette.carShadow = readColor("--road-scene-car-shadow", DEFAULT_SCENE_PALETTE.carShadow)
    }

    const animate = (timestamp: number) => {
      if (quality === 3 && timestamp - lastDrawTimestamp < 1000 / 30) {
        frame = window.requestAnimationFrame(animate)
        return
      }

      lastDrawTimestamp = timestamp
      drawSamples.push(draw(timestamp))
      if (drawSamples.length > 12) drawSamples.shift()
      const nextQuality = nextRoadSceneQuality(drawSamples, quality)
      if (nextQuality !== quality) {
        quality = nextQuality
        drawSamples.length = 0
        if (quality >= 2) resize()
      }
      if (!reducedMotion && isCanvasActive()) frame = window.requestAnimationFrame(animate)
    }

    const resize = () => {
      const bounds = canvas.getBoundingClientRect()
      width = bounds.width
      height = bounds.height
      const dprLimit = quality >= 3 ? 1 : quality >= 2 ? 1.5 : 2
      const dpr = Math.min(window.devicePixelRatio || 1, dprLimit)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      context.setTransform(dpr, 0, 0, dpr, 0, 0)
      routePoints = ROUTES.map((route) => sampleRoutePoints(route, width, height))
      if (reducedMotion && isCanvasActive()) draw(0)
    }

    const startAnimation = () => {
      if (frame) window.cancelAnimationFrame(frame)
      frame = 0
      lastFrameTimestamp = 0
      lastDrawTimestamp = 0
      if (!isCanvasActive()) return
      if (reducedMotion) draw(0)
      else frame = window.requestAnimationFrame(animate)
    }

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") {
        resetPointerInteraction()
        return
      }
      if (!pointerInteractionEnabled || !canvasVisible) return
      const bounds = canvas.getBoundingClientRect()
      pointer.x = event.clientX - bounds.left
      pointer.y = event.clientY - bounds.top
    }
    const onPointerPreferenceChange = (event: MediaQueryListEvent) => {
      pointerInteractionEnabled = event.matches
      if (!pointerInteractionEnabled) resetPointerInteraction()
    }
    const onMotionPreferenceChange = (event: MediaQueryListEvent) => {
      reducedMotion = event.matches
      if (reducedMotion) {
        roadResponse.fill(0)
        headlightProximity.fill(0)
        flashStates.forEach((state) => {
          state.wasNear = false
          state.startedAt = Number.NEGATIVE_INFINITY
        })
      }
      startAnimation()
    }
    const onVisibilityChange = () => {
      pageVisible = document.visibilityState === "visible"
      if (!pageVisible) resetPointerInteraction()
      startAnimation()
    }

    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(canvas)
    const themeObserver = themeAware
      ? new MutationObserver(() => {
          updateScenePalette()
          if (reducedMotion && isCanvasActive()) draw(0)
        })
      : null
    themeObserver?.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    })
    const intersectionObserver = new IntersectionObserver(([entry]) => {
      canvasVisible = entry.isIntersecting
      if (!canvasVisible) resetPointerInteraction()
      startAnimation()
    })
    intersectionObserver.observe(canvas)
    window.addEventListener("pointermove", onPointerMove, { passive: true })
    document.addEventListener("visibilitychange", onVisibilityChange)
    pointerPreference.addEventListener("change", onPointerPreferenceChange)
    motionPreference.addEventListener("change", onMotionPreferenceChange)
    if (themeAware) updateScenePalette()
    resize()
    startAnimation()

    return () => {
      resizeObserver.disconnect()
      themeObserver?.disconnect()
      intersectionObserver.disconnect()
      window.removeEventListener("pointermove", onPointerMove)
      document.removeEventListener("visibilitychange", onVisibilityChange)
      pointerPreference.removeEventListener("change", onPointerPreferenceChange)
      motionPreference.removeEventListener("change", onMotionPreferenceChange)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full"
    />
  )
}
