'use strict';
const N=24, R=6371, miles=0.621371, rad=Math.PI/180, preset={mini:[5,5,-2,0],mobile:[20,7,3,1],base:[50,25,3,2]};
const steps=Array.from({length:22},(_,i)=>.12*Math.pow(80/.12,i/21));
function destination(p,b,d){let a=p.lat*rad,l=p.lon*rad,t=b*rad,x=d/R,y=Math.asin(Math.sin(a)*Math.cos(x)+Math.cos(a)*Math.sin(x)*Math.cos(t));return {lat:y/rad,lon:((l+Math.atan2(Math.sin(t)*Math.sin(x)*Math.cos(a),Math.cos(x)-Math.sin(a)*Math.sin(y)))/rad+540)%360-180}}
function merc(p,z=zoom){let n=256*2**z,lat=Math.max(-85.0511,Math.min(85.0511,p.lat))*rad; return [(p.lon+180)/360*n,(1-Math.asinh(Math.tan(lat))/Math.PI)/2*n]}
function unmerc(x,y,z=zoom){let n=256*2**z;return {lon:((x/n*360)%360+360)%360-180,lat:Math.max(-85,Math.min(85,Math.atan(Math.sinh(Math.PI*(1-2*y/n)))/rad))}}
function safeCoords(lat,lon){return Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=80&&Math.abs(lon)<=180}
const $=s=>document.querySelector(s),main=$('main'),dlg=$('dialog'),copy=structuredClone,esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),num=x=>Number(x).toFixed(1),coord=p=>p.lat.toFixed(5)+', '+p.lon.toFixed(5)
let timer
let dem=new Map()
async function tileHeights(points,id){
 let data=[]
 for(let p of points){
 if(id!==epoch)throw Error()
 let z=points.length===100?11:geo(points[0],p)[0]>14?8:10,[x,y]=merc(p,z).map(Math.floor),key=z+'/'+Math.floor(x/256)+'/'+Math.floor(y/256)
 if(!dem.has(key)){
 let res=await fetch('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'+key+'.png',{signal:AbortSignal.timeout(7000)})
 if(!res.ok)throw Error()
 let img=await createImageBitmap(await res.blob()),c=document.createElement('canvas');c.width=c.height=256;let g=c.getContext('2d');g.drawImage(img,0,0);img.close()
 dem.set(key,g.getImageData(0,0,256,256).data);if(dem.size>90)dem.delete(dem.keys().next().value)
 }
 let a=dem.get(key),i=((y%256)*256+x%256)*4
 if(!a[i+3])throw Error()
 data.push(a[i]*256+a[i+1]+a[i+2]/256-32768)
 }
 return data
}
function msg(t){$('#toast').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',4500)}
function read(k,d){try{return JSON.parse(localStorage.getItem('rl3'+k))??d}catch{return d}}
function save(k,d){try{localStorage.setItem('rl3'+k,JSON.stringify(d));return true}catch{alert('Storage unavailable. Changes will only last for this session.');return false}}
const start={lat:33.9425,lon:-117.2297},radio=t=>({t,v:[...preset[t],-120],inside:false}),names={mini:'Handheld',mobile:'Vehicle',base:'Home base',open:'Open land',suburban:'Suburbs',urban:'Dense urban',pack:'Manpack'},colors=['#78bada','#dfb663','#d88b65'],bands=['Strong','Usable','Fringe'],tabs=['Coverage','Path Analysis','Compare','Field Tests','Map Guide']
let s={p:start,name:'Moreno Valley, CA',a:radio('base'),b:radio('mini'),env:'suburban',f:462,n:24,th:[-95,-105,-115],hills:true},end=destination(start,72,5.5),page=0,advanced=read('advanced',false),library=read('library',[]),logs=read('tests',[]),comparisons=read('pairs',[]),detail=false,epoch=0,layer='Terrain',maps=[],linked=true,topic=2,selected=0,filter='',setupFilter='',pair,move='',results,profile,cache=new Map(),tiles=new Map(),lastSearch=0
const btn=(t,fn,c='')=>'<button class="'+c+'" onclick="'+fn+'">'+t+'</button>',opt=(list,val)=>list.map(x=>'<option '+(x==val?'selected':'')+'>'+esc(x)+'</option>').join(''),photo=k=>icon(equipment[k],'0 0 80 80'),pin=p=>coord(p)
function geo(a,b){let x=a.lat*rad,y=b.lat*rad,l=(b.lon-a.lon)*rad;return [2*R*Math.asin(Math.min(1,Math.hypot(Math.sin((y-x)/2),Math.sqrt(Math.cos(x)*Math.cos(y))*Math.sin(l/2)))),(Math.atan2(Math.sin(l)*Math.cos(y),Math.cos(x)*Math.sin(y)-Math.sin(x)*Math.cos(y)*Math.cos(l))/rad+360)%360]}
async function elevations(points,id){
 const key=points.length+coord(points[0])+coord(points[1])+coord(points.at(-1))
 if(cache.has(key))return cache.get(key)
 let vals=[];try{
 for(let i=0;i<points.length;i+=95){
 if(id!==epoch)throw Error()
 const group=points.slice(i,i+95),q=k=>group.map(p=>p[k].toFixed(5)).join(',')
 let res=await fetch('https://api.open-meteo.com/v1/elevation?latitude='+q('lat')+'&longitude='+q('lon'),{signal:AbortSignal.timeout(12000)})
 if(!res.ok)throw Error()
 let z=(await res.json()).elevation
 if(z.length!==group.length||!z.every(Number.isFinite))throw Error()
 vals.push(...z)
 }
 }catch{vals=await tileHeights(points,id)};if(cache.size>12)cache.clear();cache.set(key,vals);return vals
}
const environments={open:[2.65,5],suburban:[3.05,12],urban:[3.45,20]}
function budget(o){
 let a=o.a.v,b=o.b.v,gain=a[2]+b[2]-a[3]-b[3]-10*(+o.a.inside + +o.b.inside),tx=v=>30+10*Math.log10(v[0])+gain,ab=tx(a),ba=tx(b),[n,c]=environments[o.env]
 return {ab,ba,limits:o.th.map(t=>Math.min(ab-Math.max(t,b[4]),ba-Math.max(t,a[4]))),direction:ab-b[4]===ba-a[4]?'Balanced':ab-b[4]<ba-a[4]?'Your radio to other radio':'Other radio to your radio',loss:d=>32.45+20*Math.log10(o.f)+(d<1?20:10*n)*Math.log10(d)+c,horizon:4.12*(Math.sqrt(a[1]*.3048)+Math.sqrt(b[1]*.3048))}
}
function path(o,D,z,dist){
 let d=D*1000,a=z[0]+o.a.v[1]*.3048,b=z.at(-1)+o.b.v[1]*.3048,v=-Infinity
 let pts=z.map((h,i)=>{let x=dist[i]*1000,line=a+(b-a)*x/d,r=Math.sqrt(Math.max(0,299.792458/o.f*x*(d-x)/d)),ground=h+x*(d-x)/(2*6371000*4/3)
 if(i&&i<z.length-1)v=Math.max(v,(ground-line)*Math.SQRT2/r)
 return {line,r,ground}})
 return {pts,v,extra:v>-.78?6.9+20*Math.log10(Math.hypot(v-.1,1)+v-.1):0}
}
async function coverage(o,id,direction){
 let z,fail=false
 if(o.hills)try{z=await elevations([o.p,...Array.from({length:o.n},(_,i)=>steps.map(d=>destination(o.p,360*i/o.n,d))).flat()],id)}catch{fail=true}
 let b=budget(o),r=[[],[],[]]
 if(direction)b.limits=o.th.map(t=>b[direction]-Math.max(t,(direction==='ab'?o.b:o.a).v[4]))
 for(let i=0;i<o.n;i++){
 let losses=steps.map((d,j)=>b.loss(d)+(z?path(o,d,[z[0],...z.slice(1+i*22,2+i*22+j)],[0,...steps.slice(0,j+1)]).extra:0))
 b.limits.forEach((t,k)=>{let j=losses.findIndex(l=>l>t),d=j<0?80:j===0?0:steps[j-1]*(steps[j]/steps[j-1])**((t-losses[j-1])/(losses[j]-losses[j-1]));r[k].push(z?d:Math.min(d,b.horizon))})
 }
 return {r,fail,terrain:!!z,med:r.map(q=>{let a=q.slice().sort((x,y)=>x-y);return (a[o.n/2]+a[o.n/2-1])/2*miles}),direction:b.direction}
}
function mapHTML(){return '<div class="map"><canvas></canvas><canvas class="tiles" aria-hidden="true"></canvas><span class="scale"></span><select class="layer" aria-label="Map style" onchange="layer=this.value;maps.forEach(m=>m.draw())">'+opt(['Terrain','Streets'],layer)+'</select><div class="notice"></div><div class="zoom"><button aria-label="Zoom in">+</button><button aria-label="Zoom out">−</button><button aria-label="Fit map">⊙</button></div><a class="credit" href="https://www.openstreetmap.org/copyright" target="_blank">© OpenStreetMap contributors</a></div>'}
function makeMap(el,o,click){
 let cv=el.querySelector('canvas'),ctx=cv.getContext('2d'),base=el.querySelector('.tiles'),bg=base.getContext('2d'),m={el,o,c:o.p,z:11,autoFit:true,marks:[],draw,fit},drag
 maps.push(m)
 const panel=el.parentElement.querySelector(".floating")
 if(panel){const observer=new ResizeObserver(()=>{if(!panel.isConnected)observer.disconnect();else {el.style.setProperty("--barHeight",panel.offsetHeight+"px");if(m.autoFit&&page===0&&m.res)fit()}});observer.observe(panel)}
 function fit(distance){let w=cv.clientWidth,h=cv.clientHeight;let pad=el.parentElement.querySelector('.floating')&&innerWidth>850?.68:1;m.autoFit=true
 // Frame all sampled bearings, including asymmetric reaches, above the result panel.
 if(page===0 && !m.routeMap && panel && m.res && m.extent>.5 && w && h){
   const narrow=innerWidth<=850
   const inset=narrow?60:0
   const available=narrow?h-18:h-panel.offsetHeight-34
   const [ox,oy]=merc(o.p,0),xs=[0],ys=[0]
   m.res.r[2].forEach((km,i,ring)=>{
     const [x,y]=merc(destination(o.p,360*i/ring.length,km),0)
     xs.push(x-ox-256*Math.round((x-ox)/256))
     ys.push(y-oy)
   })
   const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys)
   m.c=unmerc(ox+(left+right)/2,oy+(top+bottom)/2,0)
   m.pad=(available+inset)/h
   m.z=Math.max(2,Math.min(17,Math.log2(.88*Math.min((w-inset)/(right-left),(available-inset)/(bottom-top)))))
   draw()
   return
 }
 m.pad=pad;m.c=m.mid||o.p;m.z=Math.min(17,Math.max(2,Math.floor(Math.log2(Math.min(w,h*pad)*.86*2*Math.PI*R*Math.cos(m.c.lat*rad)/(512*(distance||m.extent||8))))));draw()}
 function draw(){
 if(!cv.isConnected)return
 let w=cv.clientWidth,h=cv.clientHeight,Z=m.z,n=2**Z,[cx,cy]=merc(m.c,Z),l=cx-w/2,t=cy-h*m.pad/2,d=Math.min(2,devicePixelRatio||1)
 cv.width=w*d;cv.height=h*d;ctx.scale(d,d)
 base.width=cv.width;base.height=cv.height;bg.scale(d,d)
 const miPerPixel=2*Math.PI*R*miles*Math.cos(m.c.lat*rad)/(256*n)
 const unit=10**Math.floor(Math.log10(miPerPixel*Math.min(135,w*.28)))
 const bar=[5,2,1].find(v=>v*unit<=miPerPixel*Math.min(135,w*.28))||1
 const scale=el.querySelector('.scale')
 scale.style.width=bar*unit/miPerPixel+'px'
 scale.textContent=Number((bar*unit).toPrecision(3))+' mi' 
 let px=p=>{let [x,y]=merc(p,Z);return [x-l-Math.round((x-cx)/(256*n))*256*n,y-t]}
 m.point=(x,y)=>unmerc(l+x,t+y,Z)
 let errors=0;el.querySelector('.layer').value=layer;let credit=el.querySelector('.credit');credit.textContent=layer==='Terrain'?'Esri, HERE, Garmin, USGS, OpenStreetMap contributors':'© OpenStreetMap contributors';credit.href=layer==='Terrain'?'https://www.arcgis.com/home/item.html?id=30e5fe3149c34df1ba922e6f5bbf808f':'https://www.openstreetmap.org/copyright'
 const tileZoom=Math.round(Z),count=2**tileZoom,size=256*2**(Z-tileZoom)
 for(let i=Math.floor(l/size);i<=(l+w)/size;i++)for(let j=Math.floor(t/size);j<=(t+h)/size;j++){
 if(j<0||j>=count)continue
 let key=tileZoom+'/'+((i%count+count)%count)+'/'+j,im=tiles.get(layer+key)
 if(!im){im=new Image();tiles.set(layer+key,im);im.onload=im.onerror=()=>{cancelAnimationFrame(window.redraw);window.redraw=requestAnimationFrame(()=>maps.forEach(a=>a.draw()))};im.src=layer==='Terrain'?'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/'+tileZoom+'/'+j+'/'+((i%count+count)%count):'https://tile.openstreetmap.org/'+key+'.png';if(tiles.size>350)tiles.delete(tiles.keys().next().value)}
 if(im.naturalWidth){bg.drawImage(im,Math.floor(i*size-l),Math.floor(j*size-t),Math.ceil(size)+1,Math.ceil(size)+1)}else if(im.complete)errors++
 }
 ctx.filter='none'
 el.querySelector('.notice').textContent=[errors?'Map tiles unavailable':'',m.note].filter(Boolean).join(' · ')
 if(m.res) m.res.r.forEach((r,k)=>{ctx.beginPath();for(let ring of k?[r,m.res.r[k-1]]:[r]){ring.forEach((v,i)=>{let p=px(destination(m.origin||o.p,i*360/r.length,v));i?ctx.lineTo(...p):ctx.moveTo(...p)});ctx.closePath()}ctx.fillStyle=colors[k]+(isDark()?'65':'70');ctx.fill('evenodd');ctx.strokeStyle=(isDark()?['#9ed7ee','#f2d697','#eca580']:['#31607a','#926721','#914a30'])[k];ctx.lineWidth=1.5;ctx.stroke()})
 if(m.to){ctx.beginPath();ctx.moveTo(...px(o.p));ctx.lineTo(...px(m.to));ctx.strokeStyle='#cd6800';ctx.lineWidth=4;ctx.setLineDash([9,5]);ctx.stroke();ctx.setLineDash([])}
 drawRoute(m,ctx,px,el,o)
 if(m.picking)return
 m.hits=[]
 for(let [p,label,idx] of [[o.p,m.to||m.routeMap?'A':'⌖'],...m.marks]){
 let [x,y]=px(p)
 if(m.to || (m.routeMap && ['A','B'].includes(label)) || (page===2 && label==='⌖')){
   const letter=m.to||m.routeMap?label:'AB'[pair.indexOf(o)]
   const device=(m.to||m.routeMap) && label==='B'?o.b:o.a
   let tag=el.querySelector('.device'+letter)
   if(!tag){
     tag=document.createElement('span')
     tag.className='deviceTag device'+letter
     tag.setAttribute('role','img')
     tag.setAttribute('aria-label',letter+' · '+names[device.t])
     tag.innerHTML=photo(device.t)+'<b>'+letter+'</b>'
     el.append(tag)
   }
   tag.style.left=x+'px';tag.style.top=y+'px'
   tag.classList.toggle('below',m.to && label==='B' && Math.abs(px(o.p)[0]-x)<65 && y>=px(o.p)[1])
   tag.classList.toggle('aboveA',m.to && label==='A' && Math.abs(px(m.to)[0]-x)<65 && y>px(m.to)[1])
   ctx.beginPath();ctx.arc(x,y,5,0,7);ctx.fillStyle='#102433';ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke()
   continue
 }
 if(label==='⌖'){
   ctx.beginPath();ctx.arc(x,y,16,0,7);ctx.fillStyle='#ffffff50';ctx.fill();ctx.strokeStyle='#ffffffcc';ctx.stroke()
   ctx.beginPath();ctx.arc(x,y,8,0,7);ctx.fillStyle=isDark()?'#f5dbab':'#102433';ctx.fill();ctx.lineWidth=2;ctx.stroke();continue
 }
 ctx.fillStyle=idx===selected&&idx!=null?'#95601c':'#304f70';ctx.strokeStyle='white';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,17,0,7);ctx.fill();ctx.stroke();ctx.fillStyle='white';ctx.font='bold 17px Arial';ctx.textAlign='center';ctx.fillText(label,x,y+6);if(idx!=null)m.hits.push([x,y,idx])
 }
 }
 function sync(){draw();if(page===2&&linked)for(let a of maps)if(a!==m){a.c=m.c;a.z=m.z;a.draw()}}
 el.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{if(i===2)fit();else {m.autoFit=false;m.z=Math.max(2,Math.min(18,m.z+(i?-1:1)))}sync()})
 cv.onpointerdown=e=>{drag=[e.clientX,e.clientY,...merc(m.c,m.z)];cv.setPointerCapture(e.pointerId)}
 cv.onpointermove=e=>{if(!drag)return;let x=e.clientX-drag[0],y=e.clientY-drag[1];if(Math.hypot(x,y)>5||drag.moved){drag.moved=true;m.autoFit=false;m.c=unmerc(drag[2]-x,drag[3]-y,m.z);sync()}}
 cv.onpointerup=e=>{if(drag&&!drag.moved){let hit=m.hits.find(([x,y])=>Math.hypot(x-e.offsetX,y-e.offsetY)<21);let p=m.point(e.offsetX,e.offsetY);if(hit&&page===3&&!move){selected=hit[2];render()}else if(safeCoords(p.lat,p.lon))click?.(p)}drag=null};cv.onpointercancel=()=>drag=null
 fit();return m
}
function render(){
 epoch++;maps=[];results=null;profile=null
 $('nav').innerHTML=tabs.map((t,i)=>btn(t,'go('+i+')',page===i?'on':'')).join('')
 ;[cover,paths,compare,tests,guide][page]()
}
function go(i){if(i===2&&page!==2){pair=null;routeCompare=!!s.relay};page=i;move='';render();window.scrollTo(0,0)}
function show(html,submit){dlg.innerHTML='<form><div style="float:right">'+(submit?'':'')+'<button type=button onclick="dlg.close()" aria-label="Close">×</button></div>'+html+(submit?'<button class="wide primary">Save</button>':'')+'</form>';dlg.querySelector('form').onsubmit=e=>{e.preventDefault();if(submit?.(new FormData(e.target))!==false)dlg.close()};dlg.showModal()}
function locate(p,name){if(!safeCoords(p.lat,p.lon))return msg('Use latitude within ±80° and longitude within ±180°');s.p=p;s.name=name||coord(p);render()}
async function search(q){
 let id=epoch,arr=q.split(',').map(x=>x.trim());if(arr.length===2&&arr.every(x=>x&&isFinite(x)))return locate({lat:+arr[0],lon:+arr[1]})
 if(Date.now()-lastSearch<1100)return;lastSearch=Date.now()
 try{msg('Finding location…');let [r]=await (await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q='+encodeURIComponent(q),{signal:AbortSignal.timeout(10000)})).json();if(id===epoch){locate({lat:+r.lat,lon:+r.lon},r.display_name);msg('Location updated')}}catch{msg('No match. Try coordinates or tap the map.')}}
function gps(){navigator.geolocation?.getCurrentPosition(p=>locate({lat:p.coords.latitude,lon:p.coords.longitude},'Device location'),()=>msg('Location unavailable. Tap the map instead.'))}
function mode(v){detail=false;advanced=v;save('advanced',v);render()}
function pick(k,v){if(k==="env")s.env=v;else s[k]=radio(v);render()}
const surroundings={
 open:'Fields, desert or open water with few buildings.',
 suburban:'Detached homes, yards and low-rise blocks, even inside a large city.',
 urban:'Closely spaced multi-story buildings, such as downtown Los Angeles.'
}
function environmentPicker(){
 return `<div class="environment"><h2>Surroundings</h2>
 <div class="choices">${Object.keys(surroundings).map(t=>`<button aria-pressed="${s.env===t}" onclick="pick('env','${t}')">${names[t]}</button>`).join('')}</div>
 <small>${surroundings[s.env]}</small><details><summary>Which fits my route?</summary>${environmentGuide()}</details></div>`
}
function environmentGuide(){
 return `<p>Choose the buildings along the radio path, regardless of city limits. Hills are a separate setting.</p>${Object.entries(surroundings).map(([k,v])=>`<p><b>${names[k]}</b> · ${v}</p>`).join('')}<p>For a mixed route, try the two closest options. One setting applies to the whole estimate. Trees and individual buildings can still change the result.</p>`
}
function station(i){return i<0?s:pair[i]}
function changeType(k,t,i){
 const target=station(i)
 dlg.close()
 if(t==='pack'){editRadio(k,i,true);return}
 if(target[k].t!==t){target[k]=radio(t);render()}
}
function chooseRadio(k,i=-1){
 const current=station(i)[k]
 show(`<h2>${i<0?(k==='a'?'A · Your radio':'B · Other radio'):(routeCompare?'Route '+(i+1)+' · Radio '+k.toUpperCase():'Setup '+'AB'[i]+' · Your radio')}</h2>
 <p>A different preset replaces this radio’s values. Manpack starts with the current values for you to review.</p>
 ${[...Object.keys(preset),'pack'].map(t=>`<button class="mode" type="button" aria-pressed="${current.t===t}" onclick="changeType('${k}','${t}',${i})">${photo(t)}<span>${names[t]}<small>${t==='pack'?'Pack-carried or portable station':t==='mobile'?'Mobile radio in a vehicle':t==='mini'?'Portable handheld radio':'Station at a fixed location'}</small></span></button>`).join('')}
 <button type="button" class="wide primary" onclick="dlg.close();editRadio('${k}',${i})">Edit ${names[current.t]} settings</button>`)
}
function choices(k,title){
 if(k==='env')return '<section>'+environmentPicker()+'</section>'
 const a=s[k]
 return `<section class="equipment"><button onclick="chooseRadio('${k}')" aria-haspopup="dialog">${photo(a.t)}<span><small>${title}</small><b>${names[a.t]}</b><span>${a.v[0]} W &nbsp; · &nbsp; ${a.v[1]} ft${a.inside?' · Indoor':''}</span></span></button></section>`
}
function desc(r){return (r.inside?'Indoors':r.t==='base'?'Roof':r.t==='mobile'?'Vehicle':'Outdoors')+' · '+r.v[1]+' ft · '+r.v[0]+' W'}
const labels=['Power (W)','Height (ft AGL)','Gain (dBi)','Cable loss (dB)','Sensitivity (dBm)'],ranges=[[.1,50],[1,500],[-15,20],[0,30],[-150,-40]]
function input(v,i,fn){return '<input type=number required step=any min="'+ranges[i][0]+'" max="'+ranges[i][1]+'" aria-label="'+labels[i]+'" value="'+v+'" onchange="if(this.reportValidity()){'+fn+'}else this.value=this.defaultValue">'}
function editRadio(k,i=-1,pack=false){
 const target=station(i),r=copy(target[k])
 if(pack)r.t='pack'
 show('<h2>'+names[r.t]+'</h2>'+(r.t==='pack'?'<p>Use the radio output and antenna height when deployed. A pack antenna and a mast at camp can give different results. Values carry over from this radio. Check each one before saving.</p>':'')+labels.map((t,i)=>'<label class=row><span>'+t+'</span>'+input(r.v[i],i,'').replace('required','required name=v')+'</label>').join('')+'<label class=row>Indoor antenna<input type=checkbox name=inside class=toggle '+(r.inside?'checked':'')+'></label><small>Height is measured above ground. Indoors adds an illustrative 10 dB loss.</small>',f=>{r.v=f.getAll('v').map(Number);r.inside=f.has('inside');target[k]=r;render()})}
function setting(t,k,options){return '<label class=row><span>'+t+'</span><select onchange="s.'+k+'=isFinite(this.value)?+this.value:this.value;render()">'+opt(options,s[k])+'</select></label>'}
function matrix(){return '<section><h2>Equipment & link settings</h2><small>Select either radio to change its type or indoor setting.</small><div class=matrix><span></span>'+['a','b'].map(k=>btn(photo(s[k].t)+k.toUpperCase()+' · '+names[s[k].t]+' ⌄'+(s[k].inside?' · indoor':''),"chooseRadio('"+k+"')",'bare')).join('')+labels.map((t,i)=>'<b>'+t+'</b>'+['a','b'].map(k=>input(s[k].v[i],i,'s.'+k+'.v['+i+']=+this.value;render()')).join('')).join('')+'</div></section><section><h2>Path settings</h2>'+(s.relay?'<small>Frequency pair comes from the repeater library.</small>':setting('Frequency (MHz)','f',[462,467]))+environmentPicker()+setting('Terrain bearings','n',[24,48])+'<details><summary>Signal thresholds (dBm)</summary>'+bands.map((t,i)=>'<label class=row>'+t+input(s.th[i],4,'if(+this.value<(s.th['+(i-1)+']??0)&&+this.value>(s.th['+(i+1)+']??-200)){s.th['+i+']=+this.value;render()}else{this.value=this.defaultValue;msg(\'Keep strong above usable and usable above fringe\')}')+'</label>').join('')+'</details></section>'}
function summary(r,o,technical=false){return '<div class=bands>'+bands.map((t,i)=>'<div style="--c:'+colors[i]+'"><b>'+t+'</b><strong>'+(r.med[i]===0?'—':(r.med[i]>49.7?'≥ ':'')+num(r.med[i])+' <em>mi</em>')+'</strong>'+(technical?'≥ '+o.th[i]+' dBm':'')+'</div>').join('')+'</div><small>'+(technical?'Sensitivity-limited direction · '+r.direction:'Median reach across '+o.n+' directions · Verify both ways')+'</small>'}
function storeSetup(){show('<h2>Save setup</h2><input name=name placeholder="Setup name" required maxlength=60><p>Includes coordinates. Saved in this browser only.</p>',f=>{library.push({name:f.get('name'),s:copy(s)});save('library',library);render()})}
function loadSetup(i){if(i==='')return;s=copy(library[i].s);render()}
function cover(){
 main.innerHTML='<aside class="setup"><h1>Radio setup</h1>'+routeControls()+'<div class=seg>'+btn('Quick','mode(false)',advanced?'':'on')+btn('Advanced','mode(true)',advanced?'on':'')+'</div><label class="eyebrow" for="station">Station location</label><form class=row onsubmit="event.preventDefault();search(this.q.value)">'+icon(symbols.pin)+'<input id="station" name=q required aria-label="Find a place or coordinates" onfocus="this.select()" value="'+esc(s.name)+'"><button class="auto find">Find</button><button type=button class=auto title="Use device location" onclick="gps()">'+icon(symbols.gps)+'</button></form>'+(s.relay?pins():'')+(advanced?matrix():choices('a','Your radio')+choices('b','Other radio')+choices('env','Surroundings'))+'<label class="row pad"><b>Include hills</b><input type=checkbox class="toggle auto" onchange="s.hills=this.checked;render()" '+(s.hills?'checked':'')+'></label>'+btn((advanced?'Run analysis':'Update coverage'),'render();jump()','wide primary')+fieldLayer(s)+'<div class="row pad">'+btn(icon(symbols.bookmark)+'Save setup','storeSetup()','bare saveSetup')+(library.length?'<select onchange="loadSetup(this.value)"><option value="">Load setup</option>'+library.map((v,i)=>'<option value="'+i+'">'+esc(v.name)+'</option>').join('')+'</select>':'')+'</div><small>Example radio values. Search uses OpenStreetMap. Including hills sends sampled coordinates to Open-Meteo or AWS terrain tiles. '+(s.relay?'Tap the map to move B unless Move A is selected.':'Tap the map to move your station.')+'</small></aside><div class=stage>'+mapHTML()+'<div class="panel floating" id=answer>Calculating range…</div></div>'
 if(s.relay)return relayCover(epoch)
 let m=makeMap($('.map'),s,p=>locate(p)),id=epoch
 coverage(s,id).then(r=>{if(id!==epoch)return;results=r;apply(m,r);answer()})
}
function jump(){if(innerWidth<=850)$('.stage')?.scrollIntoView()}
function apply(m,r){m.res=r;m.extent=Math.max(.5,...r.r.flat());m.note=r.fail?'Elevation unavailable · flat estimate':r.terrain?'Hills included':'Flat ground';m.fit()}
function answer(){let tech=advanced?!detail:detail;$('#answer').innerHTML='<div class=row><h2>Estimated two-way range</h2>'+methodLink()+'</div>'+summary(results,s,tech)+btn('Technical details '+(tech?'⌃':'⌄'),'detail=!detail;answer()','bare tech');if(typeof touring!=='undefined'&&touring&&stepIndex===5)placeCoach()}
function paths(){
 if(s.relay)return relayPaths()
 let id=epoch,[dist,bearing]=geo(s.p,end)
 main.innerHTML='<aside><h1>Path Analysis</h1>'+routeControls()+'<small>Select A or B below to change the radio. These are the same two radios used in Coverage.</small>'+['a','b'].map((k,i)=>'<section>'+btn(k.toUpperCase()+' · '+names[s[k].t]+' ⌄',"chooseRadio('"+k+"')",'bare radioTitle')+'<div class=row><div class="thumb auto">'+photo(s[k].t)+'</div><div>'+esc(coord(i?end:s.p))+btn(desc(s[k]),"editRadio('"+k+"')",'bare edit')+'</div></div>'+btn('Move '+k.toUpperCase()+' on map',"move='"+k+"';render();jump()",'wide '+(move===k?'primary':''))+'</section>').join('')+'<section><h2>Path summary</h2>Distance · '+num(dist*miles)+' mi<br>Bearing · '+Math.round(bearing)+'° true'+methodLink()+'<div id=report class=callout>Checking elevations…</div></section>'+btn('Compare setups','go(2)','wide primary')+'<p class=pad><small>Profile samples go to Open-Meteo or AWS terrain tiles. Tap to move B or select A first.</small></p></aside><div class=stage>'+mapHTML()+'<div class=panel><h2>Elevation profile · '+s.f+' MHz</h2><canvas class=chart></canvas><small>Gray terrain · Orange direct path · Blue 60% Fresnel clearance envelope</small></div></div>'
 let m=makeMap($('.map'),s,p=>{if(move==='a'){s.p=p;s.name=coord(p)}else end=p;move='';render()});m.to=end;m.marks=[[end,'B']];m.mid=destination(s.p,bearing,dist/2);m.extent=Math.max(.5,dist*.55);m.note='Tap to move '+(move||'b').toUpperCase();m.fit()
 if(dist<.1||dist>160){$('#report').textContent='Choose points between 0.1 and 160 km apart.';return}
 let ds=Array.from({length:100},(_,i)=>dist*i/99)
 elevations(ds.map(d=>destination(s.p,bearing,d)),id).then(z=>{if(epoch!==id)return;profile=path(s,dist,z,ds);let v=profile.v;$('#report').innerHTML='<b>Line of sight · '+(v>=0?'Blocked':'Clear')+'</b><p>60% Fresnel zone · '+(v>-.6*Math.SQRT2?'Obstructed':'Clear')+'</p>'+(v>=0?'Terrain crosses the direct path. Try a higher spot.':'Sampled terrain clears the direct path. Check both ways in the field.');plot(dist)}).catch(()=>{if(id===epoch)$('#report').textContent='Elevation unavailable. Clearance unknown.'})
}
function plot(d){
 let c=$('.chart'),w=c.clientWidth,h=c.clientHeight,g=c.getContext('2d');c.width=w*2;c.height=h*2;g.scale(2,2)
 let a=profile.pts,lo=Math.min(...a.map(p=>Math.min(p.ground,p.line-p.r)))-5,hi=Math.max(...a.map(p=>Math.max(p.ground,p.line+p.r)))+5,x=i=>50+i/99*(w-85),y=v=>13+(hi-v)/(hi-lo)*(h-48)
 g.font='12px Arial';g.fillStyle=isDark()?'#f6eedc':'#304f70'
 for(let i=0;i<=4;i++){let v=lo+(hi-lo)*i/4;g.fillText(Math.round(v/.3048)+' ft',0,y(v));g.fillText(num(d*miles*i/4)+' mi',x(99*i/4)-15,h-10);g.fillRect(48,y(v),w-80,.35)}
 function line(f,rev=false){for(let j=0;j<100;j++){let i=rev?99-j:j;g.lineTo(x(i),y(f(a[i])))}}
 g.beginPath();line(p=>p.ground);g.lineTo(x(99),h-34);g.lineTo(50,h-34);g.fillStyle='#8997a6';g.fill();g.beginPath();line(p=>p.line+.6*p.r);line(p=>p.line-.6*p.r,true);g.fillStyle='#36bffa60';g.fill();g.beginPath();line(p=>p.line);g.strokeStyle='#d76b00';g.lineWidth=2;g.setLineDash([6,4]);g.stroke()
}
function changes(){
 const a=pair[0].a,b=pair[1].a
 const lines=[]
 if(a.t!==b.t)lines.push(names[a.t]+' → '+names[b.t])
 const units=['W','ft','dBi','dB','dBm']
 a.v.forEach((v,j)=>{if(v!==b.v[j])lines.push(labels[j].split(' (')[0]+' '+v+' → '+b.v[j]+' '+units[j])})
 if(a.inside!==b.inside)lines.push(b.inside?'Outdoors → Indoors':'Indoors → Outdoors')
 return lines.length?'A → B · '+lines.join('  ·  '):'Both setups match. Try changing the height in B.'
}
function compare(){
 if(routeCompare)return compareRoutes()
 let id=epoch
 if(!pair){pair=[copy(s),copy(s)];pair.forEach(o=>o.relay='');pair[1].a.v[1]=Math.min(500,s.a.v[1]+15)}
 main.innerHTML='<div class=page><div class=row><h1>Compare setups</h1>'+btn('Reset from Coverage','pair=null;render()','auto')+'</div>'+compareModes()+'<p>Direct mode only. Compare two versions of your station at the same location. Start with A from Coverage. B starts up to 15 ft higher. Change one setting and watch the Usable range below each map. Changes here stay separate from Coverage.</p><div class="compareInfo">'+changes()+'</div><div class="row pad"><span>'+esc(pair[0].name)+' · Other radio held constant · '+names[pair[0].b.t]+' ('+pair[0].b.v[0]+' W, '+pair[0].b.v[1]+' ft)'+' · '+names[pair[0].env]+'</span><label class=auto>Link maps <input class=toggle type=checkbox '+(linked?'checked':'')+' onchange="linked=this.checked;render()"></label></div><div class=pair>'+pair.map((o,i)=>'<div class=panel><div class=row><div class="thumb auto">'+photo(o.a.t)+'</div>'+btn('Setup '+('AB'[i])+' · '+names[o.a.t]+' ⌄',"chooseRadio('a',"+i+")",'bare radioTitle')+btn('Edit settings',"editRadio('a',"+i+")",'auto')+'</div><div class="row pad"><label>Height (ft) '+input(o.a.v[1],1,'pair['+i+'].a.v[1]=+this.value;render()')+'</label><label>Power (W) '+input(o.a.v[0],0,'pair['+i+'].a.v[0]=+this.value;render()')+'</label><label>Gain (dBi) '+input(o.a.v[2],2,'pair['+i+'].a.v[2]=+this.value;render()')+'</label></div>'+mapHTML()+'<div id=r'+i+'>Calculating…</div></div>').join('')+'</div><div class="row callout"><b id=diff>Comparing median Usable range…</b>'+btn('Save comparison','savePair()','primary auto')+'</div><div class=saved>'+comparisons.map((v,i)=>btn(esc(v.name),'pair=copy(comparisons['+i+'].pair);render()')).join('')+'</div></div>'
 main.querySelectorAll('.pair .map').forEach((el,i)=>makeMap(el,pair[i]))
 coverage(pair[0],id).then(r=>{if(epoch!==id)return;return coverage(pair[1],id).then(q=>{if(id!==epoch)return;[r,q].forEach((v,i)=>{apply(maps[i],v);$('#r'+i).innerHTML=summary(v,pair[i])+methodLink(i)});if(linked)maps.forEach(m=>m.fit(Math.max(...maps.map(m=>m.extent))));let diff=+num(q.med[1])-num(r.med[1]);$('#diff').textContent=!q.med[1]||!r.med[1]||q.fail!==r.fail?'No comparable usable range.':Math.abs(diff)<.05?'Same estimated usable range at this precision.':'Setup B · '+num(Math.abs(diff))+' mi '+(diff>0?'more':'less')+' estimated usable range.'})})
}
function savePair(){show('<h2>Save comparison</h2><input name=name required placeholder="Comparison name"><p>Settings and coordinates stay in this browser. Estimates recalculate when opened.</p>',f=>{comparisons.push({name:f.get('name'),pair:copy(pair)});save('pairs',comparisons);render()})}
const statuses=['Two-way confirmed','Receive only','No contact','Inconclusive']
function tests(){
 let id=epoch,items=logs.map((v,i)=>i).filter(i=>(!filter||logs[i].result===filter)&&(!setupFilter||logs[i].setup===setupFilter))
 if(!items.includes(selected))selected=items[0]
 let v=logs[selected],o=v?.o||s
 main.innerHTML='<aside><div class=row><h1>Field Tests</h1>'+btn('+ Log a test',"record()",'primary auto')+'</div><p>New tests use '+(s.relay?'repeater · '+esc(siteFor(s)?.name||'choose a site in Coverage'):'Direct')+'. Saved on this browser only. '+(move?'Tap the test location on the map.':'Select a record or tap the map to log a test.')+'</p><div class=row><select aria-label="Filter results" onchange="filter=this.value;render()"><option value="">All results</option>'+opt(statuses,filter)+'</select><select aria-label="Filter setups" onchange="setupFilter=this.value;render()"><option value="">All setups</option>'+opt([...new Set(logs.map(l=>l.setup))],setupFilter)+'</select></div>'+items.map(i=>btn('<b>'+(i+1)+' · '+esc(logs[i].name)+'</b><br>'+esc(logs[i].result)+'<br><small>'+esc(logs[i].date)+' · '+esc(logs[i].setup)+'</small>','selected='+i+';move="";render()','list '+(selected===i?'on':''))).join('')+(items.length?'':'<div class=callout>No matching tests yet. Use your Coverage setup to log the first location.</div>')+btn('Export all tests (JSON)','downloadLogs()','wide')+'</aside><div class=stage>'+mapHTML()+'<div class="panel floating">'+(v&&!move?'<div class=row><h2>'+esc(v.name)+'</h2>'+btn('Edit test','record(null,selected)','auto')+'</div>'+(v.o?.relay?relayObservation(v):'Predicted · '+esc(v.pred))+'<br>Observed · <b>'+esc(v.result)+'</b><p>'+esc(v.notes)+'</p><small>'+esc(v.where)+[v.antenna,v.obstacle].filter(Boolean).map(t=>' · '+esc(t)).join('')+' · '+(v.p?esc(coord(v.p)):'Remote location unknown')+'</small>'+(v.o?.relay?btn('How it works','relayHelp()','bare'):methodLink()):'<b>Tap the map to select a field location</b><p>Use the current Coverage setup. Record what each person heard.</p>')+'</div></div>'
 let m=makeMap($('.map'),move?s:o,p=>record(p));m.marks=items.filter(i=>logs[i].p && (logs[i].o?.relay||"")===(o.relay||"")).map(i=>[logs[i].p,String(i+1),i]);m.note=move?'Tap to log here':'Loading prediction…'
 if(o.relay)return relayLogMap(m,v,o)
 m.pending=coverage(m.o,id);m.pending.then(r=>{if(id!==epoch)return;results=r;apply(m,r);if(v&&!move)m.fit(Math.max(m.extent,geo(o.p,v.p)[0]*1.2))})
}
function fieldContext(v){
 const field=(name,title,options)=>`<label class="row">${title}<select name="${name}"><option value="">Unspecified</option>${opt(options,v?.[name])}</select></label>`
 return `<details class="testContext" ${v?.antenna||v?.obstacle?'open':''}><summary>Test conditions (optional)</summary>
 <small>These notes do not adjust the prediction.</small>
 ${field('antenna','Antenna',['On radio','On pack','Inside vehicle','Vehicle exterior','Portable mast','Building exterior','Other'])}
 ${field('obstacle','Nearby obstacles',['Open view','Trees','Buildings','Hill or ridge','Mixed'])}</details>`
}
function record(p,i){
 const v=logs[i],o=v?.o||s,id=epoch
 if(o.relay&&!v&&!siteFor(o))return msg('Choose a site in Coverage before logging a repeater test.')
 let point=v?.p||p,forecast=maps[0].o===o?results:null
 const prediction=()=>{
  if(o.relay)return 'Observation only · use Path Analysis for a four-way estimate'
  if(v)return v.pred
  if(!point)return 'Choose the other radio’s location.'
  if(!forecast)return 'Prediction unavailable'
  const [d,b]=geo(o.p,point)
  if(d>80)return 'Beyond modeled area'
  const k=forecast.r.findIndex(a=>a[Math.round(b*o.n/360)%o.n]>=d)
  return (k<0?'Outside estimate':bands[k])+(forecast.terrain?' · hills':' · flat')
 }
 const picker=v?'<p>'+(point?esc(coord(point)):'Remote location unknown')+'</p>':'<div class="mapHost">'+mapHTML()+'</div><div class="row coords"><label>Latitude<input type=number required step=any min=-80 max=80 id=lat></label><label>Longitude<input type=number required step=any min=-180 max=180 id=lon></label></div>'
 show('<h2>'+(v?'Edit test':'Log a test')+'</h2><small>'+esc(v?.setup||names[o.a.t]+' to '+names[o.b.t]+(o.relay?' via '+siteFor(o).name:''))+' · '+esc(o.name)+'</small>'+(o.relay&&!v?'<label class=row>Remote location unknown<input class=toggle name=unknown type=checkbox></label>':'')+'<div id="pinFields">'+picker+'</div><p id=prediction aria-live=polite></p><input name=name required placeholder="Location label" aria-label="Location label" value="'+esc(v?.name||'')+'"><label class=row>Date<input name=date required type=date value="'+(v?.date||new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10))+'"></label><label class=row>Setting<select name=where>'+opt(['Outdoors','Indoors','Vehicle'],v?.where)+'</select></label>'+fieldContext(v)+(o.relay?relayFields(v):'')+'<label class=row>Result<select required name=result><option value="">Choose result</option>'+opt(statuses,v?.result)+'</select></label><textarea name=notes rows=2 placeholder="Radios, antennas, what each person heard">'+esc(v?.notes||'')+'</textarea><small>Includes coordinates. Stored in this browser.</small>',f=>{
  const noPin=o.relay&&(v?!v.p:f.has('unknown'))
  if(!point&&!noPin){$('#prediction').textContent='Choose a test location.';return false}
  if(noPin)point=null
  const entry={...Object.fromEntries(f),pred:prediction(),p:point,o:copy(o),setup:v?.setup||names[o.a.t]+' to '+names[o.b.t]+(o.relay?' via '+siteFor(o).name:'')}
  const next=logs.slice()
  if(v)next[i]=entry;else next.unshift(entry)
  try{localStorage.setItem('rl3tests',JSON.stringify(next))}catch{$('#prediction').textContent='Unable to save. Check browser storage and retry.';return false}
  logs=next;selected=i??0;filter=setupFilter=move='';render();msg(v?'Test updated':'Test saved')
 })
 const info=$('#prediction')
 info.textContent=prediction()
 if(v)return
 const host=dlg.querySelector('.map')
 host.querySelectorAll('button').forEach(b=>b.type='button')
 const lat=$('#lat'),lon=$('#lon')
 const select=q=>{lat.value=q.lat.toFixed(6);lon.value=q.lon.toFixed(6);update(false)}
 const m=makeMap(host,o,select)
 m.note='Tap to place B or enter coordinates'
 function update(center){
  point=lat.value&&lon.value&&lat.validity.valid&&lon.validity.valid?{lat:+lat.value,lon:+lon.value}:null
  info.textContent=point?coord(point)+' · '+prediction():prediction()
  m.marks=point?[[point,'B']]:[]
  m.note=point?'B · Test location':'Tap to place B or enter coordinates'
  if(point&&center)m.c=point
  m.draw()
 }
 lat.oninput=lon.oninput=()=>update(true)
 if(point){m.c=point;select(point)}
 if(o.relay)dlg.querySelector('[name=unknown]').onchange=e=>{
   $('#pinFields').hidden=e.target.checked
   lat.disabled=lon.disabled=e.target.checked
   if(!e.target.checked)m.draw()
 }
 if(!o.relay&&!forecast)(maps[0].o===o?maps[0].pending:coverage(o,id)).then(r=>{if(dlg.open&&info.isConnected){forecast=r;update(false)}})
 dlg.onclose=()=>{maps=maps.filter(a=>a!==m);dlg.onclose=null}
}
function downloadLogs(){if(logs.some(v=>v.o?.relay)&&!confirm('Export private field records with names, locations and notes? Repeater library settings are excluded.'))return;let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(logs,null,2)],{type:'application/json'}));a.download='RangeLine-field-tests.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function resources(){
 const link=(url,text)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${text} ↗</a>`
 const rule=(section,label)=>link('https://www.law.cornell.edu/cfr/text/47/95.'+section,label)
 const rows=Array.from({length:22},(_,j)=>{
   const ch=j+1
   const freq=ch<=7?4625625+j*250:ch<=14?4675625+(ch-8)*250:4625500+(ch-15)*250
   return `<tr><th scope="row">${ch}</th><td>${(freq/10000).toFixed(4)}</td><td>${ch<15?'—':((freq+50000)/10000).toFixed(4)}</td></tr>`
 }).join('')
 return `<p>U.S. reference · External links open in a new tab.</p>
 <section><h2>Get a GMRS license</h2>
 <ol><li>${rule('1705','Check eligibility and family coverage')}.</li>
 <li>Register or recover your FCC Registration Number (FRN) in ${link('https://apps.fcc.gov/cores/userLogin.do','FCC CORES')}.</li>
 <li>Open ${link('https://wireless2.fcc.gov/UlsEntry/licManager/login.jsp','FCC License Manager')}, select Apply for a New License and choose ZA (General Mobile Radio). Follow the FCC payment instructions.</li>
 <li>Check for the license grant and assigned call sign in ${link('https://wireless2.fcc.gov/UlsSearch/searchLicense.jsp','FCC License Search')}.</li></ol></section>
 <section><h2>Find repeaters</h2><p>${link('https://mygmrs.com/','myGMRS directory')} · Check each owner’s access conditions. A listing or a signal you can hear does not grant permission. Select Via Repeater in Coverage to model a site you know.</p></section>
 <section><h2>Channels and frequencies</h2>
 <p>Common U.S. channel numbering. Radio memory numbers can differ. The 462 and 467 MHz choices in Advanced are approximate modeling frequencies.</p>
 <details class="channels"><summary>Show channels 1–22 and repeater pairs</summary>
 <p>Direct is the simplex frequency. On 15–22 it is also the repeater output. Repeater input is 5 MHz higher. All values are in MHz.</p>
 <table><thead><tr><th>Channel</th><th>Direct</th><th>Repeater input</th></tr></thead><tbody>${rows}</tbody></table>
 <p>Channels 1–7 have a 5 W ERP limit. Channels 8–14 are handheld-only with a 0.5 W ERP limit. ERP includes antenna and feedline effects. For main channels, power limits depend on station type. Verify equipment, authorization and applicable rules before transmitting.</p></details>
 <p>${rule('1763','Channel rules')} · ${rule('1767','Power limits')} · ${rule('1751','Call sign identification')}</p></section>`
}

const help=[
['GMRS resources','License, FCC registration, call sign, myGMRS repeaters, US channels, frequencies, power and rules',''],
['Choosing surroundings','Open land, suburbs and dense urban routes',''],
['Reading coverage','Colors show where both radios may hear each other. Blue means stronger signals, gold means some noise and copper means words may drop out. White space beyond the estimate can still contain pockets of coverage.','Hearing the other person only confirms one direction. Check that they heard your reply.'],
['Setting up radios','Choose a radio at each end. Select a radio, then choose Edit settings to adjust its antenna height above local ground. Vehicle means a vehicle-mounted mobile radio. Manpack lets you model a carried or temporarily deployed station using your own values. Ordinary presets replace custom values. Quick and Advanced share settings.','Radio output differs from radiated power. Example values do not establish channel limits or permission to transmit.'],
['Terrain and hills','Include hills samples elevation on 24 or 48 bearings. It uses 22 distances from 120 m to 80 km, effective Earth radius 4/3 and a dominant knife-edge approximation. Narrow obstacles and buildings may be missed. Terrain shading alone does not enable this calculation.','When elevation fails, the flat estimate uses a radio horizon. The model stops each bearing at the first threshold crossing. A dash indicates insufficient modeled reach.'],
['Path analysis','Move either endpoint on the map. The elevation profile checks 100 points along the direct route. The blue band shows 60% of the first Fresnel radius, a region around the direct line where obstacles can weaken a signal.','A clear path does not guarantee a contact. Via Repeater checks both directions on each leg.'],
['Comparing setups','Start with Reset from Coverage. B begins 15 feet higher, capped at 500 ft. Adjust one value at a time. Linked maps pan and zoom together.','The difference uses rounded median usable distances. Saved comparisons recalculate on opening.'],
['Logging field tests','Optional conditions describe the antenna and nearby obstacles at the test pin. Choose Log a test, then tap the remote location in the form or enter coordinates. Record both directions and describe your equipment. Predictions use the nearest modeled bearing. Receive only means the reply was unconfirmed.','Saved tests include coordinates. Export a private JSON backup before clearing browser storage.'],
['Technical glossary','AGL means above ground level. dBi describes antenna gain relative to an isotropic radiator. dB expresses a ratio such as feedline loss. dBm expresses power relative to 1 mW. A less negative signal is stronger.','The model uses free-space loss to 1 km and log-distance exponents 2.65, 3.05 or 3.45 beyond, with 5, 12 or 20 dB environment loss and 10 dB per indoor antenna. It uses the stricter of each receiver sensitivity and signal threshold. This heuristic lacks field calibration.']]
help.push(['Via Repeater','Add a site in Coverage with a shareable position and access status. Leave unknown specifications blank. A dashed circle is a published radius. Calculated bands describe the other radio B around R. A is checked separately.','In Path Analysis check A → R, R → A, B → R and R → B. Compare routes holds endpoints fixed. Field observations are individual test results, not coverage promises. Library entries are browser-local. Saved setups refer to the current version of a site.'])
function guide(){
 let id=epoch,[title,body,note]=help[topic];main.innerHTML='<aside><h1>Map Guide</h1><p>Instructions and U.S. GMRS resources</p><input placeholder="Search the guide" oninput="searchHelp(this.value)">'+help.map(([t],i)=>btn(t,'topic='+i+';render()','list '+(i===topic?'on':''))).join('')+'</aside><div class=guide><h1>'+title+'</h1>'+(topic===0?resources():topic===1?environmentGuide():methodLink()+'<p>'+body+'</p>'+(topic===2?mapHTML()+'<div id=key></div>':'')+'<p class=callout>'+note+'</p><details><summary>Signal thresholds</summary><p>'+bands.map((t,i)=>t+' ≥ '+s.th[i]+' dBm').join(' · ')+'. These are adjustable planning values. Actual audio depends on interference and receiver performance.</p></details>')+btn('Back to coverage','go(0)','pad primary')+'<p><small>Terrain basemap by Esri. Street map and search © OpenStreetMap contributors. Terrain heights from <a href="https://open-meteo.com/en/docs/elevation-api">Open-Meteo</a> and Copernicus GLO-90, with <a href="https://registry.opendata.aws/terrain-tiles/">Mapzen terrain tiles via AWS</a> as fallback. These services receive search text or map and elevation locations. Saved setups, comparisons and tests remain in this browser.</small></p></div>'
 if(topic===2){let m=makeMap($('.map'),s);coverage(s,id).then(r=>{if(epoch===id){apply(m,r);$('#key').innerHTML=summary(r,s)}})}
}
function searchHelp(q){document.querySelectorAll('.list').forEach((b,i)=>b.style.display=help[i].join(' ').toLowerCase().includes(q.toLowerCase())?'block':'none')}
window.onresize=()=>{maps.forEach(m=>m.fit());redrawChart()}

function methodLink(i=0){
 return btn('ⓘ &nbsp;How it works','explain('+i+')','bare methodLink')
}
function explain(i=0){
 const test=page===3?logs[selected]:null, isPath=page===1
 const o=page===2?pair[i]:test?.o||s, b=budget(o), r=page===2?maps[i].res:page===0?results:null
 const block=(title,body)=>'<details><summary>'+title+'</summary>'+body+'</details>'
 const fmt=x=>Number(x).toFixed(1), range=d=>d===0?'—':(d>49.7?'≥ ':'')+num(d)+' mi'
 const table=(head,rows)=>'<table><thead><tr>'+head.map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(t=>'<td>'+t+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
 const [km,az]=geo(o.p,test?.p||end), step=360/o.n
 const distance='<p>RangeLine uses the two pins’ latitude and longitude to follow the shortest arc over a spherical Earth. This ignores road turns and elevation changes. Bearing is the initial direction clockwise from true north.</p><p>For latitudes φ and longitudes λ in radians, the haversine calculation is</p><code>a = sin²(Δφ/2) + cos φ₁ × cos φ₂ × sin²(Δλ/2)<br>km = 2 × 6,371 × asin(√a)<br>miles = km × 0.621371</code>'
 const intro=isPath||test?
 `<b>${km.toFixed(2)} km · ${(km*miles).toFixed(2)} mi${km?' · '+fmt(az%360)+'° true':''}</b><p>${test?'Distance from the saved station to the test pin. The prediction uses the nearest sampled direction ('+((Math.round(az/step)*step)%360)+'°). The observation is what you logged.':'Moving a pin changes this distance. Raising an antenna changes clearance while the two pins stay the same distance apart.'}</p>`:
 `<b>${r?'Usable reach · '+range(r.med[1]):'How far can both radios reach?'}</b><p>RangeLine checks whether a reply can make it back. It estimates the reach in ${o.n} directions, ${step}° apart, then reports the middle value (median). A particular destination can be closer or farther. Use Path Analysis to check its terrain.</p>${r?'<small>'+(r.terrain?'Terrain included':r.fail?'Elevation unavailable · flat fallback':'Hills off · flat estimate')+' · '+names[o.env]+' · '+o.f+' MHz</small>':''}`
 const coverageInfo=block('How the map becomes a distance',
 (r?table(['Band','Shortest','Median','Longest'],bands.map((t,k)=>[t,range(Math.min(...r.r[k])*miles),range(r.med[k]),range(Math.max(...r.r[k])*miles)])):'')+
 `<p>Each direction starts at the station. The model checks 22 distances spaced evenly on a logarithmic scale from 120 m to 80 km. It stops at the first sample too weak for each band, interpolating between samples in log distance. Signal can return beyond a ridge.</p>
 <p>Sort the distances for each band and average the two middle ones. For ${o.n} directions those are positions ${o.n/2} and ${o.n/2+1}. The median describes reach across directions, not the percentage of land covered.</p>
 <p>A dash means no resolved reach at this scale. ≥ near 49.7 mi indicates the model’s outer limit. With hills off or elevation unavailable, the flat estimate also stops at the approximate radio horizon, ${fmt(b.horizon*miles)} mi for these heights.</p>
 <code>Horizon (km) = 4.12 × (√h₁ + √h₂)</code><p>Heights are in meters above local ground. Terrain mode accounts for curvature along each path instead of imposing this flat limit.</p>`)
 const ab=b.ab-Math.max(o.th[1],o.b.v[4]),ba=b.ba-Math.max(o.th[1],o.a.v[4])
 const link=block('Which radio limits the reply?',
 table(['Radio','Power','Height','Sensitivity'],[o.a,o.b].map((a,k)=>[k?'Other':'Yours',a.v[0]+' W',a.v[1]+' ft',a.v[4]+' dBm']))+
 `<p>For the Usable band, your outgoing signal can lose ${fmt(ab)} dB on the path. The reply can lose ${fmt(ba)} dB. ${ab===ba?'Both directions have equal headroom.':ab<ba?'Your outgoing signal sets the limit.':'The reply sets the limit. Increasing only your transmit power won’t extend two-way reach.'}</p>
 <code>Output (dBm) = 30 + 10 log₁₀(watts)<br>Allowed loss = output + both gains − both cable losses − indoor losses − required receive level</code>
 <p>Both antennas add ${fmt(o.a.v[2]+o.b.v[2])} dB combined. Cables subtract ${fmt(o.a.v[3]+o.b.v[3])} dB and indoor settings subtract ${10*(+o.a.inside + +o.b.inside)} dB (10 per indoor end). Each receiver needs the higher of its sensitivity and the band threshold. Less negative dBm means a stronger signal.</p>`+
 table(['Band','Threshold','Two-way loss limit'],bands.map((t,k)=>[t,o.th[k]+' dBm',fmt(b.limits[k])+' dB'])))
 const loss=block('Signal loss with distance',
 `<p>At 1 km in ${names[o.env].toLowerCase()}, the model estimates ${fmt(b.loss(1))} dB of loss before hills. At 2 km it estimates ${fmt(b.loss(2))} dB. A band holds while total loss stays within its two-way limit.</p>
 <code>Loss (dB) = 32.45 + 20 log₁₀(f) + 10n log₁₀(d) + C + terrain loss</code>
 <p>Frequency f is ${o.f} MHz. Distance d is in km. Below 1 km, n is 2. Beyond that, larger n means faster fading with distance. C is a fixed allowance at all distances.</p>`+
 table(['Surroundings','Exponent n','Allowance C'],Object.entries(environments).map(([k,[n,c]])=>[names[k],n,c+' dB']))+'<p>These are planning assumptions. The model does not measure local buildings or calibrate itself from your logs.</p>')
 const hills=block('Terrain, line of sight and Fresnel clearance',
 `<p>Path Analysis checks 100 evenly spaced elevations for routes from 0.1 to 160 km. Coverage uses a coarser set of samples per direction. Both use an effective Earth radius of 4/3 × 6,371 km to approximate atmospheric bending.</p>
 <p>The orange line connects the antenna tips. A ridge can clear that line and still enter the blue area where radio waves spread around it. The chart checks 60% of the first Fresnel radius.</p>
 <code>Radius (m) = √(λ × x × (D − x) / D)<br>λ = 299.792458 / frequency in MHz</code>
 <p>D is the full path length in meters and x is distance from the start in meters. ${isPath&&km>=.1&&km<=160?'At this path’s midpoint the 60% clearance target is '+fmt(.6*Math.sqrt(299.792458/o.f*km*250))+' m around the line.':''}</p>
 <p>Coverage uses a single knife-edge approximation. It takes the largest v = √2 × (curvature-adjusted ground height − line height) / radius among interior samples. For v above −0.78 it adds the loss below, otherwise zero.</p>
 <code>6.9 + 20 log₁₀(√((v − 0.1)² + 1) + v − 0.1) dB</code>
 <p>Elevation comes from Open-Meteo or AWS terrain tiles. Samples can miss narrow ridges, trees and buildings. A clear profile alone cannot establish a two-way signal.</p>`)
 const geoInfo=block('Pin distance and bearing',distance)
 const context=page===2?'<p>Compare subtracts Setup A’s rounded Usable median from Setup B’s. Change one setting at a time to isolate its effect.</p>':test?'<p>The saved prediction uses the first band reaching the pin on that bearing, up to 80 km. The map recalculates when reopened. A received signal alone cannot confirm a reply.</p>':''
 show('<article class="method"><small>RANGELINE &nbsp; / &nbsp; '+(page===2?'Setup '+('AB'[i]):tabs[page])+'</small><h2>How it works</h2><div class="methodIntro">'+intro+'</div>'+context+(isPath?geoInfo+hills:coverageInfo+link+loss+hills+geoInfo)+'<p><small>This calculation covers direct paths. Interference and weather are outside this model. Choose Via Repeater to analyze relayed paths. Verify both directions in the field.</small></p></article>')
 dlg.scrollTop=0
}
