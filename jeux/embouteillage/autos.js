(() => {
'use strict';
const palette=[
 ['#ff493b','#ae1b28','#ff8976'],['#ffbe29','#c26b19','#ffec88'],['#5aa9ff','#2657a4','#9fe3ff'],
 ['#b292fb','#7250b3','#e7ceff'],['#ede6d3','#a58b74','#fffdf7'],['#39d7b1','#12786d','#a3fcdc'],
 ['#fb8d43','#b84932','#ffcb85'],['#f978b0','#a73775','#ffb6d4'],['#9fd963','#4e8a51','#d9fa97'],
 ['#65cddd','#2c7eaa','#b4f4f5'],['#dbab8c','#8c6048','#ffdbc4'],['#98a7c4','#475778','#d3e3fb'],
 ['#fff4f3','#c37d8c','#fff']
];
const wheels=(x)=>`<rect x="${x}" y="7" width="33" height="86" rx="6" fill="#162031"/>`;
window.parkingCar=(i,c)=>{
 const wide=c.len===3,w=c.len*100;
 const [paint,shade,shine]=palette[i%palette.length],id='car'+i;
 const truck=wide?`
 <rect x="11" y="11" width="191" height="77" rx="10" fill="${shade}" stroke="#243349" stroke-width="3"/>
 <rect x="12" y="9" width="189" height="73" rx="9" fill="${paint}"/>
 <rect x="19" y="14" width="175" height="62" rx="6" fill="url(#${id})" stroke="${shine}" stroke-width="2"/>
 <path d="M30 26h154M30 36h154M30 46h154M30 56h154M30 66h154" stroke="${shade}" opacity=".39" stroke-width="5" stroke-linecap="round"/>
 <path d="M30 24h154M30 34h154M30 44h154M30 54h154M30 64h154" stroke="${shine}" opacity=".6" stroke-width="2" stroke-linecap="round"/>
 <rect x="198" y="20" width="28" height="59" fill="#243145"/>
 <path d="M211 14Q212 9 224 9H274Q292 11 293 29V68Q293 88 272 90H214Z" fill="${shade}" stroke="#202739" stroke-width="4"/>
 <rect x="210" y="9" width="80" height="74" rx="14" fill="url(#${id})"/>
 <path d="M245 18L267 15Q284 47 267 78L245 74Q256 47 245 18" fill="#202d45"/>
 <path d="M252 22L264 19Q274 40 269 54L256 36Z" fill="#5691ac"/>
 <rect x="218" y="17" width="23" height="59" rx="7" fill="${paint}" stroke="${shine}" stroke-width="2"/>
 <path d="M236 9h23V3h-18M236 84h23v8h-18" fill="#22324b"/>`:`
 <path d="M11 28Q14 12 36 10H142Q184 10 191 35V66Q188 90 154 90L35 91Q9 87 8 68Z" stroke="#212d42" stroke-width="4" fill="${shade}"/>
 <path d="M11 28Q13 10 33 10H145Q186 10 191 34V62Q187 85 154 85H31Q11 82 10 66Z" fill="url(#${id})"/>
 <path d="M17 26Q21 14 44 14H145Q165 14 178 24" stroke="${shine}" stroke-width="4" stroke-linecap="round" fill="none"/>
 <path d="M15 67Q22 81 39 81H140Q171 80 181 65" stroke="${shade}" stroke-width="3" stroke-linecap="round" opacity=".7" fill="none"/>
 <path d="M37 22Q23 47 37 74L65 68V27Z" fill="#1c2d43"/>
 <path d="M38 27Q31 50 38 58L57 30Z" fill="#5d839e"/>
 <path d="M107 24L142 16Q163 46 142 78L107 70Q122 49 107 24Z" fill="#17263d"/>
 <path d="M116 27L140 21Q154 43 144 65L117 40Z" fill="#487498"/>
 <path d="M121 26L129 24L147 43V52Z" fill="#a4dafa" opacity=".6"/>
 <path d="M53 17L120 16L103 24H69ZM51 78L120 78L103 70H67Z" fill="#17263d"/>
 <path d="M81 15V24M81 71V79" stroke="${paint}" stroke-width="4"/>
 <rect x="60" y="23" width="56" height="49" rx="10" fill="${paint}"/>
 <path d="M126 19l-3-14q-1-4 7-3l5 15m-9 59-3 14q-1 4 7 3l5-15" fill="${shade}" stroke="#1b2840" stroke-width="2"/>
 <path d="M153 27l24 6m-24 32 24-5" stroke="${shine}" stroke-width="3" stroke-linecap="round" opacity=".8"/>
 ${i===0?'<path d="M12 35h16v9H12zm0 16h16v9H12zm142-16h36v9h-36zm0 16h36v9h-36z" fill="#fff3da"/><path d="M16 24v47" stroke="#761d2b" stroke-width="5"/>':''}`;
 return `<svg aria-hidden="true" viewBox="0 0 ${c.vertical?'100 '+w:w+' 100'}">
 <defs><linearGradient id="${id}" x1="0" x2=".16" y1="0" y2="1">
 <stop stop-color="${shine}"/><stop offset=".35" stop-color="${paint}"/><stop offset=".7" stop-color="${paint}"/><stop offset="1" stop-color="${shade}"/></linearGradient></defs>
 <g transform="${c.vertical?'translate(100 0) rotate(90)':''}">
 <rect x="9" y="18" width="${w-13}" height="78" rx="22" fill="#11172d" opacity=".48"/>
 ${wheels(26)}${wheels(w-60)}${truck}
 <rect x="8" y="24" width="7" height="17" rx="3" fill="#ff5449" stroke="#7c2a2b" stroke-width="2"/>
 <rect x="8" y="54" width="7" height="17" rx="3" fill="#ff5449" stroke="#7c2a2b" stroke-width="2"/>
 <path d="M${w-19} 20q11 4 10 17l-7-2zM${w-19} 74q11-4 10-17l-7 2z" fill="#fffac1" stroke="${shade}" stroke-width="1.5"/>
 <rect x="${w-11}" y="40" width="3" height="15" rx="1.5" fill="#28344a"/>
 <g transform="translate(${wide?108:88} 47) rotate(${c.vertical?-90:0})">
 ${i===0?'<path fill="#fff8db" d="M-18-6H1V-17L21 0 1 17V6H-18Z"/>':`<circle r="18" fill="#161d35" opacity=".64"/><text x="0" y="9" font-family="Arial,sans-serif" font-size="26" font-weight="900" text-anchor="middle" fill="white">${String.fromCharCode(65+i)}</text>`}
 </g>
 </g></svg>`;
};
})();
