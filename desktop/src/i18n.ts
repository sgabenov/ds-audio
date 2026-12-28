type Dictionary = {
  name: string;
  messages: Record<string, string>;
  plurals?: Record<string, Partial<Record<Intl.LDMLPluralRule, string>>>;
};

// Each filename is a BCP 47 language tag. The native menus read the same files.
const files = import.meta.glob<Dictionary>("../locales/*.json", {eager:true, import:"default"});
const dictionaries = new Map(Object.entries(files).map(([path, dictionary]) =>
  [path.slice(path.lastIndexOf("/") + 1, -5), dictionary] as const
));
function languageGroup(code: string): number {
  if (code === "en") return 0;
  if (code === "ru") return 1;
  return /^(ja|ko|zh)(-|$)/.test(code) ? 3 : 2;
}

export const languages = Array.from(dictionaries, ([code, dictionary]) => [code, dictionary.name])
  .sort(([a, nameA], [b, nameB]) => languageGroup(a) - languageGroup(b) || nameA.localeCompare(nameB, "en"));

function resolveLanguage(tag: string): string {
  const code = tag.replaceAll("_","-").toLowerCase();
  const base = code.split("-")[0];
  // This also migrates saved preferences for retired Chinese variants.
  return languages.find(([id]) => id.toLowerCase()===code)?.[0]
    ?? languages.find(([id]) => id===base)?.[0]
    ?? languages.find(([id]) => id.startsWith(base+"-"))?.[0]
    ?? "en";
}

let current = resolveLanguage(new URLSearchParams(location.search).get("lang")
  || localStorage.getItem("dsaudio.language") || navigator.language);
let rules = new Intl.PluralRules(current);
document.documentElement.lang = current;

export function setLanguage(lang:string):void {
  const code = resolveLanguage(lang);
  if (code !== current) rules = new Intl.PluralRules(code);
  current = code;
  localStorage.setItem("dsaudio.language",current);
  document.documentElement.lang = current;
}

export function getLanguage():string { return current; }

export function t(key:string, fallback=key):string {
  const messages=dictionaries.get(current)!.messages;
  return Object.hasOwn(messages,key) && messages[key] ? messages[key] : fallback;
}

export function countLabel(n:number, key:string):string {
  const forms=dictionaries.get(current)!.plurals?.[key];
  const label=forms?.[rules.select(n)] || forms?.other || t(key);
  return n+" "+label;
}
