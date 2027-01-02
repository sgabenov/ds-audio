import {stationGlyph} from "./station-icons";
import {t} from "./i18n";

// Use translation keys only. Dynamic text goes into the span via textContent.
export function infoNote(key:string,hidden=false) {
 return `<p class="info-note" role="note"${hidden?" hidden":""}>${stationGlyph("info")}<span>${t(key)}</span></p>`;
}
