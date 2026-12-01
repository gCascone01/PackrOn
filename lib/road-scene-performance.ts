export type RoadSceneQuality = 0 | 1 | 2 | 3

const SAMPLE_WINDOW = 12
const SLOW_DRAW_MS = 10
const SLOW_SAMPLE_COUNT = 8

export function nextRoadSceneQuality(
  samples: number[],
  currentQuality: RoadSceneQuality,
): RoadSceneQuality {
  if (currentQuality === 3 || samples.length < SAMPLE_WINDOW) return currentQuality

  const recentSamples = samples.slice(-SAMPLE_WINDOW)
  const slowSamples = recentSamples.filter((duration) => duration > SLOW_DRAW_MS).length
  if (slowSamples < SLOW_SAMPLE_COUNT) return currentQuality

  switch (currentQuality) {
    case 0:
      return 1
    case 1:
      return 2
    case 2:
      return 3
  }
}
