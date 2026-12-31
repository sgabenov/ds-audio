import type { ViewContext } from "./main";
import type { Podcast } from "./mygo";
import { t, getLanguage } from "./i18n";
import { stationGlyph } from "./station-icons";
import "./podcasts.css";

export function sameShow(a:Podcast,b:Podcast){
 return a.id===b.id||!!a.feedURL&&a.feedURL===b.feedURL;
}

export function subscriptionButton(c:ViewContext,show:Podcast){
 const saved=c.state.podcasts.some(p=>sameShow(p,show));
 return `<button class="button ${saved?"subtle":"primary"}" data-subscribe="${c.h(show.id)}">${t(saved?"Unsubscribe":"Subscribe")}</button>`;
}

export type PodcastDirectory={
 mode:"explore"|"mine"|"rss";category:string;country:string;keyword:string;
 items?:Podcast[];error?:string;
};

const categories:Record<string,string>={
 1301:"Arts",1321:"Business",1303:"Comedy",1304:"Education",1483:"Fiction",1511:"Government",
 1512:"Health & Fitness",1487:"History",1305:"Kids & Family",1502:"Leisure",1310:"Music",
 1489:"News",1314:"Religion & Spirituality",1533:"Science",1324:"Society & Culture",
 1545:"Sports",1309:"TV & Film",1318:"Technology",1488:"True Crime"
};
const markets="AE AR AT AU BE BR CA CH CL CN CO CZ DE DK EG ES FI FR GB GR HK HU ID IE IL IN IT JP KR KZ MX MY NL NO NZ PE PH PL PT RO RU SA SE SG TH TR TW UA US VN ZA".split(" ");
export function podcastMarket(){
 const region=new Intl.Locale(getLanguage()).maximize().region;
 return region&&markets.includes(region)?region:"US";
}

function podcastFilters(c:ViewContext){
 const {category,country}=c.podcastBrowser;
 const locale=getLanguage(),regions=new Intl.DisplayNames(locale,{type:"region"});
 const options=(ids:string[],label:(id:string)=>string,selected:string)=>ids
  .sort((a,b)=>label(a).localeCompare(label(b),locale))
  .map(id=>`<option value="${id}" ${id===selected?"selected":""}>${c.h(label(id))}</option>`).join("");
 return `<select name="category" aria-label="${c.h(t("Category"))}">
   <option value="">${t("All categories")}</option>${options(Object.keys(categories),id=>t(categories[id]),category)}
  </select>
  <select name="country" aria-label="${c.h(t("Country"))}">${options([...markets],id=>regions.of(id)||id,country||podcastMarket())}</select>`;
}

export function podcastDirectory(c:ViewContext,renderShows:(items:Podcast[])=>string){
 const {state,busy,podcastBrowser:q,h,icon}=c;
 const mine=q.mode==="mine",rss=q.mode==="rss";
 const tab=(mode:PodcastDirectory["mode"],title:string)=>`<button data-podcast-mode="${mode}" aria-pressed="${q.mode===mode}">${title}</button>`;
 const bar=`<div class="favorites-bar podcast-tabs">
  <div class="section-tabs" role="group" aria-label="${h(t("Podcasts"))}">
   ${tab("explore",t("Explore"))}${tab("mine",t("My podcasts")+(state.podcasts.length?" · "+state.podcasts.length:""))}
  </div>
  <button class="podcast-switch" data-podcast-mode="rss" aria-pressed="${rss}">${stationGlyph("rss")}${t("Add via RSS")}</button>
 </div>`;
 if(mine)return bar+(state.podcasts.length?renderShows(state.podcasts):`<section class="library-empty podcast-start">
  ${stationGlyph("podcast")}<h2>${t("No subscriptions yet")}</h2>
  <p>${t("Search Apple Podcasts by name or author. Open Episodes to listen, or choose Subscribe to save a show here.")}</p>
  <button class="button primary" data-podcast-mode="explore">${t("Explore")}</button></section>`);
 const placeholder=t(rss?"RSS feed URL":"Podcast name or author");
 const field=`<form id="podcast-directory" class="podcast-search" role="search">
  <label>${rss?stationGlyph("rss"):icon("search")}<input type="${rss?"url":"search"}" name="keyword" value="${h(q.keyword)}" placeholder="${h(placeholder)}" aria-label="${h(placeholder)}" autocomplete="off" ${rss?"required":""}></label>
  ${rss?"":podcastFilters(c)}
  <button class="button primary" type="submit" ${busy&&q.keyword?"disabled":""}>${t(rss?"Preview feed":"Search")}</button>
 </form>`;
 const items=q.items??[];
 const feedback=busy?`<p role="status">${t("Loading…")}</p>`:q.error?
  `<p class="form-error" role="alert">${h(q.error)}</p><button class="button" data-action="refresh">${t("Retry")}</button>`:
  !items.length?`<section class="library-empty">${stationGlyph("podcast")}<h2>${t("No results")}</h2><p>${t("Try another name or add an RSS feed.")}</p></section>`:"";
 if(rss&&!items.length)return bar+`<section class="library-empty podcast-start">${stationGlyph("rss")}<h2>${t("Add via RSS")}</h2>
  <p>${t("Paste the podcast’s RSS feed URL to preview it before subscribing.")}</p>${field}${busy||q.error?feedback:""}</section>`;
 const heading=q.keyword?t("Search results"):t("Top podcasts");
 return bar+`<section class="podcast-bar">${field}
  <div class="podcast-caption"><h2>${heading}${q.keyword&&items.length?` <small>${items.length}</small>`:""}</h2>${rss?"":"<span>Apple Podcasts</span>"}</div>
 </section>${feedback?`<div class="podcast-status">${feedback}</div>`:renderShows(items)}`;
}

export function podcastHeading(c:ViewContext,heart=""){
 const {activePodcast:show,h,icon}=c;
 if(!show)return "";
 return `<div class="podcast-heading">
  ${show.artworkURL?`<img src="${h(show.artworkURL)}" alt="" data-cover="${h(show.title)}">`:stationGlyph("podcast")}
  <div><strong>${t("Episodes")}${c.busy||c.error?"":` · ${c.episodeSongs.length}`}</strong><span>${h(show.author||show.title)}</span></div>
  ${heart}${subscriptionButton(c,show)}
  <button class="icon-button" ${c.backStack.at(-1)?.view==="podcasts"?'data-action="back"':'data-view="podcasts"'} title="${h(t("Back to podcasts"))}" aria-label="${h(t("Back to podcasts"))}">${icon("x")}</button>
 </div>`;
}
