import assert from 'node:assert/strict'
import test from 'node:test'
import { fingerJoint, handPose, interpolatePose, knuckles, thumb, type Pose } from '../src/handPose.ts'

const home = [0, 1, 2, 3].map(x => ({ x, y: 0 }))
const rest = handPose(home, -1, undefined, 1)

test('the four fingertips rest on their home keys and the thumb rests on Space', () => {
  assert.deepEqual(rest.tips.slice(0, thumb), home)
  assert.equal(rest.tips[thumb].y, 2)
  assert.ok(rest.tips[thumb].x > 3 && rest.tips[thumb].x < 4.5)
  assert.deepEqual(handPose(home, 2, home[2], 1), rest)
})

test('the palm follows long reaches without stretching the active finger', () => {
  for (const aspect of [0.9, 1.65]) {
    const length = (pose: Pose, i: number) => Math.hypot(
      (pose.tips[i].x - pose.palm.x - knuckles[i].x) * aspect,
      pose.tips[i].y - pose.palm.y - knuckles[i].y,
    )
    const reaches = [
      { i: 0, key: { x: -2.7, y: -1 } },
      { i: 0, key: { x: -2.1, y: 1 } },
      { i: 3, key: { x: 4.8, y: -2 } },
      { i: 2, key: { x: 1.2, y: -2 } },
    ]
    for (const { i, key } of reaches) {
      const pose = handPose(home, i, key, aspect)
      assert.deepEqual(pose.tips[i], key)
      assert.equal(pose.tips[thumb].y, 2)
      assert.notDeepEqual(pose.palm, rest.palm)
      assert.ok(length(pose, i) <= length(rest, i) * 1.24 + 1e-6)
    }
  }
})

test('a quick change of direction starts from the current hand position', () => {
  const top = handPose(home, 3, { x: 4.8, y: -2 }, 1.65)
  const bottom = handPose(home, 3, { x: 4.4, y: 1 }, 1.65)
  const midway = interpolatePose(rest, top, 0.5)
  assert.deepEqual(interpolatePose(midway, bottom, 0), midway)
  assert.equal(midway.palm.y, top.palm.y / 2)
  assert.equal(midway.tips[3].y, -1)
  assert.ok(bottom.tips[thumb].y > 2 && bottom.tips[thumb].y < 2.4)
})

test('the resting joints arch above the fingertips and open up on long reaches', () => {
  for (const aspect of [0.9, 1.65]) {
    const joints = home.map((tip, i) => fingerJoint(i, tip, aspect))
    assert.ok(joints.every(joint => joint.y < -0.5))
    assert.ok(joints[2].y < joints[0].y)
    const pose = handPose(home, 3, { x: 4.8, y: -2 }, aspect)
    const tip = { x: pose.tips[3].x - pose.palm.x, y: pose.tips[3].y - pose.palm.y }
    assert.ok(fingerJoint(3, tip, aspect).y > 0)
  }
})
