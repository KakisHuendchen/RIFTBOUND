// Pin the example in the README to the actual calculator.
const assert = require('node:assert/strict')
const lab = require('../build/engine')
const init = lab.pack()
const sample = lab.pack()
sample.config.boost[4] = 40
lab.load(sample)
assert.equal(lab.home().average, '181.9')
sample.rate = 68
lab.load(sample)
assert.equal(lab.home().average, '180.1')
lab.load(init)
assert.equal(lab.home().monster, '锁刃龙')
assert.equal(lab.home().tier, '历战王')
assert.equal(lab.home().mode, 1)
lab.change('pin', '头部')
assert.equal(lab.impact().value, '596.1')
assert.equal(lab.home().all, '620.9')
assert.deepEqual(lab.panel('right', 2)[0].rows
  .filter(row => row.key.startsWith('hit.')).map(row => row.value),
  ['锁翼刃 双刃', '头部', '锁翼刃 双刃'])
lab.change('pin', '锁翼刃')
assert.equal(lab.impact().value, '634.6')
assert.equal(lab.home().all, '620.9')
console.log('README example verified')

const summary = lab.panel('right', 0)[1].rows
assert.deepEqual([summary[0].value, summary[1].value, lab.home().average],
  ['172.1', '197.7', '191.3'])
assert.equal(lab.home().rate, 75)
assert.equal(lab.home().sec, 3.14)
assert.equal((596.1 / 3.14).toFixed(1), '189.8')
assert.equal((620.9 / 3.34).toFixed(1), '185.9')
const wing = lab.choices('part').items.find(([, name]) => name === '翼')[0]
lab.change('hit.1', wing)
assert.equal(lab.home().all, '573.2')
const hits = lab.panel('right', 2)[0].rows.filter(row => row.key.startsWith('hit.'))
assert.deepEqual(hits.map(row => row.note.match(/会心 (\d+%)/)[1]), ['100%', '82%', '100%'])
assert.match(hits[1].note, /肉质 38　吸收 4　弱特 \+0%/)
for (const [name, tier, values] of [
  ['煌雷龙', '历战王', [50, 5, 15, 0, 20, 5]],
  ['泡狐龙', '普通', [45, 5, 0, 10, 5, 8]],
  ['冻峰龙', '历战王', [45, 20, 5, 5, 0, 5]]
]) {
  lab.change('hunt', lab.choices('hunt').items.find(row => row[1] === name)[0])
  lab.change('tier', lab.choices('tier').items.find(row => row[1] === tier)[0])
  lab.change('pin', '头部')
  assert.deepEqual(lab.home().hz.slice(2), values)
}
console.log('Manual path, weighted DPS and mobile examples verified')
