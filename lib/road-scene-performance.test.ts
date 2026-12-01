import { describe, expect, it } from "vitest"
import { nextRoadSceneQuality } from "./road-scene-performance"

describe("nextRoadSceneQuality", () => {
  it("waits for a full sample window before changing quality", () => {
    expect(nextRoadSceneQuality(Array(11).fill(20), 0)).toBe(0)
  })

  it("degrades one level only after repeated slow draws", () => {
    expect(nextRoadSceneQuality([20, 20, 20, 20, 20, 20, 20, 20, 5, 5, 5, 5], 0)).toBe(1)
    expect(nextRoadSceneQuality([20, 20, 20, 20, 20, 20, 20, 5, 5, 5, 5, 5], 0)).toBe(0)
  })

  it("stops at the lowest quality level", () => {
    expect(nextRoadSceneQuality(Array(12).fill(20), 2)).toBe(3)
    expect(nextRoadSceneQuality(Array(12).fill(20), 3)).toBe(3)
  })
})
