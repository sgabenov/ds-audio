import type { ViewContext } from "./main";
import type { Podcast } from "./mygo";
import { t } from "./i18n";
import { stationGlyph } from "./station-icons";
import "./podcasts.css";

export function sameShow(a:Podcast,b:Podcast){
 return a.id===b.id||!!a.feedURL&&a.feedURL===b.feedURL;
}

export function subscriptionButton(c:ViewContext,show:Podcast){
 const saved=c.state.podcasts.some(p=>sameShow(p,show));
 return `<button class="button ${saved?"subtle":"primary"}" data-subscribe="${c.h(show.id)}">${t(saved?"Unsubscribe":"Subscribe")}</button>`;
}

export function podcastDirectory(c:ViewContext,renderShows:(items:Podcast[])=>string){
 const {state,busy,onlineError,onlineKeyword,shows,podcastRSS,h,icon}=c;
 const items=shows??state.podcasts;
 const empty=!state.podcasts.length&&shows===null;
 const placeholder=t(podcastRSS?"RSS feed URL":"Podcast name or author");
 const field=`<form id="podcast-directory" class="podcast-search" role="search">
  <label>${podcastRSS?stationGlyph("rss"):icon("search")}<input type="${podcastRSS?"url":"search"}" name="keyword" value="${h(onlineKeyword)}" placeholder="${h(placeholder)}" aria-label="${h(placeholder)}" autocomplete="off" required></label>
  <button class="button primary" type="submit" ${busy?"disabled":""}>${t(podcastRSS?"Preview feed":"Search")}</button>
 </form>`;
 const mode=`<button class="podcast-switch" data-podcast-mode="${podcastRSS?"search":"rss"}">${podcastRSS?icon("search"):stationGlyph("rss")}${t(podcastRSS?"Search podcasts":"Add via RSS")}</button>`;
 const status=busy?`<p role="status">${t("Loading…")}</p>`:onlineError?`<p class="form-error" role="alert">${h(onlineError)}</p>`:"";
 if(empty)return `<section class="library-empty podcast-start">${stationGlyph("podcast")}
  <h2>${t(podcastRSS?"Add via RSS":"Find a podcast")}</h2>
  <p>${t(podcastRSS?"Paste the podcast’s RSS feed URL to preview it before subscribing.":"Search Apple Podcasts by name or author. Open Episodes to listen, or choose Subscribe to save a show here.")}</p>
  ${field}${mode}${status}</section>`;
 const title=shows===null?"My podcasts":"Search results";
 const back=`<button class="podcast-switch" data-view="podcasts">${icon("chevron-left")}${t("My podcasts")}</button>`;
 const feedback=status||(!items.length?`<section class="library-empty">${stationGlyph("podcast")}<h2>${t("No results")}</h2><p>${t("Try another name or add an RSS feed.")}</p></section>`:"");
 return `<section class="podcast-bar">
  ${field}${mode}
  <div class="podcast-caption"><h2>${t(title)} <small>${items.length}</small></h2>${shows!==null||onlineError||busy?back:""}</div>
 </section>${feedback?`<div class="podcast-status">${feedback}</div>`:renderShows(items)}`;
}

export function podcastHeading(c:ViewContext,heart=""){
 const {activePodcast:show,h,icon}=c;
 if(!show)return "";
 return `<div class="podcast-heading">
  ${show.artworkURL?`<img src="${h(show.artworkURL)}" alt="" data-cover="${h(show.title)}">`:stationGlyph("podcast")}
  <div><strong>${t("Episodes")}${c.busy||c.error?"":` · ${c.episodeSongs.length}`}</strong><span>${h(show.author||show.title)}</span></div>
  ${heart}${subscriptionButton(c,show)}
  <button class="icon-button" data-view="podcasts" title="${h(t("Back to podcasts"))}" aria-label="${h(t("Back to podcasts"))}">${icon("x")}</button>
 </div>`;
}
