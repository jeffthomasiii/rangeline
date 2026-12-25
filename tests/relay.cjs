// Synthetic flat-ground fixtures. No browser storage or network requests.
const vm = require('node:vm')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const source = ['dist/app.js','dist/relay.js'].map(file => fs.readFileSync(file,'utf8')).join('\n')
vm.runInNewContext(source + `
;(async () => {
  s.hills = false
  const point = destination(s.p,0,2)
  assert.equal((await assess(s,point,epoch)).legs.length,1)
  sites = [{id:'test',p:destination(s.p,0,1),out:462.55,watts:10,height:50,gain:2,loss:1,sensitivity:-115}]
  s.relay = 'test'
  const report = await assess(s,point,epoch)
  const rows = report.legs.flatMap(l => l.rows)
  assert.equal(rows.length,4)
  assert.equal(rows.map(row => row.f).join(','),'467.55,462.55,467.55,462.55')
  assert.equal(report.margin,Math.min(...rows.map(row => row.margin)))
  const bands = await relayContours(s,epoch)
  assert.equal(bands.med.length,3)
  assert.ok(bands.med.every(Number.isFinite))
  sites[0].watts = null
  assert.equal(await relayContours(s,epoch),null)
  assert.equal((await assess(s,point,epoch)).margin,null)
})()
`, {window:{}, document:{querySelector(){return {}}}, structuredClone, console, assert})
  .then(() => console.log('Route tests passed'))
  .catch(error => {console.error(error); process.exitCode = 1})
