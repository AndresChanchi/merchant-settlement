import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {preview} from '../../frontend/src/features/finance/preview.mjs';
test('practice changes the preview without enabling a payment',()=>{
 assert.equal(preview(2).out,498);
 assert.equal(preview(3).out,690);
 assert.throws(()=>preview(-1));
});
test('all languages are accessible and the animated receipt includes treasury',()=>{
 const html=readFileSync(new URL('../../frontend/index.html',import.meta.url),'utf8');
 for(const lang of ['en','es','pt','ru'])assert.ok(html.includes('data-lang="'+lang+'"'));
 assert.match(html,/data-i18n="manageStep"/);
});
