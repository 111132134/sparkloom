const test = require('node:test')
const assert = require('node:assert/strict')
const e = require('./engine')()

test('所有示例使用当前参数格式，生成的粒子可复现', () => {
  for (const key of Object.keys(e.presets)) {
    const p = e.parse(require('./examples/' + key + '.json'))
    assert.deepEqual(p, e.preset(key))
    const a = e.emit(p)
    assert.equal(a.length, p.rate * e.duration)
    assert.deepEqual(a, e.emit(p))
    assert.notDeepEqual(a[0], e.emit({ ...p, seed: p.seed + 1 })[0])
    assert.deepEqual(e.at(p, a, 0), e.at(p, a, e.duration))
    for (const { x, y, f } of e.at(p, a, 2.3)) {
      assert.ok(Number.isFinite(x) && Number.isFinite(y) && f >= 0 && f < 1)
    }
  }
})
test('回放可逆，越过循环边界仍能看到上一轮发射的粒子', () => {
  const p = e.preset('paper')
  const a = e.emit(p)
  const before = e.at(p, a, 1.5)
  e.at(p, a, 4.25)
  assert.deepEqual(e.at(p, a, 1.5), before)
  const b = { ...a[0], birth: 5.75, life: 0.5 }
  assert.equal(e.at(p, [b], 0)[0].age, 0.25)
  assert.equal(e.at(p, [b], 0.25).length, 0)
})
test('初速为零时风速和重力仍能独立改变坐标', () => {
  const p = { ...e.preset('iron'), wind: -50, gravity: 400 }
  const b = { x: 100, y: 60, vx: 0, vy: 0 }
  assert.deepEqual(e.point(p, b, 0), [100, 60])
  assert.deepEqual(e.point(p, b, 0.5), [75, 110])
})
test('未知预设、坏颜色、越界和小数精度错误会被拒绝', () => {
  const p = e.preset('firefly')
  for (const field of [
    { type: 'constructor' },
    { colors: ['#ffffff'] },
    { colors: ['#000000', '#000000', '</script>'] },
    { seed: 0 },
    { rate: 300.1 },
    { x: 1.5 },
    { gravity: Infinity },
    { life: 0.251 },
    { size: -1 },
    { speed: '100' },
  ]) {
    assert.throws(() => e.parse({ ...p, ...field }))
  }
  assert.throws(() => e.parse(null))
})
test('种子和发射量不接受靠近整数的小数', () => {
  const p = e.preset('iron')
  assert.throws(() => e.parse({ ...p, seed: 7.000000001 }))
  assert.throws(() => e.parse({ ...p, rate: 5.000000001 }))
  assert.equal(e.emit(e.parse({ ...p, seed: 99999999, rate: 5 })).length, 30)
})
