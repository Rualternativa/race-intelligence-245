"use strict";
(() => {
 let reportText="", installPrompt=null;
 const official="https://www.dakar.com/en/rankings";
 const formatRank=r=>r?rankText(r):"—";
 const ordered=(rows)=>[...rows].sort((a,b)=>stageNum(a.stage)-stageNum(b.stage));
 const formatGap=n=>{if(!Number.isFinite(n))return "—";const v=Math.round(Math.abs(n));return (n<0?"−":n>0?"+":"")+[Math.floor(v/3600),Math.floor(v/60)%60,v%60].map(i=>String(i).padStart(2,"0")).join(":")};
 function gapSeconds(value){const m=String(value??"").trim().match(/^\+?(\d{1,3}):([0-5]\d):([0-5]\d)$/);return m?+m[1]*3600+ +m[2]*60+ +m[3]:null}
 function chosenStage(){
  const stages=data?.stages||[],sel=$("report-stage").value;
  if(sel!=="latest")return stages.find(s=>s.id===sel);
  const recent=ordered(myResults()).at(-1);
  return stages.find(s=>s.id===recent?.stage)||stages.find(s=>s.date>=today())||stages.at(-1);
 }
 function report(){
  if(!data)return;
  const s=chosenStage(),body=$("report-body");body.replaceChildren();
  if(!s){body.append(elem("p","Calendário ainda indisponível."));reportText="Calendário ainda indisponível.";return}
  const own=myResults(),at=own.filter(r=>r.stage===s.id);
  const scope=at.some(r=>r.scope==="Ultimate")?"Ultimate":at[0]?.scope;
  const sr=at.find(r=>r.type==="stage"&&r.scope===scope),or=at.find(r=>r.type==="overall"&&r.scope===scope);
  const previous=scope?ordered(own.filter(r=>r.type==="overall"&&r.scope===scope&&stageNum(r.stage)<stageNum(s.id))).at(-1):null;
  const lines=[s.kind+" · "+fmtDate(s.date)+" · "+s.route.replaceAll(" > "," → ")];
  if(sr)lines.push("Classificação da etapa: "+formatRank(sr)+(sr.time?" · Tempo: "+sr.time:"")+(sr.gap?" · Diferença: "+sr.gap:"")+".");
  if(or)lines.push("Classificação geral: "+formatRank(or)+(or.gap?" · Diferença para o líder: "+or.gap:"")+".");
  if(or&&previous){const change=previous.rank-or.rank;lines.push("Face a "+labelStage(previous.stage)+": "+(change>0?"recuperou "+change+" posição(ões)":change<0?"perdeu "+(-change)+" posição(ões)":"manteve a posição")+".")}
  if(!sr&&!or)lines.push(s.date>today()?"Etapa futura; ainda sem resultados.":"Não existem resultados estruturados confirmados para esta etapa. Consulta a classificação oficial.");
  if(s.specialKm!=null)lines.push("Especial programada: "+fmtKm(s.specialKm)+" · Total: "+fmtKm(s.totalKm)+".");
  const w=(data.forecasts||[]).find(w=>w.stage===s.id)||((data.weather?.stage===s.id)?data.weather:null);
  if(w&&w.date===s.date&&s.date>=today()&&Number.isFinite(w.min)&&Number.isFinite(w.max))lines.push("Previsão em "+w.city+": "+Math.round(w.min)+"–"+Math.round(w.max)+" °C (recolhida "+fmtStamp(w.observedAt)+").");
  $("report-scope").textContent=scope||"Sem resultado verificado";
  body.append(elem("h3",lines[0]));lines.slice(1).forEach(l=>body.append(elem("p",l)));
  body.append(link("Consultar fonte oficial ↗",or?.url||sr?.url||s.url));
  reportText=["🏁 RACE INTELLIGENCE 245","Pedro Gonçalves / Nuno Sousa",...lines,"Âmbito: "+(scope||"Não disponível"),"Recolha: "+fmtStamp(data.updatedAt)+" (Portugal)","Fonte: "+(or?.url||sr?.url||s.url),...(location.protocol==="https:"?["https://rualternativa.github.io/race-intelligence-245/"]:[])].join("\n");
  $("report-feedback").textContent="";
  metrics(own,scope,s);
  const ai=$("ai-digest");ai.replaceChildren();
  if(data.dailyAI?.stage===s.id&&Array.isArray(data.dailyAI.lines)&&data.dailyAI.lines.length){
   ai.append(elem("strong","Edição assistida por IA · "+fmtStamp(data.dailyAI.generatedAt)));
   data.dailyAI.lines.forEach(line=>ai.append(elem("p",line)));
   ai.append(elem("small","Seleção editorial automática de frases verificadas; os dados originais constam acima."));
  }else ai.append(elem("small","Edição IA opcional. O relatório automático funciona sempre, sem chave de API."));
 }
 function metrics(own,scope,s){
  const box=$("extended-metrics"),gaps=$("gap-history");box.replaceChildren();gaps.replaceChildren();
  const effectiveScope=scope||ordered(own).at(-1)?.scope;
  const general=ordered(own.filter(r=>r.type==="overall"&&r.scope===effectiveScope&&stageNum(r.stage)<=stageNum(s.id)));
  const timed=own.filter(r=>r.type==="stage"&&r.scope===effectiveScope&&stageNum(r.stage)<=stageNum(s.id));
  const recent=general.at(-1),earlier=general.at(-2);
  const a=gapSeconds(recent?.gap),b=gapSeconds(earlier?.gap);
  const values=[["Etapas com resultado",timed.length||"—"],["Melhor etapa",timed.length?Math.min(...timed.map(r=>r.rank))+".º":"—"],["Variação da última geral",recent&&earlier?(earlier.rank-recent.rank>0?"+":"")+(earlier.rank-recent.rank):"—"],["Variação para o líder",a!==null&&b!==null?formatGap(a-b):"—"]];
  for(const [name,value] of values){const el=elem("article");el.append(elem("small",name),elem("strong",String(value)));box.append(el)}
  if(general.length){gaps.append(elem("strong","Diferença para o líder · "+effectiveScope));for(const r of general.slice(-5).reverse()){const row=elem("div",null,"gap-row");row.append(elem("span",labelStage(r.stage)),elem("strong",r.gap||"—"));gaps.append(row)}}else gaps.append(elem("p","A evolução será calculada quando houver classificações comparáveis.","muted"));
 }
 function populateReports(){
  const sel=$("report-stage"),value=sel.value;sel.replaceChildren();
  const opt=elem("option","Mais recente");opt.value="latest";sel.append(opt);
  for(const s of data.stages||[]){const o=elem("option",s.kind+" · "+fmtDate(s.date));o.value=s.id;sel.append(o)}
  if([...sel.options].some(o=>o.value===value))sel.value=value;report();
 }
 function forecast(){
  const grid=$("forecast-grid");grid.replaceChildren();
  const stages=(data.stages||[]).filter(s=>s.date>=today()&&!["T","R"].includes(s.id)).slice(0,5);
  for(const s of stages){
   const w=(data.forecasts||[]).find(w=>w.stage===s.id&&w.date===s.date)||(data.weather?.stage===s.id&&data.weather?.date===s.date?data.weather:null);
   const card=elem("article",null,"forecast-card");card.append(elem("small",s.kind+" · "+fmtDate(s.date)),elem("h3",w?.city||s.route.split(">").at(-1).trim()));
   const stale=w&&((Date.now()-Date.parse(w.observedAt))>3*3600000);
   card.append(elem("strong",Number.isFinite(w?.min)&&Number.isFinite(w?.max)?Math.round(w.min)+"–"+Math.round(w.max)+" °C":"—"));
   const detail=elem("div",w?"Vento: "+(Number.isFinite(w.wind)?Math.round(w.wind)+" km/h":"—")+" · Chuva: "+(Number.isFinite(w.rain)?w.rain+" mm":"—"):"Sem previsão disponível","weather-detail");card.append(detail);
   if(w)card.append(elem("small",(stale?"Previsão antiga · ":"Recolhida · ")+fmtStamp(w.observedAt)));grid.append(card);
  }
  if(!stages.length)grid.append(elem("p","Sem próximas etapas no calendário.","muted"));
  $("forecast-note").textContent="Previsões no centro da cidade de chegada, não no traçado cronometrado. "+(data.sources?.forecast?.state==="error"?"A última recolha teve falhas; verifica as datas de cada previsão.":"As previsões mudam; não utilizar para decisões operacionais.");
 }
 function stageExtra(){
  const target=$("stage-extra");target.replaceChildren();if(!data)return;
  const s=(data.stages||[]).find(x=>x.id===selectedStage);if(!s)return;
  const a=resultFor(s.id,"stage"),b=resultFor(s.id,"overall");
  if(a||b)target.append(elem("p","Etapa: "+formatRank(a)+(a?" ("+a.scope+")":"")+" · Geral: "+formatRank(b)+(b?" ("+b.scope+")":"")));
  if(!a&&!b)target.append(elem("p","Sem resultados verificados para esta etapa."));
 }
 function media(){
  const list=$("media-stories");list.replaceChildren();
  for(const n of (data.officialNews||[]).slice(0,6)){const a=link("",n.url,"newsitem");a.append(elem("strong",n.title),elem("small","Dakar · "+fmtDate(n.date)+" ↗"));list.append(a)}
  if(!list.children.length)list.append(elem("p","Ainda não há publicações recolhidas.","muted"));
 }
 function live(){
  const stale=!data||!Number.isFinite(Date.parse(data.updatedAt))||Date.now()-Date.parse(data.updatedAt)>60*60000,day=today(),offline=!navigator.onLine;
  $("live-indicator").className="live-dot"+(offline?" offline":!stale?" ready":"");
  $("live-title").textContent=offline?"Modo offline":day<"2027-01-09"?"Preparação da prova":day>"2027-01-23"?"Pós-prova":"Acompanhamento da corrida";
  $("live-detail").textContent=(offline?"Sem ligação. Última cópia disponível. ":stale?"Dados possivelmente desatualizados. ":"Atualização automática ativa. ")+(data?.updatedAt?"Recolha "+fmtStamp(data.updatedAt)+". ":"")+"GPS e tempos em direto: Race Center oficial.";
 }
 function refresh(){if(!data)return;populateReports();forecast();stageExtra();media();live()}
 function save(content,name,type){const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
 function csvCell(value){const s=String(value??"");return '"'+(/^[=+\-@\t\r]/.test(s)?"'"+s:s).replaceAll('"','""')+'"'}
 $("report-stage").addEventListener("change",report);
 $("copy-report").addEventListener("click",async()=>{if(!reportText)return;try{await navigator.clipboard.writeText(reportText);$("report-feedback").textContent="Relatório copiado."}catch{$("report-feedback").textContent="Não foi possível copiar. Usa Guardar TXT."}});
 $("download-report").addEventListener("click",()=>{if(reportText)save(reportText,"Race-Intelligence-245-relatorio.txt","text/plain;charset=utf-8")});
 $("export-results").addEventListener("click",()=>{if(!data)return;const fields=["bib","stage","type","scope","rank","time","gap","url","observedAt"];const rows=ordered(data.results||[]);save("\ufeff"+[fields.map(csvCell).join(";"),...rows.map(r=>fields.map(k=>csvCell(k==="bib"?r.bib??245:r[k])).join(";"))].join("\r\n"),"Race-Intelligence-245-resultados.csv","text/csv;charset=utf-8");$("report-feedback").textContent=rows.length?"CSV exportado.":"CSV sem resultados: apenas cabeçalhos, enquanto não houver classificações."});
 window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e});
 window.addEventListener("appinstalled",()=>{$("install-app").textContent="Aplicação instalada";$("install-app").disabled=true});
 $("install-app").addEventListener("click",async()=>{if(installPrompt){const p=installPrompt;installPrompt=null;await p.prompt();return}
  $("install-instructions").textContent=/iPhone|iPad|iPod/.test(navigator.userAgent)?"No Safari, toca em Partilhar e escolhe Adicionar ao ecrã principal.":"No menu do Chrome ou Edge, procura Instalar aplicação ou Adicionar ao ecrã principal. Se a opção não existir, guarda como favorito. A instalação precisa do site HTTPS publicado.";
  $("install-dialog").showModal();
 });
 if(window.matchMedia("(display-mode: standalone)").matches){$("install-app").textContent="Aplicação instalada";$("install-app").disabled=true}
 if(location.protocol==="https:"&&"serviceWorker" in navigator){navigator.serviceWorker.register("./sw.js").catch(e=>console.warn("Modo offline indisponível",e))}
 // Accessible gallery; ordinary image links remain usable without JavaScript.
 const photoDialog=$("photo-dialog");
 const galleries=[...document.querySelectorAll("#galeria [data-photo]")];
 if(photoDialog&&galleries.length&&typeof photoDialog.showModal==="function"){
  let photoIndex=0,previousFocus=null;
  function showPhoto(index){
   photoIndex=(index+galleries.length)%galleries.length;
   const source=galleries[photoIndex],img=source.querySelector("img");
   $("photo-dialog-image").src=source.href;
   $("photo-dialog-image").alt=img.alt;
   $("photo-dialog-caption").textContent=source.closest("figure").querySelector("figcaption").textContent;
   $("photo-position").textContent=(photoIndex+1)+" / "+galleries.length;
  }
  for(const anchor of document.querySelectorAll(".gallery-open"))anchor.addEventListener("click",event=>{
   if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.button!==0)return;
   event.preventDefault();previousFocus=anchor;showPhoto(Number(anchor.dataset.photo));photoDialog.showModal();
  });
  $("photo-prev").addEventListener("click",()=>showPhoto(photoIndex-1));
  $("photo-next").addEventListener("click",()=>showPhoto(photoIndex+1));
  photoDialog.addEventListener("keydown",event=>{if(event.key==="ArrowLeft"){event.preventDefault();showPhoto(photoIndex-1)}else if(event.key==="ArrowRight"){event.preventDefault();showPhoto(photoIndex+1)}});
  photoDialog.addEventListener("close",()=>{if(previousFocus)previousFocus.focus()});
 }
 document.addEventListener("race:data",refresh);document.addEventListener("race:stage",stageExtra);window.addEventListener("online",live);window.addEventListener("offline",live);
 if(data)refresh();else live();
})();
