import { strict as assert } from 'node:assert'
import { test } from 'node:test'

import { areaAt, chooseSpawn } from '../lib/hall-spawn'
import { ALL_PLACES, inside, spawnOf } from '../lib/hall-zones'

const entrances = [...ALL_PLACES.map(p => p.spawn), inside('pool'), inside('gym'), inside('hall')]

test('图书馆共用容量，运动场馆独立计数', () => {
  assert.equal(areaAt(spawnOf('学习搭子')), areaAt(spawnOf('考研搭子')))
  assert.notEqual(areaAt(inside('gym')), areaAt(inside('pool')))
  assert.notEqual(areaAt(inside('stadium')), areaAt(inside('pool')))
})

test('唯一空闲区域优先，等人数时允许不同随机结果', () => {
  for (const point of entrances) {
    const busy = entrances.filter(p => areaAt(p) !== areaAt(point))
    assert.equal(areaAt(chooseSpawn(busy)), areaAt(point))
  }
  assert.notEqual(areaAt(chooseSpawn([], () => 0)), areaAt(chooseSpawn([], () => 0.99)))
})

test('连续 100 次落点分散，达到软上限后仍能入场', () => {
  const points: ReturnType<typeof chooseSpawn>[] = []
  const counts = new Map<ReturnType<typeof areaAt>, number>()
  for (let i = 1; i <= 200; i++) {
    const point = chooseSpawn(points)
    points.push(point)
    const id = areaAt(point)
    assert.ok(id)
    counts.set(id, (counts.get(id) ?? 0) + 1)
    if (i === 100) {
      assert.equal(counts.size, 13)
      assert.equal(Math.max(...counts.values()) - Math.min(...counts.values()), 1)
    }
    if (i === 186) {
      assert.equal(counts.get('library'), 10)
      assert.equal(counts.get('pool'), 12)
      assert.equal(counts.get('canteen'), 15)
      assert.equal(counts.get('plaza'), 20)
    }
  }
})
