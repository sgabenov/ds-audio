import {t} from "./i18n";
import {stationGlyph} from "./station-icons";

// Titles follow the template convention: escape any user-provided part before passing it in.
export function dialogHeading(title:string) {
 return `<header class="dialog-heading standard-heading"><h2>${title}</h2>
  <button type="button" class="icon-button" data-action="close-modal" aria-label="${t("Close")}">${stationGlyph("close")}</button></header>`;
}

export function dialogFooter(primary="",leading="") {
 return `<footer class="dialog-footer">${leading}
  <button type="button" class="button" data-action="close-modal">${t(primary?"Cancel":"Close")}</button>${primary}</footer>`;
}

export function submitFooter(label="Save",leading="") {
 return dialogFooter(`<button class="button primary" type="submit">${t(label)}</button>`,leading);
}

// Native modality keeps shortcuts and focus out of the underlying settings page.
// Only the explicit action accepts. Escape, the close button and Enter on Cancel are safe.
export async function confirmChange(title:string,message:string,action="Remove"):Promise<boolean> {
 return await confirmDialog(title,message,`<button class="button destructive" data-accept>${t(action)}</button>`)==="accept";
}

export function confirmPreferences(invalid:boolean){
 return confirmDialog("Save changes?",t("If you leave without saving, your changes to this tab will be lost."),
  `<button class="button primary" data-accept ${invalid?"disabled":""}>${t("Save")}</button>`,
  `<button class="button" data-discard>${t("Discard changes")}</button>`);
}

function confirmDialog(title:string,message:string,primary:string,leading=""):Promise<string> {
 const dialog=document.createElement("dialog");
 dialog.className="modal standard-dialog confirm-change";
 dialog.setAttribute("role","alertdialog");
 dialog.setAttribute("aria-labelledby","confirm-title");
 dialog.setAttribute("aria-describedby","confirm-message");
 dialog.innerHTML=dialogHeading(t(title))+'<p id="confirm-message"></p>'+
  dialogFooter(primary,leading);
 dialog.querySelector("h2")!.id="confirm-title";
 dialog.querySelector("p")!.textContent=message;
 dialog.querySelectorAll<HTMLButtonElement>("[data-action=close-modal]").forEach(button=>button.onclick=()=>dialog.close());
 dialog.querySelector<HTMLButtonElement>("footer [data-action]")!.autofocus=true;
 dialog.querySelector<HTMLButtonElement>("[data-accept]")!.onclick=()=>dialog.close("accept");
 const discard=dialog.querySelector<HTMLButtonElement>("[data-discard]");
 if(discard)discard.onclick=()=>dialog.close("discard");
 document.body.append(dialog);
 return new Promise(resolve=>{
  dialog.onclose=()=>{
   dialog.remove();
   resolve(dialog.returnValue);
  };
  dialog.showModal();
 });
}
