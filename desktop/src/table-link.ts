import {t} from "./i18n";
import "./table-link.css";

const contour=`<svg aria-hidden="true" viewBox="0 0 24 24">
 <path stroke-width="1.72" d="M10 4H5a1.5 1.5 0 0 0-1.5 1.5V19A1.5 1.5 0 0 0 5 20.5h13.5A1.5 1.5 0 0 0 20 19v-5"/>
 <path stroke-width="2.1" d="M10 14 21 3M14 3h7v7"/>
</svg>`;

// Both the plain text and action attributes are escaped by the view.
export function tableLink(text:string,action:string){
 const label=t("Go to")+" · "+text;
 return `<span class="table-link"><span>${text}</span><button type="button" class="table-jump" ${action} title="${label}" aria-label="${label}">${contour}</button></span>`;
}
