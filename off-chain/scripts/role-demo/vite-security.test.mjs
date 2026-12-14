import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read = name => readFileSync(new URL('../../'+name,import.meta.url),'utf8')
test('build and test share the reviewed Vite version including CVE-2026-140097 fix',()=>{
 const version=JSON.parse(read('package.json')).devDependencies.vite
 assert.equal(version,'6.4.6')
 const resolved=[...read('bun.lock').matchAll(/\["vite@([^"]+)"/g)].map(m=>m[1])
 assert.deepEqual([...new Set(resolved)],[version])
 assert.equal(JSON.parse(read('node_modules/vite/package.json')).version,version)
})
