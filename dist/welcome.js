'use strict'
const welcome=$('#welcome'), agreement='1.0', termsDate='December 24, 2026'
let accepted=read('terms',null)?.version===agreement, touring=false, stepIndex=0, restoreView
const mast='<div class="mast"><i aria-hidden="true"></i>RangeLine</div>'
function welcomePage(title,content,footer,close=''){
 welcome.className=''
 welcome.innerHTML=mast+'<div class="reading"><h1 id="welcomeTitle" tabindex="-1">'+title+'</h1>'+content+'</div><footer>'+footer+'</footer>'
 welcome.oncancel=e=>{e.preventDefault();if(close)close()}
 if(!welcome.open)welcome.showModal()
 $('#welcomeTitle').focus({preventScroll:true})
 welcome.scrollTop=0
}
function terms(){
 welcomePage('Terms of Use',`<small>Version ${agreement} · ${termsDate}</small>
 <h3>Plan your next radio check</h3>
 <p>Use RangeLine to explore direct and repeater GMRS paths. The estimates can miss obstacles, interference and changes in conditions. A colored area or clear path cannot guarantee contact. Check both directions in the field and keep a backup way to reach help. Never rely on this planner for emergency communications.</p>
 <h3>Operate responsibly</h3>
 <p>You are responsible for checking licensing, equipment, channel and power requirements, site permissions and safe operation. Presets are examples. A map result gives no permission to transmit or use a repeater.</p>
 <h3>Locations and privacy</h3>
 <p>Map requests send the area in view to Esri or OpenStreetMap. Place searches send your query to OpenStreetMap’s Nominatim service. Terrain checks send sample coordinates to Open-Meteo or request elevation tiles from AWS. Device location is optional and uses browser permission.</p>
 <p>RangeLine stores repeater sites, setups, comparisons, field tests and acceptance in this browser. Anyone using this browser profile may see them. Clearing site data can erase them. Exported logs include coordinates, so share them carefully.</p>`,
 accepted?btn('Back to About','about()','primary'):`<label class="accept"><input type="checkbox" onchange="document.getElementById('agree').disabled=!this.checked"> I agree to the Terms of Use</label>
 <div class="actions">${btn('Decline','decline()','bare')}<button id="agree" class="primary" disabled onclick="acceptTerms()">Continue</button></div>`,accepted?about:null)
}
function decline(){
 welcomePage('Planner paused','<p>You can close this tab or review the terms to start using RangeLine. Your saved work is unchanged.</p>',btn('Review terms','terms()','primary'))
}
function acceptTerms(){
 if(!welcome.querySelector('.accept input')?.checked)return
 let saved=save('terms',{version:agreement,acceptedAt:new Date().toISOString()})
 accepted=true
 render()
 welcomePage('Take a quick tour?',`<p>See how to set up two radios, read the coverage map and compare the estimate with a field test.</p><p>Replay the tour anytime from <b>?</b> in the top bar.</p>${saved?'':'<p>Browser storage is unavailable. You’ll see the terms again on your next visit.</p>'}`,
 '<div class="actions">'+btn('Skip for now','welcome.close()','bare')+btn('Start tour','startTour()','primary')+'</div>',()=>welcome.close())
}
function about(){
 if(!accepted)return terms()
 welcomePage('About RangeLine',`<small>GMRS Range Planner · Version 0.7.0</small>
 <p>Explore how antenna height, equipment and terrain affect a two-way radio conversation. Start with a coverage estimate, check a specific path, then record what you actually heard.</p>
 <h3>How to read the results</h3><p>Look for <b>How it works</b> beside a result for the math behind your setup. Map guide explains the colors, terminology and elevation sources.</p>
 <h3>Your data</h3><p>This browser holds your saved work. Use Field Tests to export a copy of your logs before clearing site data.</p>
 <div class="aboutLinks">${btn('Replay tour','startTour()')}${btn('Terms of Use · v'+agreement,'terms()')}</div>`,btn('Close','welcome.close()','primary'),()=>welcome.close())
}
function tourSteps(){
 return [
 ['.routeMode','Choose a route','Direct connects two radios. Via Repeater adds a site from your local library. A published radius alone cannot confirm a contact.'],
 ['.seg','Choose your setup','Quick Setup uses radio presets. Advanced Setup lets you adjust power, gain, cable loss and receiver sensitivity. Both views share the same settings.'],
 ['aside form','Place your station','Search for a place or coordinates, or use the location button with browser permission. Tapping the coverage map also moves your station.'],
 ['aside section', 'Set up both ends',advanced?'Select a column heading to change radio type. A is yours and B is the other radio. Enter antenna heights above local ground. The weaker direction can limit the conversation.':'Pick your radio here, then choose the other radio below. Open either row and select Edit to adjust antenna height above local ground. The weaker direction can limit the conversation.'],
 ['aside label:has(.toggle)','Check the terrain','Include hills samples the ground around your station. If elevation is unavailable, RangeLine labels the flatter estimate. Try changing antenna height and updating coverage.'],
 ['#answer','Read the three ranges','Blue is Strong, gold is Usable and copper is Fringe. Via Repeater shows B’s reach from R and checks A separately. Open How it works for your calculations once results load.'],
 ['nav button:nth-child(2)','Check one destination','In Path Analysis, place B at the other radio. Look for terrain crossing the orange line or entering the blue clearance zone.'],
 ['nav button:nth-child(3)','Compare one change','Station setups compares two direct setups. Routes compares direct and repeater paths. The other radio stays fixed. Keep other settings equal to see how height affects estimated reach.'],
 ['nav button:nth-child(4)','Record what happened','Choose + Log a test, mark the other radio’s location and record the result. Hearing someone alone confirms only one direction.'],
 ['nav button:nth-child(5)','Keep learning','Open Map Guide for instructions, licensing, channels and myGMRS. Choose the screen, sun or moon icon for appearance. Use the question mark to revisit the terms or replay this tour.']
 ]
}
function startTour(){
 if(!accepted)return
 restoreView={page,relay:s.relay,x:scrollX,y:scrollY,aside:$('aside')?.scrollTop,move}
 if(page!==0||s.relay){s.relay='';page=0;move='';render()}
 touring=true
 welcome.className='coach'
 welcome.oncancel=e=>{e.preventDefault();endTour()}
 if(!welcome.open)welcome.showModal()
 tourStep(0)
}
function tourStep(n){
 const steps=tourSteps()
 if(n>=steps.length)return endTour()
 stepIndex=n
 const [,title,copyText]=steps[n]
 welcome.innerHTML=`<div class="focusRing"></div><div class="coachCard"><div class="progress"><span style="width:${100*(n+1)/steps.length}%"></span></div>
 <div class="actions"><small>RANGELINE · ${n+1} / ${steps.length}</small>${btn('Skip tour','endTour()','bare')}</div>
 <h2 id="welcomeTitle" tabindex="-1">${title}</h2><p>${copyText}</p>
 <div class="actions">${n?btn('Back','tourStep(stepIndex-1)','bare'):'<span></span>'}${btn(n===steps.length-1?'Finish':'Next','tourStep(stepIndex+1)','primary')}</div></div>`
 $('#welcomeTitle').focus({preventScroll:true})
 placeCoach()
}
function placeCoach(){
 if(!touring)return
 const target=$(tourSteps()[stepIndex][0]),ring=$('.focusRing'),card=$('.coachCard')
 if(!target)return endTour()
 target.scrollIntoView({block:'nearest',behavior:'instant'})
 const w=welcome.clientWidth,h=welcome.clientHeight
 let a=target.getBoundingClientRect(),cw=card.offsetWidth,ch=card.offsetHeight
 const clip=(x,max)=>Math.max(12,Math.min(x,max-12))
 let left=clip(a.left+(a.width-cw)/2,w-cw),top
 if(a.right+cw+32<w){left=a.right+16;top=clip(a.top+(a.height-ch)/2,h-ch)}
 else if(a.left>cw+32){left=a.left-cw-16;top=clip(a.top+(a.height-ch)/2,h-ch)}
 else{
  if(h-a.bottom<ch+28&&a.top<ch+28&&innerWidth<=850){
   window.scrollBy(0,a.top-12);a=target.getBoundingClientRect()
  }
  top=a.top>ch+28?a.top-ch-16:a.bottom+16
  if(top+ch>h-12){
   card.style.maxHeight=Math.max(100,h-Math.min(a.bottom,h*.4)-28)+'px'
   top=h-card.offsetHeight-12
  }
 }
 Object.assign(ring.style,{left:a.left+'px',top:a.top+'px',width:a.width+'px',height:a.height+'px'})
 Object.assign(card.style,{left:left+'px',top:top+'px'})
}
function endTour(){
 touring=false
 welcome.close()
 welcome.className=''
 if(restoreView.page!==page||restoreView.relay!==s.relay){s.relay=restoreView.relay;page=restoreView.page;move=restoreView.move;render()}
 if($('aside'))$('aside').scrollTop=restoreView.aside||0
 window.scrollTo(restoreView.x,restoreView.y)
 $('#assistance').focus({preventScroll:true})
}
window.addEventListener('resize',()=>{if(touring)tourStep(stepIndex)})
welcome.addEventListener('keydown',e=>{
 if(!touring)return
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'&&stepIndex){e.preventDefault();tourStep(stepIndex+(e.key==='ArrowRight'?1:-1))}
})
if(accepted)render()
else terms()
