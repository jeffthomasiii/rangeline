// Shared by the project root and standalone dist entry points.
const systemTheme = matchMedia('(prefers-color-scheme: dark)')
const appearance = document.querySelector('#appearance')
const modes = ['System Default','Light','Dark']
let preference = modes[0]
try {
  const stored = localStorage.getItem('rl3appearance')
  if (modes.includes(stored)) preference = stored
} catch {}
const isDark = () => preference === 'Dark' || (preference === modes[0] && systemTheme.matches)
const icon = (paths,view='0 0 24 24') =>
  `<svg aria-hidden="true" viewBox="${view}" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`
const symbols = {
 'System Default':'<rect x="2" y="4" width="20" height="14" rx="2"/><path d="M12 18v3M8 21h8"/>',
 Light:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
 Dark:'<path d="M21 14A9.3 9.3 0 0 1 10 3a9.3 9.3 0 1 0 11 11Z"/>',
 pin:'<path d="M12 22S4 13 4 9a8 8 0 1 1 16 0c0 4-8 13-8 13Z"/><circle cx="12" cy="9" r="2.7"/>',
 gps:'<circle cx="12" cy="12" r="7"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/><circle cx="12" cy="12" r="1"/>',
 bookmark:'<path d="M5 21V3h14v18l-7-5Z"/>'
}
const equipment = {
 pack:'<rect x="17" y="20" width="46" height="52" rx="9"/><path d="M31 20v-6h18v6M56 20V3M20 26l-4 2v22h4m40-24 5 2v22h-5M17 34h46M27 31v9h5v-9m16 0v9h5v-9M24 53h32M29 53v4"/><rect x="24" y="47" width="32" height="19" rx="4"/>',
 base:'<path d="M22 69V16h3v53M6 72l17-7 18 7M11 31l62-16M13 16v28M19 14v27M31 12v24M40 11v22M49 10v20M58 9v18M66 8v17M72 7v15M20 33h7m-7 3h7M19 61h9"/>',
 mini:'<rect x="26" y="21" width="28" height="51" rx="4"/><path d="M29 21V4h3v17M37 21v-5h6v5m3 0v-6h5v6M24 31v11m0 4v5M31 43h18m-18 4h18m-18 4h18m-18 4h18m-18 4h18m-18 4h18m-18 4h18"/><rect x="30" y="26" width="20" height="12" rx="1"/>',
 mobile:'<path d="M9 47l4-6 6-14Q21 24 26 24h28q5 0 7 3l6 14 4 6v14H9ZM14 41h52M17 61v5H9v-5m54 0v5h8v-5M39 24l-4-17M25 48h30v8H25ZM26 52h28M9 39H4v-3h10m57 3h5v-3H66"/><circle cx="17" cy="51" r="4"/><circle cx="63" cy="51" r="4"/>'
}
function updateTheme(redraw=true) {
  document.documentElement.dataset.theme = isDark() ? 'dark' : 'light'
  appearance.innerHTML = icon(symbols[preference])
  appearance.title = 'Appearance · '+preference
  appearance.setAttribute('aria-label',appearance.title)
  if(redraw){
    maps.forEach(m=>m.draw())
    if(profile && page===1) plot(geo(s.p,end)[0])
  }
}
function chooseTheme(mode) {
  preference=mode
  try {localStorage.setItem('rl3appearance',mode)}
  catch {msg('Appearance changed for this visit only.')}
  updateTheme()
  dlg.close()
}
appearance.onclick=()=>show(`<h2>Appearance</h2><p>System Default follows this device.</p>`+
  modes.map(mode=>`<button type="button" class="mode" aria-pressed="${preference===mode}" onclick="chooseTheme('${mode}')">${icon(symbols[mode])}${mode}</button>`).join(''))
systemTheme.addEventListener('change',()=>{if(preference===modes[0])updateTheme()})
updateTheme(false)
