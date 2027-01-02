// Fixed optically aligned glyphs for the Audio Station skin.
const player:Record<string,string> = {
 locate:'<g fill="none" stroke="currentColor" stroke-width="2"><circle cx="16" cy="16" r="8"/><path d="M16 6v5m0 10v5M6 16h5m10 0h5"/></g><circle cx="16" cy="16" r="2.6"/>',
 previous:'<path d="M7 6h3v8.2L25 6v20l-15-8.2V26H7z"/>',
 next:'<path d="M25 6h-3v8.2L7 6v20l15-8.2V26h3z"/>',
 play:'<path d="M7 3v26l22-13z"/>',
 pause:'<path d="M7 4h6v24H7zm12 0h6v24h-6z"/>',
 stop:'<path d="M7 7h18v18H7z"/>',
 miniQueue:'<path d="M5 8h22v2H5zm0 7h12v2H5zm0 7h10v2H5zm15-8 9 6-9 6z"/>',
 queue:'<path d="M6 6h20v2H6zm0 7h8v2H6zm0 7h5v2H6z"/><path fill-rule="evenodd" d="M27 20a6 6 0 1 1-12 0 6 6 0 1 1 12 0m-8-3v6l5-3z"/>',
 lyrics:'<path fill-rule="evenodd" d="M6 6h20v20H6zm2 2v16h16V8z"/><path d="M10 11h12v3h-1.6l-.6-1.5h-2.5v7.2H19V21h-6v-1.3h1.7v-7.2h-2.5l-.6 1.5H10z"/>',
 volume:'<path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" d="M6 12h3l5-5v18l-5-5H6zM18 11.5q4 4.5 0 9M22 7q8 9 0 18"/>',
 muted:'<path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" d="M6 12h3l5-5v18l-5-5H6zM19 13l7 7m0-7-7 7"/>',
 repeat:'<path d="M5 18v-2a7 7 0 0 1 7-7h8V6l8 4.5-8 4.5v-3h-8a4.5 4.5 0 0 0-4.5 4.5V18zm22-4v2a7 7 0 0 1-7 7h-8v3l-8-4.5 8-4.5v3h8a4.5 4.5 0 0 0 4.5-4.5V14z"/>',
 shuffle:'<path d="M5 9h4c3 0 4.6 1.4 6 3.6l-1.5 2.5C12 12.4 11 12 9 12H5zm0 11h4c5 0 5-11 11-11h1V6l7 4.5-7 4.5v-3h-1c-4 0-5 11-11 11H5zm11-1 1.5-2.7c1 2.3 2 3.7 3.5 3.7v-3l7 4.5-7 4.5v-3c-2.3 0-4-1.4-5-4"/>',
 timer:'<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="16" cy="17" r="8"/><path d="M13 7h6m-3 0v2m6 2 1.5-1.5M16 13v4l3 2"/></g>',
 output:'<path fill-rule="evenodd" d="M6 6h20v15H6zm2 2v11h16V8zM4 24h24v2H4z"/><path d="M14 10.5v6l5-3z"/>',
};
export function playerIcon(name:string) {
 return `<svg aria-hidden="true" viewBox="0 0 32 32" fill="currentColor">${player[name]}</svg>`;
}

const trackLoading = `<svg aria-hidden="true" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2">
 <circle cx="11" cy="11" r="9.5" opacity=".28"/>
 <circle class="loading-arc" cx="11" cy="11" r="9.5" pathLength="100" stroke-dasharray="45 55" stroke-linecap="round"/>
 <path fill="currentColor" stroke="none" d="M8 6.5v9l7.5-4.5z"/>
</svg>`;

export function trackControlIcon(control:{glyph:string;loading:boolean}) {
 return control.loading?trackLoading:playerIcon(control.glyph);
}

export const trackSpeaker = '<svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor"><path d="M2 7h3l5-4v14l-5-4H2z"/><path d="M12.5 7q3 3 0 6M15 4.5q5.5 5.5 0 11" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';

const menu:Record<string,string> = {
 info:"M12 0.8a11.2 11.2 0 1 0 0 22.4 11.2 11.2 0 1 0 0-22.4m0 2.1a9.1 9.1 0 1 0 0 18.2 9.1 9.1 0 1 0 0-18.2M12 5.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 1 0 0-3M10.8 11.4a1.2 1.2 0 0 1 2.4 0v5.5a1.2 1.2 0 0 1-2.4 0z",
 nas:"M4 2h16v19h-2v1h-3v-1H9v1H6v-1H4zm2 2v15h12V4zm1.5 1.5h3v12h-3zm4.5 0h3v12h-3zm4.2 0h1v2h-1zm0 3.5h1v2h-1z",
 account:"M12 2.5a4.7 4.7 0 1 1 0 9.4 4.7 4.7 0 1 1 0-9.4zM3 21v-2.2c0-3.4 4.6-5.4 9-5.4s9 2 9 5.4V21z",
 lock:"M6 10V8a6 6 0 0 1 12 0v2h1a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 22H5a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 5 10zm2.5 0h7V8a3.5 3.5 0 0 0-7 0zM11 16.3v2.2h2v-2.2a1.8 1.8 0 1 0-2 0",
 phone:"M7 1h10a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2zm.3 3v14h9.4V4zm4.7 15.3a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4",

 sortAscending:"M1 9l5-6 5 6H7.25v12h-2.5V9zM13 4h5v2.5h-5zM13 10.75h7v2.5h-7zM13 17.5h10V20H13z",
 sortDescending:"M1 15l5 6 5-6H7.25V3h-2.5v12zM13 4h10v2.5H13zM13 10.75h7v2.5h-7zM13 17.5h5V20h-5z",
 close:"M4 5.6 5.6 4 12 10.4 18.4 4 20 5.6 13.6 12 20 18.4 18.4 20 12 13.6 5.6 20 4 18.4 10.4 12z",
 cast:"M2 3h20v17h-8v-2h6V5H4v3H2zM2 10a10 10 0 0 1 10 10h-2a8 8 0 0 0-8-8zm0 4a6 6 0 0 1 6 6H6a4 4 0 0 0-4-4zm0 4a2 2 0 0 1 2 2H2z",
 cloud:"M7 19a5.5 5.5 0 0 1-1.7-10.7 7 7 0 0 1 13.5 1.3A4.8 4.8 0 0 1 18 19z",
 star:"M12 1.5 15.2 8l7.3 1-5.3 5.2 1.3 7.3-6.5-3.4-6.5 3.4 1.3-7.3L1.5 9l7.3-1z",
 nextPage:"M8 3l9 9-9 9-1.8-1.8 7.2-7.2-7.2-7.2z",
 plus:"M10.5 3h3v7.5H21v3h-7.5V21h-3v-7.5H3v-3h7.5z",
 check:"M2 12l2-2 5 5L20 4l2 2L9 19z",
 puzzle:"M3 4h6a3 3 0 0 1 6 0h5v6a3 3 0 0 1 0 6v5h-6a3 3 0 0 0-6 0H3v-6a3 3 0 0 0 0-6z",
 linkOut:"M3 4h8v2H5v13h13v-6h2v8H3zm10-2h9v9h-2V5.5l-9.5 9.4-1.4-1.4L18.6 4H13z",
 pencil:"M2 22l2-7L16 3a4 4 0 0 1 5 5L9 20zm3-6-1 4 4-1zm8-8 4 4 1-1-4-4zm2-2 4 4 1-1-4-4z",
 added:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M11 7v4H7v2h4v4h2v-4h4v-2h-4V7z",
 regenerate:"M2.4 10a9.8 9.8 0 0 1 16.8-4.6L22 2.6V10h-7.4l2.8-2.8A7.3 7.3 0 0 0 5 10zm19.2 4a9.8 9.8 0 0 1-16.8 4.6L2 21.4V14h7.4l-2.8 2.8A7.3 7.3 0 0 0 19 14z",
 shuffle:"M2 5h4c3 0 5 3 6 5l-1.6 2C9 9 8 7.5 6 7.5H2zm0 12h4c5 0 5-12 11-12V2l6 4-6 4V7.5c-4 0-5 12-11 12H2zm10-2 1.4-2Q15 17 17 17v-3l6 4-6 4v-2.5q-3 0-5-4.5z",
 library:"M2 12 12 2l10 10-1.8 1.8L12 5.6l-8.2 8.2zM5 13l7-7 7 7v8H5zm5 2v4h4v-4z",
 heart:"M12 21C9 18 2 13.5 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 5.5-7 10-10 13",
 "list-music":"M9 2h13v3H12v13a4.5 4.5 0 1 1-3-4.2zm5 6h8v2.5h-8zm0 5h8v2.5h-8z",
 "disc-3":"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M13 12a1 1 0 1 1-2 0 1 1 0 1 1 2 0",
 "mic-2":"M10 6a6.1 6.1 0 0 1 9-3 6 6 0 0 1 1 9L12 4l-1 1 8 8a6 6 0 0 1-9-7zM9 10l5 5-9 7-3-3zm0 4-2 2 1 1 2-2z",
 "music-2":"M8 3h13v15a3.7 3.7 0 1 1-2-3.3V8h-9v8a3.7 3.7 0 1 1-2-3.3z",
 server:"M8.5 2H15v2.5h-4V11a3.5 3 0 1 1-2.5-2.87ZM13 7h8v2.2h-8Zm0 4h6v2.2h-6ZM3 16h18a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1Zm2 2v2h9v-2Zm12 0v2h2v-2Z",
 search:"M10 1a9 9 0 1 0 5.2 16.35L21 23l2-2-5.65-5.8A9 9 0 0 0 10 1m0 3a6 6 0 1 1 0 12 6 6 0 0 1 0-12",
 folders:"M2 4h8l2 2h10v2H2zm0 5h20v11H2z",
 tags:"M2 2h9v9H2zm2 2v5h5V4zm9-2h9v9h-9zM2 13h9v9H2zm11 0h9v9h-9z",
 radio:"M1 1l21 4v1L1 3zm2 5h18q2 0 2 2v12q0 2-2 2H3q-2 0-2-2V8q0-2 2-2zm1 8a4.25 4.25 0 1 0 8.5 0 4.25 4.25 0 1 0-8.5 0m11-4h5v1.4h-5zm0 3.3h5v1.4h-5zm0 3.3h5V18h-5z",
 download:"M10 2h4v10h4l-6 6-6-6h4zM3 16h2v4h14v-4h2v6H3z",
 history:"M3 9V2l2.4 2.4A10 10 0 1 1 2 14h3a7 7 0 1 0 2.5-7.5L10 9zm8-2h2v5l4 2-1 2-5-3z",
 "chart-no-axes-combined":"M2 13h5v9H2zm7-6h5v15H9zm7-5h5v20h-5z",
 copy:"M2 2h14v4H6v10H2zm6 6h14v14H8zm2 2v10h10V10z",
 sparkles:"M10 4l2.4 6.6L19 13l-6.6 2.4L10 22l-2.4-6.6L1 13l6.6-2.4zM18 1l1.5 3.5L23 6l-3.5 1.5L18 11l-1.5-3.5L13 6l3.5-1.5z",
 rss:"M3 3a18 18 0 0 1 18 18h-3A15 15 0 0 0 3 6zm0 6a12 12 0 0 1 12 12h-3a9 9 0 0 0-9-9zm2.5 7a2.5 2.5 0 1 1 0 5 2.5 2.5 0 1 1 0-5z",
 podcast:"M7 18a9 9 0 1 1 10 0l-.4-2.3a7 7 0 1 0-9.2 0zm1.2-4a5 5 0 1 1 7.6 0l-1.5-1.3a3 3 0 1 0-4.6 0zm5.7-4a1.9 1.9 0 1 1-3.8 0 1.9 1.9 0 0 1 3.8 0M9 15q0-2 3-2t3 2l-1.4 7h-3.2z",
 palette:"M22 10c0 4-2 5-6 5-2 0-2 1-1 3s0 4-3 4a10 10 0 0 1 0-20c5 0 10 3 10 8M8 12a1.6 1.6 0 1 0-3.2 0 1.6 1.6 0 1 0 3.2 0m3-5a1.6 1.6 0 1 0-3.2 0 1.6 1.6 0 1 0 3.2 0m6 0a1.6 1.6 0 1 0-3.2 0 1.6 1.6 0 1 0 3.2 0",
 "settings-2":"M10 2h4l.6 2.5 2 .8 2.2-1.2 2.8 3-1.4 2.2.6 1.5L23 11v3l-2.5.6-.8 1.8 1 2.1-2.8 2.7-2.2-1.2-1.5.6L14 23h-4l-.5-2.5-1.8-.7-2.2 1.2-2.7-2.8 1.2-2.1-.7-1.6L1 14v-3l2.4-.7.8-1.9-1.1-2.1L6 3.7l2.1 1.4 1.4-.5zM16 12a4 4 0 1 0-8 0 4 4 0 1 0 8 0",
 list:"M4 5h16v2.7H4zm0 5.3h16V13H4zm0 5.4h16v2.7H4z",
 "grid-2x2":"M4 4h7v7H4zm9 0h7v7h-7zM4 13h7v7H4zm9 0h7v7h-7z",
};
export function stationGlyph(name:string) {
 if(name==="playing-queue")return '<svg viewBox="0 0 34 34" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M4 6H30V16H4ZM7 9V13H27V9ZM4 19H30V22H4ZM4 25H30V28H4Z"/></svg>';
 if(name==="shared")return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18 5 6 12l12 7" fill="none" stroke="currentColor" stroke-width="2.5"/><circle cx="6" cy="12" r="3.5"/><circle cx="18" cy="5" r="3.5"/><circle cx="18" cy="19" r="3.5"/></svg>';
 return menu[name]?`<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="${menu[name]}"/></svg>`:"";
}

export const broadcastRadio = `<svg viewBox="0 0 24 22" aria-hidden="true">
 <path fill="#438dc2" d="M1 1l21 5v2L1 3z"/>
 <rect x="1" y="7" width="22" height="14" rx="1.5" fill="#309bd6"/>
 <path stroke="#bce7f5" stroke-width="1.4" d="M13 11h7m-7 3h7m-7 3h7"/>
 <circle cx="7.5" cy="14" r="4.3" fill="#15649c"/><circle cx="7.5" cy="14" r="3.3" fill="#ffa330"/>
</svg>`;
