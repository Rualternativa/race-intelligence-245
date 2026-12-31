"use strict";
const $=id=>document.getElementById(id);
const fmtDate=s=>{if(!s)return "—";const d=new Date(s.length===10?s+"T12:00:00Z":s);return Number.isNaN(+d)?"—":new Intl.DateTimeFormat("pt-PT",{day:"2-digit",month:"short",timeZone:"Europe/Lisbon"}).format(d)};
const fmtStamp=s=>{if(!s)return "—";const d=new Date(s);return Number.isNaN(+d)?"—":new Intl.DateTimeFormat("pt-PT",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit",timeZone:"Europe/Lisbon"}).format(d)};
const today=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Lisbon",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const fmtKm=k=>Number.isFinite(k)?k.toLocaleString("pt-PT")+" km":"—";
const stageNum=s=>s==="P"?0:Number(s);
const rankText=r=>r? r.rank+".º":"—";
const safeUrl=(url,fallback)=>{try {const u=new URL(url);if(u.protocol==="https:")return u.href}catch{}return fallback};
const elem=(tag,text,cls)=>{let n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
const link=(text,url,cls)=>{let a=elem("a",text,cls);a.href=safeUrl(url,"https://www.dakar.com/en/");a.target="_blank";a.rel="noopener noreferrer";return a};
let data=null, filter="all", running=false;
function mostRecent(type){const all=(data.results||[]).filter(r=>r.type===type);const ultimate=all.filter(r=>r.scope==="Ultimate");return (ultimate.length?ultimate:all).sort((a,b)=>stageNum(a.stage)-stageNum(b.stage)).at(-1)}
function resultFor(id,type){const all=(data.results||[]).filter(r=>r.stage===id&&r.type===type);return all.find(r=>r.scope==="Ultimate")||all[0]}
function labelStage(id){return id==="P"?"Prólogo":"Etapa "+id}
function render(){
 const day=today(), stages=data.stages||[];
 const overall=mostRecent("overall"),stage=mostRecent("stage"),gapRecord=overall;
 const raceStatus=day<"2027-01-09"?"PRÉ-PROVA · 9 JANEIRO":day>"2027-01-23"?"PROVA ENCERRADA":"DAKAR 2027 · EM CURSO";
 $("race-status").textContent=raceStatus;
 const age=(Date.now()-Date.parse(data.updatedAt))/60000;
 const problems=Object.values(data.sources||{}).filter(x=>x.state==="error").length;
 $("freshness").textContent=(age>60?"Dados possivelmente desatualizados · ":"Dados recolhidos · ")+fmtStamp(data.updatedAt)+(problems?" · "+problems+" fonte(s) com falha":"");
 $("overall").textContent=rankText(overall);
 $("overall-note").textContent=overall?labelStage(overall.stage)+" · "+overall.scope:"A aguardar resultados oficiais";
 $("stage-rank").textContent=rankText(stage);
 $("stage-note").textContent=stage?labelStage(stage.stage)+" · "+stage.scope:"A aguardar resultados oficiais";
 $("gap").textContent=gapRecord?.gap||"—";
 $("gap-note").textContent=gapRecord?labelStage(gapRecord.stage)+" · "+gapRecord.scope:"A aguardar resultados oficiais";
 const timed=stages.filter(s=>/^\d+$/.test(s.id));
 $("progress").textContent=timed.length?timed.filter(s=>s.date<day).length+" / "+timed.length:"—";
 $("progress-note").textContent="Etapas com data passada, exclui o prólogo";
 const next=stages.find(s=>s.date>=day);
 $("next-title").textContent=next?(next.date===day?"No calendário de hoje":"Próxima etapa"):"Calendário";
 $("next-date").textContent=next?fmtDate(next.date):"—";
 $("next-route").textContent=next?next.route.replaceAll(" > "," → "):stages.length?"Prova concluída no calendário":"Calendário indisponível";
 $("next-special").textContent=fmtKm(next?.specialKm);
 $("next-total").textContent=fmtKm(next?.totalKm);
 $("next-link").href=safeUrl(next?.url,"https://www.dakar.com/en/overall-route");
 renderChart(overall); renderStages(); renderNews(); renderSources();
 const bulletin=["🏁 DAKAR 2027 · #245","Pedro Gonçalves / Nuno Sousa","Toyota Hilux T1+ | SVR | Ultimate",""];
 if(stage) bulletin.push(labelStage(stage.stage)+": "+rankText(stage)+" ("+stage.scope+")");
 if(overall) bulletin.push("Geral "+labelStage(overall.stage)+": "+rankText(overall)+" ("+overall.scope+")");
 if(gapRecord?.gap) bulletin.push("Diferença para o líder: "+gapRecord.gap);
 if(!overall&&!stage) bulletin.push(day<"2027-01-09"?"A aguardar o início da competição.":"Sem resultados estruturados verificados nesta aplicação. Consultar a classificação oficial.");
 if(next) bulletin.push("",(next.date===day?"Hoje: ":"Próximo: ")+next.kind+" · "+next.route.replaceAll(" > "," → ")+" ("+fmtDate(next.date)+")",...(next.specialKm!=null?["Especial: "+fmtKm(next.specialKm)]:[]));
 bulletin.push("","Fonte: https://www.dakar.com/en/rankings","Dados recolhidos: "+fmtStamp(data.updatedAt)+" (hora de Portugal)","🇵🇹 Força, Pedro e Nuno!");
 if(location.protocol==="https:") bulletin.push("Acompanhamento: "+location.href.split("#")[0]);
 $("bulletin").textContent=bulletin.join("\n");
}
function renderChart(overall){
 const c=$("chart"); c.replaceChildren();
 let rows=(data.results||[]).filter(r=>r.type==="overall"&&r.scope===overall?.scope).sort((a,b)=>stageNum(a.stage)-stageNum(b.stage));
 $("ranking-info").textContent=overall?"Âmbito: "+overall.scope+" · Dados observados em "+fmtStamp(overall.observedAt)+". Resultados sujeitos a correções.":data.rankingsState==="pending"?"A primeira classificação está prevista para 9 de janeiro.":"Se o formato oficial não for reconhecido, o resultado não é estimado.";
 if(!rows.length){c.className="chart empty"; c.append(elem("div","↗","empty-icon"),elem("strong","Sem classificações verificadas"),elem("p","A evolução será apresentada quando os dados oficiais estiverem disponíveis num formato reconhecido."));return}
 c.className="chart bars";c.setAttribute("aria-label","Classificação geral por etapa: posições menores são melhores");
 const max=Math.max(...rows.map(r=>r.rank));
 rows.forEach(r=>{const b=elem("div",null,"baritem"),bar=elem("span");bar.style.height=(30+65*(max+1-r.rank)/max)+"%"; b.append(elem("strong",rankText(r)),bar,elem("small",r.stage==="P"?"P":"E"+r.stage)); c.append(b)});
}
function renderStages(){
 const tbody=$("stages");tbody.replaceChildren();let day=today();
 const filtered=(data.stages||[]).filter(s=>filter==="all"||(filter==="future"?s.date>=day:s.date<day));
 filtered.forEach(s=>{
   let tr=elem("tr",null,"stage-row"+(s.date===day?" current":""));let first=elem("td",s.kind);
   if(s.date===day)first.append(elem("span","Hoje","rowbadge"));
   const sr=resultFor(s.id,"stage"),or=resultFor(s.id,"overall");
   const rankCell=r=>{let td=elem("td",r?rankText(r):"—");if(r)td.title=r.scope;return td};
   const last=elem("td");last.append(link("↗",s.url,"table-arrow"));
   tr.append(first,elem("td",fmtDate(s.date)),elem("td",s.route.replaceAll(" > "," → ")),elem("td",fmtKm(s.specialKm)),rankCell(sr),rankCell(or),last);tbody.append(tr)
 });
 if(!filtered.length){let tr=elem("tr"),td=elem("td","Sem etapas nesta seleção.");td.colSpan=7;tr.append(td);tbody.append(tr)}
}
function renderNews(){
 const list=$("news");list.replaceChildren();
 $("news-link").href=safeUrl(data.sources?.news?.url,"https://news.google.com/");
 (data.news||[]).forEach(n=>{const a=link("",n.url,"newsitem");a.append(elem("strong",n.title),elem("small",n.source+" · "+fmtDate(n.date)+" ↗"));list.append(a)});
 if(!data.news?.length)list.append(elem("p","Ainda não há notícias no feed.","muted"));
 const a=link("Pedro Gonçalves e Nuno Sousa sobem à categoria Ultimate no Dakar 2027 com Toyota Hilux T1+ ↗","https://www.autosport.pt/todooterreno/pedro-goncalves-e-nuno-sousa-sobem-a-categoria-ultimate-no-dakar-2027-com-toyota-hilux-t1/","newsitem");
 a.append(elem("small","Autosport · 17 dez · Referência de apresentação da equipa"));list.append(a);
 const officialTitle=elem("h3","Da organização Dakar","news-subhead");list.append(officialTitle);
 (data.officialNews||[]).forEach(n=>{const a=link("",n.url,"newsitem");a.append(elem("strong",n.title),elem("small",n.source+" · "+fmtDate(n.date)+" ↗"));list.append(a)});
}
function renderSources(){
 const list=$("source-list");list.replaceChildren();
 for(const [key,name] of [["route","Dakar · percurso oficial"],["rankings","Dakar · classificações oficiais"],["news","Google Notícias · RSS"],["officialNews","Dakar · notícias oficiais"]]){
  const s=data.sources?.[key]; if(!s)continue;
  const row=elem("div",null,"source-row"), left=elem("div"),a=link(name+" ↗",s.url);const title=elem("strong");title.append(a);
  left.append(title,elem("small",s.detail+" · Último sucesso: "+fmtStamp(s.lastSuccess)));
  row.append(left,elem("span",s.state==="ok"?"Consultada":"Falha na recolha","source-state"+(s.state==="ok"?"":" error")));list.append(row);
 }
 const row=elem("div",null,"source-row");row.append(link("Race Center oficial · resultados em direto ↗","https://www.dakar.live.worldrallyraidchampionship.com/en/"),elem("span","Ligação externa","source-state"));list.append(row);
}
async function load(){
 if(running)return;running=true;$("refresh").disabled=true;
 try{
  const res=await fetch("./data/snapshot.json?t="+Date.now(),{cache:"no-store"});
  if(!res.ok)throw Error("HTTP "+res.status);
  const next=await res.json();if(next.schema!==1||!Array.isArray(next.stages))throw Error("Formato de dados inválido");
  data=next;render();
 }catch(e){$("freshness").textContent="Não foi possível carregar os dados"+(data?" · a mostrar versão anterior":" · abre através de um servidor HTTP")+".";console.error(e)}
 finally{running=false;$("refresh").disabled=false}
}
$("refresh").addEventListener("click",load);
document.querySelectorAll("[data-filter]").forEach(b=>b.addEventListener("click",()=>{filter=b.dataset.filter;document.querySelectorAll("[data-filter]").forEach(x=>{x.classList.toggle("active",x===b);x.setAttribute("aria-pressed",x===b)});if(data)renderStages()}));
$("copy").addEventListener("click",async()=>{try{await navigator.clipboard.writeText($("bulletin").textContent);$("share-message").textContent="Boletim copiado."}catch{$("share-message").textContent="Seleciona o texto do boletim e copia manualmente."}});
$("share").addEventListener("click",async()=>{const text=$("bulletin").textContent;if(navigator.share){try{await navigator.share({text});return}catch(e){if(e.name==="AbortError")return}}window.open("https://wa.me/?text="+encodeURIComponent(text),"_blank","noopener,noreferrer")});
load();setInterval(load,60000);
