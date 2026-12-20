(() => {
  const paths={
    keyboard:'M2 5h20v14H2ZM5 9h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1M5 12h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1M8 15.5h8',
    erase:'M3 12l6-8h13v16H9Zm9-3 6 6m0-6-6 6',
    book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
    practice:'M7 6l11 11M3 9l6-6M2 6l4-4M15 21l6-6M18 22l4-4M6 7l-2-2M18 17l2 2',
    cards:'M5 6h14a1.5 1.5 0 0 1 1.5 1.5v12A1.5 1.5 0 0 1 19 21H5a1.5 1.5 0 0 1-1.5-1.5v-12A1.5 1.5 0 0 1 5 6ZM6 3h12M8 11h8M8 15h5',
    notebook:'M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM3 8h4m-4 4h4m-4 4h4M11 3v18',
    bars:'M4 20v-7h3v7zm7 0V4h3v16zm7 0V9h3v11Z',
    goal:'M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5m0 5 7-7m-3 3V5l4-4v3h3l-4 4Z',
    settings:'m9 4 1-2h4l1 2 2 1 2.3-.3 2 3.5L20 10v4l1.3 1.8-2 3.5L17 19l-2 1-1 2h-4l-1-2-2-1-2.3.3-2-3.5L4 14v-4L2.7 8.2l2-3.5L7 5Z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Z',
    arrow:'M4 12h16m-6-6 6 6-6 6',back:'M20 12H4m6-6-6 6 6 6',chevron:'m9 6 6 6-6 6',down:'m6 9 6 6 6-6',
    close:'m6 6 12 12M6 18 18 6',check:'m4 12 5 5L20 6',play:'M6 4a1 1 0 0 1 1.6-.85L21 11.3a.8.8 0 0 1 0 1.4L7.6 20.85A1 1 0 0 1 6 20Z',
    time:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2',
    sound:'M3 9h4l5-5v16l-5-5H3ZM15.8 8.8a5 5 0 0 1 0 6.4M18.7 5.6a9 9 0 0 1 0 12.8',
    save:'M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16l-6-4Z',
    pencil:'m4 16-1 5 5-1L21 7q1-1-1-3t-3-1Zm11-11 4 4',
    list:'M9 5h12M9 12h12M9 19h12M3 5h1m-1 7h1m-1 7h1',
    grid:'M3 3h7v7H3Zm11 0h7v7h-7ZM3 14h7v7H3Zm11 0h7v7h-7Z',
    headphones:'M3 16v-4a9 9 0 0 1 18 0v4M3 15q0-2 2-2h2v8H5q-2 0-2-2Zm18 0q0-2-2-2h-2v8h2q2 0 2-2Z',
    mic:'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1M12 18v4M8 22h8',
    stop:'M6 6h12v12H6Z',restart:'M3 11a9 9 0 1 1 2 7M3 5v6h6',
    search:'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Zm-2 4.5 6 6',
    bolt:'M14 2 4 14h7l-1 8 10-13h-7Z',sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
    spark:'M11 3c1 7 2 8 8 9-6 1-7 2-8 9-1-7-2-8-8-9 6-1 7-2 8-9Zm8-2v6m-3-3h6',
    info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9v.4',
    bulb:'M9 17c0-3-4-4-4-8a7 7 0 1 1 14 0c0 4-4 5-4 8ZM10 21h4',
    download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
    upload:'M12 15V3m-5 5 5-5 5 5M4 16v4h16v-4',
    calendar:'M3 5h18v16H3ZM7 3v4m10-4v4M3 10h18m-13 5 3 3 5-5',
    speech:'M22 11a9.5 8.5 0 0 1-12 8.3L4 21l1.2-4A9 8.5 0 1 1 22 11ZM8 11h.1m3.9 0h.1m3.9 0h.1'
  }
  const color = {
    flame:'<path fill="#ff7929" d="M12 .5C19 6 22 11 20 17a8.6 8.6 0 0 1-16-1Q3 11 7 7q0 4 2 4c3-3 4-7 3-10.5Z"/><path fill="#ffd34b" d="M12 11q7 7 1 11-8-1-1-11Z"/>',
    energy:'<path fill="#ea8a06" d="M14 1 3 14q-1 2 1 2h5l-1 6q0 2 2 1l11-13q1-2-1-2h-6l2-6q0-2-2-1Z"/><path fill="#ffc02e" d="M14 1 3 14h8l-3 8L20 8h-7l3-6q0-2-2-1Z"/>',
    pt:'<circle cx="12" cy="12" r="12" fill="#009743"/><path d="m1.4 12 10.6-7.2L22.6 12 12 19.2Z" fill="#ffdf22"/><circle cx="12" cy="12" r="4.8" fill="#12358d"/><path d="M7.6 10q5-.3 8.95 3.35" stroke="#fff" stroke-width="1.15" fill="none"/><path d="M10 12v.6m1.5 1.8v.7m2.3-1.5v.7m-.8-4.2v.5" stroke="white" stroke-width=".7"/>',
    fr:'<circle fill="#fff" cx="12" cy="12" r="12"/><path fill="#1d439b" d="M8 0.6863a12 12 0 0 0 0 22.6274Z"/><path fill="#ee4742" d="M16 .6863a12 12 0 0 1 0 22.6274Z"/>'
  }
  Ponte.icon = (id,size=20,fill=false)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" class="icon i-${id}">${color[id]||`<path stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="${fill?'currentColor':'none'}" d="${paths[id]}"/>`}</svg>`
  Ponte.art = id=>`<span class="art art-${id}" aria-hidden="true" style="--col:${(id-1)%4};--row:${Math.floor((id-1)/4)}"></span>`
})()
