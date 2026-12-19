// Draw the actual rotating dial and its fixed pointer in separate groups.
// Sector zero is centred at twelve o'clock.
function luciolesDial(sectors) {
  const colors = ['#1756a1','#a04889','#ce434e','#147670','#252144','#643ba2','#ffbf42','#1756a1',
    '#a04889','#147670','#ce434e','#653299','#252144','#147670','#1756a1','#ce434e']
  const a = Math.PI/sectors.length, x = 168*Math.sin(a), y = -168*Math.cos(a)
  let parts = ''
  sectors.forEach((label,i) => {
    parts += `<g transform="rotate(${i*360/sectors.length})">
      <path d="M0 0L${-x} ${y} A168 168 0 0 1 ${x} ${y}Z" fill="${colors[i]}" stroke="#ffe2a2" stroke-width="2"/>
      <circle cy="-156" r="3" fill="#fff3c2"/>
      <text x="112" y="7" transform="rotate(-90)" text-anchor="middle" fill="${i===6?'#432238':'#fff'}"
        font-family="Arial,sans-serif" font-size="${typeof label==='string'?18:23}" font-weight="bold">${label}</text>
      <circle cy="-179" r="7" fill="#e5a447"/><circle cy="-180" r="5" fill="#fff8c3"/></g>`
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-204 -214 408 414" aria-hidden="true">
    <circle r="196" cy="3" fill="#151535"/><circle r="192" fill="#96572c" stroke="#ffe276" stroke-width="4"/>
    <circle r="173" fill="#fce1a6"/><g class="dial">${parts}</g>
    <circle r="53" cy="3" fill="#592649"/><circle r="48" fill="#282050" stroke="#ffd66b" stroke-width="6"/>
    <path d="M0 -37 Q4 -7 34 0 Q4 5 0 37 Q-4 6 -34 0 Q-5 -5 0 -37Z" fill="#ffd658"/>
    <circle r="10" fill="#fff8be"/>
    <path d="M-21 -208H21L0 -153Z" fill="#ff6472" stroke="#281a47" stroke-width="5" stroke-linejoin="round"/>
    <path d="M-11 -200H7L0 -177Z" fill="#ffcc9c"/></svg>`
}
if(typeof module!=='undefined') module.exports = luciolesDial
