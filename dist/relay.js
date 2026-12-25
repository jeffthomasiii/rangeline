'use strict'
// The shared setup stores only a local ID. Repeater specifications stay out of field exports.
let sites=read('relaySites',[]), showReports=false, routeCompare=false
let savedRoutes=read('relayPairs',[]), routeEnd=null
const accessOptions=['Access unknown','Open access','Permission required','Permission requested','Access approved','Receive only']
const siteFields=[
 ['watts','Output (W)',0.01,50],['height','Height above ground (ft)',1,3000],
 ['gain','Gain (dBi)',-15,30],['loss','Feedline / duplexer loss (dB)',0,40],
 ['sensitivity','Sensitivity (dBm)',-160,-40]
]
const siteFor=o=>sites.find(r=>r.id===o.relay)
const ready=r=>!!r && Number.isFinite(r.out) && siteFields.every(([k])=>Number.isFinite(r[k]))
const relayRadio=r=>({t:'tower',inside:false,v:siteFields.map(([k])=>r[k])})
const pairText=f=>f?'R receives '+(f+5).toFixed(4)+' · sends '+f.toFixed(4)+' MHz':'Frequency pair unknown'
const siteOptions=(o,direct=false)=>(direct?'<option value="">Direct</option>':'')+
  (o.relay&&!siteFor(o)?'<option selected value="pending">Choose a repeater</option>':'')+
  sites.map(r=>`<option value="${esc(r.id)}" ${r.id===o.relay?'selected':''}>${esc(r.name)}</option>`).join('')
function changeRoute(id){
 s.relay=id
 if(id)save('lastRelay',id)
 pair=null;move='';render()
}
function routeControls(){
 const r=siteFor(s)
 return `<div class="routeMode"><button aria-pressed="${!s.relay}" onclick="changeRoute('')">Direct</button>
 <button aria-pressed="${!!s.relay}" onclick="changeRoute(sites.find(r=>r.id===read('lastRelay',''))?.id||sites[0]?.id||'pending')">Via Repeater</button></div>
 ${s.relay?`<div class="relayBox">
 ${sites.length?`<select aria-label="Repeater library" onchange="changeRoute(this.value)">${siteOptions(s)}</select>`:''}
 ${r?`<small>${esc(r.access)} · ${r.quality}<br>${pairText(r.out)}</small>
 ${ready(r)?'':'<small>Missing specifications. Only known locations and any published radius will be shown.</small>'}`:'<p>Add a site to plan a route through a repeater.</p>'}
 <div class="actions">${btn('+ Add repeater','siteEditor(false)','bare')}${r?btn('Edit site','siteEditor(true)','bare'):''}</div>
 <small>Access is self-reported. Confirm owner terms independently.</small></div>`:''}`
}
function siteEditor(edit){
 const r=(edit&&siteFor(s))||{}
 const field=(key,title,min,max,required=false)=>`<label>${title}<input type="number" step="any" name="${key}" min="${min}" max="${max}" value="${r[key]??''}" placeholder="${required?'Required':'Unknown'}" ${required?'required':''}></label>`
 const pairs=Array.from({length:8},(_,i)=>(462.55+i*.025).toFixed(4))
 show(`<div class="siteEditor"><h2>${edit?'Edit repeater':'Add repeater'}</h2>
 <p>Saved in this browser. Only use public or shareable coordinates. Maps and elevation services receive location data. Leave private access codes out.</p>
 <label>Site name<input required maxlength="70" name="siteName" value="${esc(r.name||'')}"></label>
 <div class="mapHost">${mapHTML()}</div><small>Tap the map to place R or enter coordinates.</small>
 <div class="twoFields">${field('lat','Latitude',-80,80,true)}${field('lon','Longitude',-180,180,true)}</div>
 <label>Location accuracy<select name="quality">${opt(['Approximate','Confirmed location'],r.quality)}</select></label>
 <label>Access status<select name="access">${opt(accessOptions,r.access)}</select></label>
 ${field('radius','Published radius in miles (optional)',.01,500)}
 <small>Enter a radius only if specified. A published circle is a reference, never a measured result.</small>
 <details ${advanced||edit?'open':''}><summary>Technical settings · for estimates</summary>
 <label>GMRS output / input (MHz)<select name="out"><option value="">Unknown</option>${pairs.map((v,i)=>`<option value="${v}" ${+v===r.out?'selected':''}>Ch ${15+i} · ${v} / ${(+v+5).toFixed(4)}</option>`).join('')}</select></label>
 ${siteFields.map(a=>field(...a)).join('')}
 <small>Use antenna height above the site ground, not summit elevation. Gain and loss are shared in both directions. Leave anything unknown blank.</small></details>
 ${edit?'<button type="button" class="wide" onclick="removeSite()">Remove from library</button>':''}</div>`,f=>{
   const v=Object.fromEntries(f),name=v.siteName.trim()
   if(!name){dlg.querySelector('[name=siteName]').focus();return false}
   const id=r.id||crypto.randomUUID()
   const row={id,name,access:v.access,quality:v.quality}
   for(const key of ['lat','lon','radius','out',...siteFields.map(a=>a[0])])row[key]=v[key]===''?null:Number(v[key])
   row.p={lat:row.lat,lon:row.lon}
   const next=edit?sites.map(x=>x.id===id?row:x):[...sites,row]
   if(!save('relaySites',next))return false
   sites=next;changeRoute(id)
 })
 const host=dlg.querySelector('.map'),lat=dlg.querySelector('[name=lat]'),lon=dlg.querySelector('[name=lon]')
 host.querySelectorAll('button').forEach(b=>b.type='button')
 const m=makeMap(host,{...s,p:r.p||s.p},p=>{
   lat.value=p.lat.toFixed(6);lon.value=p.lon.toFixed(6);mark(false)
 })
 function mark(center){
   const p={lat:lat.valueAsNumber,lon:lon.valueAsNumber}
   m.picker=safeCoords(p.lat,p.lon)?p:null
   if(m.picker&&center)m.c=m.picker
   m.draw()
 }
 m.picking=true
 lat.onchange=lon.onchange=()=>mark(true)
 mark(false)
 dlg.onclose=()=>{maps=maps.filter(x=>x!==m);dlg.onclose=null}
}
function removeSite(){
 if(!confirm('Remove this site from the library? Saved tests retain their names and reports. Saved plans using it will need a new site.'))return
 const next=sites.filter(r=>r.id!==s.relay)
 if(save('relaySites',next)){sites=next;dlg.close();changeRoute(next[0]?.id||'pending')}
}

// Each hop uses the receiving end's sensitivity and the selected usable threshold.
// The frequency for a transmission to the tower is its input, 5 MHz above its output.
function legSpecs(o,r,remote){
 return r?[
  {...o,a:radioAt(o,remote),b:relayRadio(r),f:r.out+5},
  {...o,a:relayRadio(r),b:radioAt(o,remote),f:r.out}
 ]:[o,{...o,a:o.b,b:o.a}]
}
function radioAt(o,remote){return remote?o.b:o.a}
async function assessLeg(o,point,remote,id){
 const r=siteFor(o),to=r?r.p:point,from=r&&remote?point:o.p
 const [km,bearing]=geo(from,to)
 const label=r?(remote?'B':'A'):'A',other=r?'R':'B'
 const info={km,label,other}
 if(km<.1||km>160)return {...info,error:'Outside the 0.1–160 km profile range'}
 if(o.relay&&!ready(r))return {...info,error:'Unknown · add technical settings'}
 const legs=legSpecs(o,r,remote)
 const ds=Array.from({length:100},(_,i)=>km*i/99)
 let z=null
 if(o.hills)try{z=await elevations(ds.map(d=>destination(from,bearing,d)),id)}catch{return {...info,error:'Unknown · terrain unavailable'}}
 const rows=legs.map((spec,i)=>{
   const b=budget(spec)
   const profile=z?path(legs[0].f===spec.f?legs[0]:{...legs[0],f:spec.f},km,z,ds):null
   const dbm=b.ab-b.loss(km)-(profile?.extra||0)
   const margin=dbm-Math.max(o.th[1],spec.b.v[4])
   return {way:i?other+' → '+label:label+' → '+other,margin,dbm,profile,f:spec.f,beyond:!z&&km>b.horizon}
 })
 return {...info,rows}
}
async function assess(o,point,id){
 if(o.relay&&!siteFor(o))return {legs:[],status:'Choose a repeater'}
 const legs=[await assessLeg(o,point,false,id)]
 if(o.relay&&id===epoch)legs.push(await assessLeg(o,point,true,id))
 const rows=legs.flatMap(l=>l.rows||[])
 const weakest=rows.slice().sort((a,b)=>a.margin-b.margin)[0]
 const beyond=rows.some(x=>x.beyond)
 const margin=legs.some(l=>l.error)||beyond?null:weakest?.margin
 return {legs,margin,status:beyond?'Beyond flat radio horizon':margin==null?'Estimate incomplete':(margin>=0?'Meets Usable threshold':'Below Usable threshold')+' · '+weakest.way+' limits the route'}
}
function reportHTML(result){
 return `<p class="callout">${result.status}</p>`+result.legs.map(l=>`<section><h3>${l.label} ↔ ${l.other} · ${num(l.km*miles)} mi</h3>
 ${l.error||l.rows.map(v=>`<div class="leg"><b>${v.way}</b><span>${v.beyond?'Beyond horizon':(v.margin>=0?'+':'')+v.margin.toFixed(1)+' dB'}</span></div>
 <small>${v.f.toFixed(4)} MHz · ${v.profile?(v.profile.v>=0?'Blocked line of sight':v.profile.v>-.6*Math.SQRT2?'Partial Fresnel obstruction':'Clear at sampled points'):'Flat estimate'}</small>`).join('')}</section>`).join('')
}
function relayHelp(){
 show(`<h2>How the link works</h2>
 <p>A and B each need to reach R and hear its reply. Hearing the repeater alone only verifies reception.</p>
 <p>The map bands show where radio B could reach the tower and receive its output. A is checked separately. A dashed circle is the entered published radius. Field dots are individual observations, not a continuous coverage area.</p>
 <p>Path Analysis checks 100 points per leg when hills are enabled. The model uses the same environment and terrain loss as Direct. Each direction uses its own frequency, transmitter power and receiver sensitivity.</p>
 <p>Margin is estimated received power minus the stricter of the Usable threshold and receiver sensitivity. Positive values have headroom. The lowest margin limits the conversation. Flat mode applies the radio horizon. Radial estimates stop at the first weak sample, so a selected point beyond a ridge may differ.</p>
 <p>Approximate coordinates, interference, antenna patterns, site access, equipment faults and actual repeater operation can all affect results. Confirm both directions in the field.</p>`)
}

// Coverage contours describe R ↔ B. A's fixed path is evaluated separately.
async function relayContours(o,id){
 const r=siteFor(o)
 if(!ready(r))return null
 const [up,down]=legSpecs(o,r,true)
 // Both radial profiles start at R. Use the reverse budget for the uplink.
 const first=await coverage({...down,p:r.p},id,'ab')
 if(epoch!==id)return null
 const second=await coverage({...down,p:r.p,f:up.f},id,'ba')
 if(first.fail||second.fail)return {fail:true}
 const rings=first.r.map((a,k)=>a.map((x,i)=>Math.min(x,second.r[k][i])))
 const med=rings.map(a=>{const q=[...a].sort((a,b)=>a-b);return .5*(q[o.n/2]+q[o.n/2-1])*miles})
 return {...first,r:rings,med}
}
function fieldLayer(o){
 const tests=logs.filter(v=>v.p&&(v.o?.relay||'')===(o.relay||'') && geo(v.o.p,o.p)[0]<.1)
 return `<label class="row"><span>Field observations (${tests.length})</span><input type="checkbox" class="toggle auto" ${showReports?'checked':''} onchange="showReports=this.checked;render()"></label>
 ${showReports?'<small>Same route type, site and A within 100 m. Equipment may differ. ✓ Two-way · ↓ Receive only · × No contact · ? Inconclusive</small>':''}`
}
function drawRoute(m,ctx,px,el,o){
 const r=siteFor(o),rp=m.picking?m.picker:r?.p
 function stroke(points,color,dash){
   ctx.beginPath()
   points.forEach((p,i)=>i?ctx.lineTo(...px(p)):ctx.moveTo(...px(p)))
   ctx.strokeStyle=color;ctx.lineWidth=2;ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([])
 }
 if(m.routeMap){
   if(r?.radius&&page===0)stroke(Array.from({length:121},(_,i)=>destination(r.p,i*3,r.radius/miles)),isDark()?'#ffdf96':'#704905',[8,5])
   if(m.routeEnd&&(!o.relay||r))stroke(r?[o.p,r.p,m.routeEnd]:[o.p,m.routeEnd],isDark()?'#ffdb92':'#704712',[6,4])
 }
 if(m.routeMap||m.picking){
   let tower=el.querySelector('.tower')
   if(!rp){tower?.remove()}
   else{
     if(!tower){
       tower=document.createElement('span');tower.className='deviceTag tower'
       tower.innerHTML=icon('<path d="M6 22L12 7l6 15M9 16h6M5 2q-6 6 0 12M19 2q6 6 0 12M8 5q-3 3 0 6M16 5q3 3 0 6"/><circle cx="12" cy="8" r="1"/>')+'<b>R</b>'
       tower.setAttribute('role','img');tower.setAttribute('aria-label','R · Repeater')
       el.append(tower)
     }
     const [x,y]=px(rp)
     tower.style.left=x+'px';tower.style.top=y+'px'
     ctx.beginPath();ctx.arc(x,y,5,0,7);ctx.fillStyle='#c89e52';ctx.fill();ctx.strokeStyle='#102433';ctx.stroke()
   }
 }
 if(page===0&&showReports&&!m.picking){
   for(const v of logs){
     if(!v.p||(v.o?.relay||'')!==(o.relay||'')||geo(v.o.p,o.p)[0]>=.1)continue
     const [x,y]=px(v.p),k=statuses.indexOf(v.result)
     ctx.beginPath();ctx.arc(x,y,11,0,7);ctx.fillStyle=['#155d78','#885400','#92381f','#475464'][k]||'#475464';ctx.fill()
     ctx.strokeStyle='white';ctx.stroke();ctx.fillStyle='white';ctx.font='bold 15px Arial';ctx.textAlign='center';ctx.fillText(['✓','↓','×','?'][k]||'?',x,y+5)
   }
 }
}
function frameRoute(m){
 const o=m.o,r=siteFor(o),p=r?.p||o.p
 const radius=page===0?(r?.radius||0)/miles:0
 m.mid=p
 m.extent=Math.max(.5,geo(p,o.p)[0],geo(p,m.routeEnd)[0],radius,...(m.res?.r.flat()||[]))
 m.fit()
}
function routeMap(el,o,point,editable=true){
 const m=makeMap(el,o,editable?p=>{
   if(move==='a'){s.p=p;s.name=coord(p)}else end=p
   move='';render()
 }:null)
 m.routeMap=true;m.routeEnd=point;m.marks=[[point,'B']]
 m.note=editable?'Tap to move '+(move==='a'?'A':'B'):'A and B are the radio locations'
 frameRoute(m)
 return m
}
function pins(){
 return `<div class="row pins">${['a','b'].map(k=>btn('Move '+k.toUpperCase(),"move='"+k+"';render();jump()",move===k?'primary':'')).join('')}</div>`
}
async function relayCover(id){
 const r=siteFor(s),m=routeMap($('.map'),s,end)
 const answer=$('#answer')
 if(!r){answer.innerHTML='<h2>Plan a repeater route</h2>Add a repeater to see its location between A and B.';return}
 const ref=r.radius?'Dashed · published radius '+r.radius+' mi':'No published radius'
 answer.innerHTML=`<h2>${esc(r.name)}</h2>${ref}<p id="fixedLeg">Checking A ↔ R…</p><div id="rings">Calculating B ↔ R…</div>`+btn('How it works','relayHelp()','bare')
 const a=await assessLeg(s,end,false,id)
 if(epoch!==id)return
 $('#fixedLeg').textContent='A ↔ R · '+num(a.km*miles)+' mi · '+(a.error||(a.rows.every(v=>!v.beyond&&v.margin>=0)?'Meets Usable threshold':'Below Usable threshold'))
 const res=await relayContours(s,id)
 if(epoch!==id)return
 if(res&&!res.fail){
   m.origin=r.p;m.res=res
   $('#rings').innerHTML='<b>B ↔ R · Estimated reach from repeater</b>'+summary(res,s)
 }else $('#rings').textContent=res?.fail?'Terrain unavailable. No model shown.':'No calculated bands. Add missing technical settings.'
 m.note=(s.hills?'Hills requested':'Flat estimate')+' · Tap to move '+(move==='a'?'A':'B')
 frameRoute(m)
}
let charts=[],activeChart=0
function showLegChart(i){
 activeChart=i
 const leg=charts[i]
 if(!leg)return
 profile=leg.profile
 plot(leg.km)
 document.querySelectorAll('.legTabs button').forEach((b,k)=>b.setAttribute('aria-pressed',k===i))
}
function redrawChart(){if(profile&&page===1)plot(s.relay?charts[activeChart].km:geo(s.p,end)[0])}
async function relayPaths(){
 const id=epoch
 main.innerHTML=`<aside><h1>Path Analysis</h1>${routeControls()}
 <div class="row">${['a','b'].map(k=>btn(k.toUpperCase()+' · '+names[s[k].t]+' ⌄',"chooseRadio('"+k+"')",'bare radioTitle')).join('')}</div>
 ${pins()}<h2>Four-way check</h2><small>Each direction must meet the Usable threshold. Negative margin means a shortfall.</small>
 <div id="legs">Checking…</div>${btn('How it works','relayHelp()','bare')}${btn('Compare routes','go(2)','wide primary')}</aside>
 <div class="stage">${mapHTML()}<div class="panel" id="profiles">A → R → B and back</div></div>`
 routeMap($('.map'),s,end)
 const result=await assess(s,end,id)
 if(epoch!==id)return
 $('#legs').innerHTML=reportHTML(result)
 charts=result.legs.flatMap(l=>(l.rows||[]).filter(v=>v.profile).map(v=>({...v,km:l.km})))
 $('#profiles').innerHTML=charts.length?`<div class="legTabs">${charts.map((v,i)=>btn(v.way,'showLegChart('+i+')')).join('')}</div>
 <canvas class="chart"></canvas><small>Profiles run from the radio toward R. Orange line of sight · blue 60% Fresnel zone</small>`:'Profiles need both site specifications and terrain. Enable hills in Coverage.'
 if(charts.length)showLegChart(0)
}
function compareModes(){
 return `<div class="routeMode compareMode">${['Station setups','Routes'].map((t,i)=>btn(t,'switchComparison('+i+')',routeCompare===!!i?'primary':'')).join('')}</div>`
}
function switchComparison(i){routeCompare=!!i;pair=null;render()}
function storeRoutes(){
 show('<h2>Save routes</h2><label>Name<input name="title" required maxlength="70"></label><small>Includes endpoint coordinates. Reopens with the current library specifications.</small>',f=>{
   const next=[...savedRoutes,{title:f.get('title'),pair:copy(pair),end:copy(routeEnd)}]
   if(save('relayPairs',next)){savedRoutes=next;render()}
 })
}
async function compareRoutes(){
 const id=epoch
 if(!pair){
   pair=[copy(s),copy(s)];routeEnd=copy(end)
   pair[0].relay='';pair[1].relay=s.relay||sites[0]?.id||'pending'
 }
 main.innerHTML=`<div class="page"><div class="row"><h1>Compare routes</h1>${btn('Reset from Coverage','pair=null;render()','auto')}</div>
 ${compareModes()}<p>Same A and B pins from Path Analysis. Compare direct with a repeater, choose two repeaters, or change equipment on either route. Higher minimum margin means more headroom.</p>
 ${sites.length?'':btn('Add a repeater in Coverage',"page=0;changeRoute('pending')")}
 <div class="pair">${pair.map((o,i)=>`<div class="panel"><label class="row">Route ${i+1}<select aria-label="Route ${i+1}" onchange="pair[${i}].relay=this.value;render()">${siteOptions(o,true)}</select></label>
 <small>${o.relay?esc(siteFor(o)?.access||'Choose a site'):'Simplex'} · ${names[o.env]} · ${o.hills?'Hills on':'Flat'}</small>
 <div class="row">${['a','b'].map(k=>btn(k.toUpperCase()+' · '+names[o[k].t]+' ⌄',"chooseRadio('"+k+"',"+i+")",'bare radioTitle')).join('')}</div>
 ${mapHTML()}<div id="route${i}">Checking route…</div></div>`).join('')}</div>
 <div class="callout" id="delta">Comparing…</div><div class="actions">${btn('How it works','relayHelp()','bare')}${btn('Save routes','storeRoutes()','primary')}</div>
 <div class="saved">${savedRoutes.map((v,i)=>btn(esc(v.title),'pair=copy(savedRoutes['+i+'].pair);routeEnd=copy(savedRoutes['+i+'].end);render()')).join('')}</div></div>`
 main.querySelectorAll('.pair .map').forEach((el,i)=>routeMap(el,pair[i],routeEnd,false))
 const res=[]
 for(const [i,o] of pair.entries()){
   const result=await assess(o,routeEnd,id)
   if(id!==epoch)return
   res.push(result);$('#route'+i).innerHTML=reportHTML(result)
 }
 const delta=res[1].margin-res[0].margin
 $('#delta').textContent=res.some(r=>!Number.isFinite(r.margin))?'No numeric comparison. Check missing values, terrain and horizon limits.':Math.abs(delta)<.05?'Same minimum margin at this precision.':'Route '+(delta>0?'2':'1')+' has '+Math.abs(delta).toFixed(1)+' dB more headroom on its weakest link.'
}

function relayFields(v){
 const choice=(name,label,values)=>`<label class="row">${label}<select name="${name}">${opt(values,v?.[name])}</select></label>`
 return `<fieldset class="relayLog"><legend>Repeater observations</legend>
 ${choice('heard','Repeater heard',['Unknown','Yes','No'])}
 ${choice('activation','Activation',['Unknown','Confirmed','Not confirmed','Not attempted'])}
 <div class="twoFields"><label>Outgoing report<input name="sent" maxlength="40" placeholder="How they heard you" value="${esc(v?.sent||'')}"></label>
 <label>Incoming report<input name="received" maxlength="40" placeholder="How you heard them" value="${esc(v?.received||'')}"></label></div>
 <small>Only choose Two-way confirmed if both people exchanged and acknowledged audio. Hearing the repeater or activating it alone does not establish contact.</small></fieldset>`
}
function relayObservation(v){
 return `<p>${esc(v.setup)}</p><small>Heard · ${esc(v.heard||'Unknown')} · Activation · ${esc(v.activation||'Unknown')}<br>
 Outgoing · ${esc(v.sent||'Unreported')} · Incoming · ${esc(v.received||'Unreported')}</small>`
}
function relayLogMap(m,v,o){
 m.note='Field observations · no estimated contour'
 m.pending=Promise.resolve(null)
 const r=siteFor(o)
 m.routeMap=!!r
 m.routeEnd=v?.p||null
 m.mid=o.p;m.extent=Math.max(1,...m.marks.map(([p])=>geo(o.p,p)[0]),r?geo(o.p,r.p)[0]:0)
 m.fit()
}
