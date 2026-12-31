const paths={
 arr:'M9 5l7 7-7 7', down:'M4 8l8 8 8-8',left:'M15 5l-7 7 7 7',right:'M3 12h17m-7-7 7 7-7 7',up:'M4 20L20 4M6 4h14v14',plus:'M3 12h18M12 3v18', check:'M3 12l6 6L21 5',minus:'M3 12h18',close:'M4 4l16 16M20 4L4 20',
 search:'M19 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6',edit:'M4 15L16 3l5 5L9 20l-6 1zM14 5l5 5',save:'M6 3h12v18l-6-4-6 4z',
 star:'M12 2l3 6.4 7 1-5 4.9 1.2 7L12 18l-6.2 3.3L7 14.3 2 9.4l7-1z',
 shield:'M12 2L3 6v6q1 6 9 10 8-4 9-10V6zM8 12l3 3 5-6',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v7l4 2',
 download:'M3 15v6h18v-6M12 2v13m-5-5 5 5 5-5',upload:'M3 15v6h18v-6M12 16V2M7 7l5-5 5 5',swap:'M3 8h17l-4-4M21 16H4l4 4',copy:'M9 8H21V21H9zM5 16H3V3h12v1',share:'M8 10l8-4M8 14l8 4M8 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 compare:'M3 20h19M6 16V9M12 16V3M18 16v-5',box:'M3 8h18v12H3zM2 4h20v4H2zM10 12h4',filter:'M2 7h6m5 0h9M2 17h11m5 0h4M8 5h5v4H8zM13 15h5v4h-5z',
 flame:'M12 2q2 6-3 9c-1-1-2-2-2-4C-2 19 10 25 16 21 27 15 12 2 12 2zM12 14l3 5-3 2-3-2z',
 bow:'M3 21L20 4M1 15l2 6 6 2M4 5q4 3 10 2l3 3q-1 6 2 10M4 5l15 15M17 4h3v3', sword:'M3 21l4-5m-4-4 9 9m-5-5L16 3l6-1-2 6-10 10',
 charm:'M12 2l6 6-6 11L6 8zM6 8h12M3 8v7l6 7m12-14v7l-6 7',gem:'M2 10l5-6h10l5 6-10 11zM2 10h20M12 21L8 10l4-6 4 6-4 11',shirt:'M8 3q4 5 8 0l6 4-3 5-2-1v10H7V11l-2 1-3-5zM8 15l4 2 4-2',list:'M7 5h14M7 12h14M7 19h14M2 5h1M2 12h1M2 19h1',
 qr:'M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM14 14h3v3m4-3v6h-6',link:'M12 7l3-3a4 4 0 0 1 6 6l-5 5q-3 3-6 0m2 2-3 3a4 4 0 0 1-6-6l5-5q3-3 6 0',globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20',flag:'M4 21V4h8l2 2h7l-4 5 4 5h-8l-2-2H4',image:'M3 3h18v18H3zM4 18l5-6 4 4 3-3 5 6M17 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0',
 target:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v6m0 10v6M1 12h6m10 0h6M13 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0',
 undo:'M2 11A10 10 0 1 1 5 19M2 4v7h7', grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
}
const ic=(n,w=18,fill=false)=>`<svg class="ic" width="${w}" height="${w}" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" fill="${fill?'currentColor':'none'}"><path d="${paths[n]}"/></svg>`

module.exports=ic
