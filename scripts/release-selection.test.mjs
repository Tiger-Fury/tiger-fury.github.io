import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {selectGameRelease,fetchAllReleases} from './release-selection.mjs';
const targets=JSON.parse(await readFile(new URL('../src/data/release-targets.json',import.meta.url),'utf8'));
function release(tag,date,names,flags={}) {
 return {tag_name:tag,name:tag,published_at:date,html_url:`https://github.com/example/releases/${tag}`,assets:names.map(name=>({name,browser_download_url:`https://github.com/example/${name}`})),...flags};
}
test('separate DLL releases keep each game latest download',()=>{
 const history=[release('ttb','2026-10-26',['SufferingTTBInput.dll']),release('suffering','2026-10-25',['SufferingXInput.dll']),release('old','2026-10-22',['RetroInput-The-Suffering-v1.0.1-Win32.zip','RetroInput-The-Suffering-Ties-That-Bind-v1.0.1-Win32.zip'])];
 assert.equal(selectGameRelease(targets[0],history).tag,'suffering');
 assert.deepEqual(selectGameRelease(targets[1],history).assets.map(a=>a.name),['SufferingTTBInput.dll']);
});
test('combined packages match only their game; previews, drafts and unrelated assets are skipped',()=>{
 const history=[release('preview','2026-10-29',['SufferingXInput.dll'],{prerelease:true}),release('draft','2026-10-28',['SufferingXInput.dll'],{draft:true}),release('notes','2026-10-27',['SHA256SUMS.txt','UnknownGame.dll']),release('stable','2026-10-22',['RetroInput-The-Suffering-v1.0.1-Win32.zip','RetroInput-The-Suffering-Ties-That-Bind-v1.0.1-Win32.zip'])];
 assert.deepEqual(selectGameRelease(targets[0],history).assets.map(a=>a.name),['RetroInput-The-Suffering-v1.0.1-Win32.zip']);
 assert.equal(selectGameRelease(targets[1],history).tag,'stable');
});
test('missing game download fails rather than assigning another game DLL',()=>{
 assert.throws(()=>selectGameRelease(targets[0],[release('ttb','2026-10-26',['SufferingTTBInput.dll'])]),/No stable download/);
});
test('history is paginated beyond 100 releases',async()=>{
 const calls=[];const all=await fetchAllReleases('repo',async(_,page)=>{calls.push(page);return page===1?Array(100).fill({}):[release('older','2026-01-01',[])]});
 assert.deepEqual(calls,[1,2]);assert.equal(all.length,101);
});

test('Torrente add-on accompanies its primary package without selecting other games or add-on-only releases',()=>{
 const target=targets.find(t=>t.slug==='torrente-3');
 const history=[release('language-only','2026-12-05',['Torrente-3-Spanish-Language-Pack-v0.2.zip']),release('torrente','2026-12-04',['RetroInput-Torrente-3-v1.1.0-Fix-Pack-Win32.zip','Torrente-3-Spanish-Language-Pack-v0.1-Test1.zip','SufferingXInput.dll','SHA256SUMS.txt'])];
 const selected=selectGameRelease(target,history);
 assert.equal(selected.tag,'torrente');
 assert.deepEqual(selected.assets.map(a=>a.name),['RetroInput-Torrente-3-v1.1.0-Fix-Pack-Win32.zip','Torrente-3-Spanish-Language-Pack-v0.1-Test1.zip']);
 assert.equal(selectGameRelease(target,[release('adapter','2026-12-06',['Torrente3Input.asi'])]).assets[0].name,'Torrente3Input.asi');
 assert.equal(selectGameRelease(target,[release('plain','2026-12-04',['RetroInput-Torrente-3-v1.1.0-Fix-Pack-Win32.zip'])]).assets.length,1);
});

test('Torrente retains explicitly pinned compatible Spanish add-on when the primary fix updates',()=>{
 const target=targets.find(t=>t.slug==='torrente-3');
 const history=[
  release('torrente3-v1.1.1','2026-12-29',['RetroInput-Torrente-3-v1.1.1-Fix-Pack-Win32.zip','SHA256SUMS.txt','SufferingXInput.dll']),
  release('torrente3-v1.1.0','2026-12-04',['RetroInput-Torrente-3-v1.1.0-Fix-Pack-Win32.zip','Torrente-3-Spanish-Language-Pack-v0.1-Test1.zip','SHA256SUMS.txt']),
  release('other','2026-12-20',['Torrente-3-Spanish-Language-Pack-v0.9.zip'])
 ];
 const chosen=selectGameRelease(target,history);
 assert.equal(chosen.tag,'torrente3-v1.1.1');
 assert.deepEqual(chosen.assets.map(a=>a.name),['RetroInput-Torrente-3-v1.1.1-Fix-Pack-Win32.zip','Torrente-3-Spanish-Language-Pack-v0.1-Test1.zip']);
 assert.equal(chosen.assets[1].url,'https://github.com/example/Torrente-3-Spanish-Language-Pack-v0.1-Test1.zip');
 const newestWithAddon=release('torrente3-v1.2.0','2027-01-01',['RetroInput-Torrente-3-v1.2.0-Fix-Pack-Win32.zip','Torrente-3-Spanish-Language-Pack-v0.2.zip']);
 assert.deepEqual(selectGameRelease(target,[newestWithAddon,...history]).assets.map(a=>a.name),newestWithAddon.assets.map(a=>a.name));
 const noFallback={...target,additionalFallbackTag:undefined};
 assert.equal(selectGameRelease(noFallback,history).assets.length,1);
 assert.equal(selectGameRelease(target,[history[0],{...history[1],draft:true}]).assets.length,1);
});
