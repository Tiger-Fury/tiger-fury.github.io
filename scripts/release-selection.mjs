export function stableReleases(releases) {
 return releases.filter(r=>!r.draft&&!r.prerelease&&r.published_at).sort((a,b)=>b.published_at.localeCompare(a.published_at));
}
export function normalizeRelease(repo,r,assets=r.assets) {
 return {repo,tag:r.tag_name,title:r.name||r.tag_name,publishedAt:r.published_at,url:r.html_url,assets:assets.map(a=>({name:a.name,url:a.browser_download_url}))};
}
export function selectGameRelease(target,releases) {
 const stable=stableReleases(releases);
 for(const r of stable) {
  const assets=r.assets.filter(a=>{const name=a.name.toLowerCase();return target.prefix ? name===target.dll || (name.startsWith(target.prefix)&&name.endsWith('.zip')) : name.endsWith('.zip');});
  if(assets.length){
   // Optional add-ons normally belong to the same release. A target may
   // explicitly pin a compatible earlier stable add-on (e.g. Torrente Spanish).
   const matchesPrefix=(a,prefix)=>a.name.toLowerCase().endsWith('.zip')&&a.name.toLowerCase().startsWith(prefix);
   const prefixes=target.additionalPrefixes??[];
   const selected=r.assets.filter(a=>assets.includes(a)||prefixes.some(prefix=>matchesPrefix(a,prefix)));
   const fallback=stable.find(old=>old.tag_name===target.additionalFallbackTag&&old.published_at<=r.published_at);
   if(fallback&&fallback!==r){
    for(const prefix of prefixes){
     if(!selected.some(a=>matchesPrefix(a,prefix))){
      selected.push(...fallback.assets.filter(a=>matchesPrefix(a,prefix)&&!selected.some(existing=>existing.name===a.name)));
     }
    }
   }
   return normalizeRelease(target.repo,r,selected);
  }
 }
 throw new Error(`No stable download found for ${target.slug}; existing snapshot preserved.`);
}
export async function fetchAllReleases(repo,fetchPage) {
 const releases=[];
 for(let page=1;;page++){
  const batch=await fetchPage(repo,page);
  if(!Array.isArray(batch))throw new Error(`Invalid release response for ${repo}`);
  releases.push(...batch);
  if(batch.length<100)return releases;
 }
}
