"use strict";
/* Pure calculation functions; no inferred official ranks, no cross-special segments. */
const PerformanceAnalytics = (()=>{
 const valid=n=>Number.isInteger(n)&&n>=0;
 const own=(point,bib)=>point?.results?.find(x=>x.bib===bib);
 const elapsed=(point,bib)=>{const n=own(point,bib)?.elapsedSeconds;return valid(n)?n:null};
 const ordered=special=>[...(special?.points||[])].sort((a,b)=>a.order-b.order);
 function autoRival(special,target=245){
  const points=ordered(special);
  for(const p of points.reverse()){
   if(elapsed(p,target)===null)continue;
   const others=(p.results||[]).filter(x=>x.bib!==target&&valid(x.elapsedSeconds)).sort((a,b)=>a.elapsedSeconds-b.elapsedSeconds||a.bib-b.bib);
   if(others.length)return others[0].bib;
  }
  return null;
 }
 function rows(special,rival,target=245){
  const points=ordered(special);
  return points.map((p,i)=>{
   const a=elapsed(p,target),b=elapsed(p,rival),previous=i?points[i-1]:null;
   const consecutive=i===0||p.order===previous.order+1;
   const slice=bib=>{
    const current=elapsed(p,bib),prior=i?elapsed(previous,bib):0;
    return consecutive&&current!==null&&prior!==null&&current>=prior?current-prior:null;
   };
   const segA=slice(target),segB=slice(rival);
   const times=(special?.entrants||[]).map(x=>slice(x.bib)).filter(x=>x!==null);
   return {label:p.label,km:p.km??null,own:a,rival:b,rank:own(p,target)?.rank??null,
     gap:a!==null&&b!==null?a-b:null,ownSegment:segA,rivalSegment:segB,
     segmentGap:segA!==null&&segB!==null?segA-segB:null,
     segmentRank:segA!==null?1+times.filter(t=>t<segA).length:null,
     sample:times.length,segmentLabel:(previous?.label||"Partida")+" → "+p.label};
  });
 }
 function summary(rows){
  const comparable=rows.filter(r=>r.gap!==null),segments=rows.filter(r=>r.segmentGap!==null);
  return {last:comparable.at(-1),count:comparable.length,best:segments.reduce((best,r)=>!best||r.segmentGap<best.segmentGap?r:best,null)};
 }
 function format(seconds,signed=false){
  if(!Number.isInteger(seconds)||(!signed&&seconds<0))return "—";
  const abs=Math.abs(seconds),base=[Math.floor(abs/3600),Math.floor(abs/60)%60,abs%60].map(x=>String(x).padStart(2,"0")).join(":");
  return (signed?(seconds<0?"−":seconds>0?"+":""):"")+base;
 }
 return {autoRival,rows,summary,format};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=PerformanceAnalytics;

if(typeof document!=="undefined")(()=>{
 const model=PerformanceAnalytics,stageEl=$("perf-stage"),specialEl=$("perf-special"),rivalEl=$("perf-rival");
 let shown=[],context=null,lastScope="";
 const setOptions=(element,options,selected)=>{
  element.replaceChildren(...options.map(([value,text])=>{const e=elem("option",text);e.value=String(value);return e}));
  element.value=options.some(o=>String(o[0])===selected)?selected:String(options[0]?.[0]??"");
 };
 const tone=n=>n===null?"perf-neutral":n<0?"perf-gain":n>0?"perf-loss":"perf-neutral";
 const nameFor=(special,bib)=>{const e=special?.entrants?.find(x=>x.bib===bib);return bib===null?"—":"#"+bib+(e?.name?" · "+e.name:"")};
 const label=s=>s.kind+" · "+fmtDate(s.date);
 function render(){
  if(!data)return;
  const stages=data.stages.filter(s=>!["T","R"].includes(s.id)),day=today(),timing=data.liveTiming||{};
  setOptions(stageEl,[["auto","Automática · etapa do dia"],...stages.map(s=>[s.id,label(s)])],stageEl.value);
  const s=stageEl.value==="auto"?(stages.find(x=>x.date===day)||stages.find(x=>x.date>day)||stages.at(-1)):stages.find(x=>x.id===stageEl.value);
  const record=timing.stages?.find(x=>x.id===s?.id);
  const specials=[...(record?.specials||[])].sort((a,b)=>a.order-b.order);
  const active=specials.find(x=>x.id===record?.activeSpecial?.id)||specials.at(-1);
  // Preserve user choices within the current stage; reset to automatic when changing stage.
  const scope=s?.id||"",changed=scope!==lastScope;
  setOptions(specialEl,[["auto","Mais recente"],...specials.map(x=>[x.id,x.label+(Number.isFinite(x.distanceKm)?" · "+fmtKm(x.distanceKm):"")])],changed?"auto":specialEl.value);
  specialEl.disabled=!specials.length;
  const special=specialEl.value==="auto"?active:specials.find(x=>x.id===specialEl.value);
  const others=(special?.entrants||[]).filter(x=>x.bib!==245).sort((a,b)=>a.bib-b.bib);
  setOptions(rivalEl,[["auto","Melhor rival disponível"],...others.map(x=>[x.bib,nameFor(special,x.bib)])],changed?"auto":rivalEl.value);
  rivalEl.disabled=!others.length;
  const rival=rivalEl.value==="auto"?model.autoRival(special):Number(rivalEl.value);
  const rivalName=nameFor(special,rival);
  lastScope=scope;
  $("perf-title").textContent=s?label(s)+" · "+(special?.label||s.route.replaceAll(" > "," → ")):"Calendário indisponível";
  $("perf-ref").textContent=rivalName;
  shown=special?model.rows(special,rival):[];
  const result=model.summary(shown);
  context={stage:s?.id,special:special?.label,rival,rivalName,observed:record?.observedAt,state:timing.state,title:$("perf-title").textContent};
  const status=$("perf-state");status.className="live-status";
  const stale=!navigator.onLine||timing.state==="error"||(s?.date===day&&(!record?.observedAt||Date.now()-Date.parse(record.observedAt)>30*60000));
  if(shown.some(r=>r.own!==null||r.rival!==null)){status.textContent=stale?"Dados desatualizados":s?.date<day?"Histórico":"Dados recebidos";status.classList.add(stale?"stale":"current")}
  else status.textContent=s?.date>day?"Por decorrer":timing.state==="error"?"Falha na recolha":"A aguardar parciais";
  const setMetric=(id,n)=>{const el=$(id);el.textContent=model.format(n,true);el.className=tone(n)};
  $("perf-common").textContent=result.last?.label||"—";
  setMetric("perf-gap",result.last?.gap??null);setMetric("perf-best",result.best?.segmentGap??null);
  $("perf-best-label").textContent=result.best?.segmentLabel||"";
  $("perf-count").textContent=shown.length?result.count+" / "+shown.length:"—";
  const tbody=$("perf-rows");tbody.replaceChildren();
  if(!shown.length){const tr=elem("tr"),td=elem("td",record?.points?.length?"A fonte atual contém apenas o dorsal 245; falta o feed comparativo da categoria Ultimate.":"Sem tempos intermédios comparáveis disponíveis para esta especial.","perf-no-data");td.colSpan=9;tr.append(td);tbody.append(tr)}
  for(const r of shown){
   const tr=elem("tr");
   const values=[r.label,fmtKm(r.km),model.format(r.own),r.rank===null?"—":r.rank+".º",model.format(r.rival),model.format(r.gap,true),model.format(r.ownSegment),model.format(r.segmentGap,true),r.segmentRank===null?"—":r.segmentRank+".º / "+r.sample];
   values.forEach((v,i)=>tr.append(elem("td",v,i===5?tone(r.gap):i===7?tone(r.segmentGap):"")));tbody.append(tr)
  }
  const chart=$("perf-chart"),bars=$("perf-bars");bars.replaceChildren();const comparable=shown.filter(r=>r.gap!==null);chart.hidden=!comparable.length;
  const max=Math.max(1,...comparable.map(r=>Math.abs(r.gap)));
  for(const r of comparable){
   const row=elem("div",null,"perf-bar-row"),track=elem("div",null,"perf-bar-track"),bar=elem("span",null,"perf-bar"+(r.gap<0?" negative":""));
   bar.style.width=(Math.abs(r.gap)/max*50)+"%";bar.style.left=(r.gap<0?50-Math.abs(r.gap)/max*50:50)+"%";track.append(bar);
   row.append(elem("span",r.label),track,elem("span",model.format(r.gap,true),"perf-bar-value "+tone(r.gap)));bars.append(row);
  }
  $("perf-source").textContent=(special?"Fonte: feed autorizado de tempos Ultimate (não GPS).":timing.state==="error"?"Falha na última recolha.":"Aguarda feed autorizado com tempos de vários concorrentes da Ultimate.")+(record?.observedAt?" Recolha: "+fmtStamp(record.observedAt)+" (PT).":"")+(rivalEl.value==="auto"&&rival!==null?" Referência automática: rival mais rápido no último ponto comum disponível, fixo na tabela.":"")+(stale&&shown.length?" Dados potencialmente desatualizados.":"");
  $("perf-csv").disabled=$("perf-print").disabled=!shown.some(r=>r.own!==null||r.rival!==null);
 }
 const csvCell=v=>{let s=String(v??"");if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
 $("perf-csv").addEventListener("click",()=>{
  if(!context||!shown.length)return;
  const header=["Etapa","Especial","Dorsal referência","Ponto","Km","Tempo 245 (s)","Pos. oficial acumulada","Tempo rival (s)","Dif. acumulada (s)","Segmento 245 (s)","Segmento rival (s)","Dif. segmento (s)","Pos. segmento calculada","N concorrentes comparáveis","Recolha UTC","Estado feed"];
  const values=shown.map(r=>[context.stage,context.special,context.rival,r.label,r.km,r.own,r.rank,r.rival,r.gap,r.ownSegment,r.rivalSegment,r.segmentGap,r.segmentRank,r.sample,context.observed,context.state]);
  const csv="\ufeff"+[header,...values].map(line=>line.map(v=>typeof v==="number"?String(v):csvCell(v)).join(";")).join("\r\n");
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"})),a=elem("a");a.href=url;a.download="Race245-parciais-etapa-"+(context.stage||"")+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
 });
 $("perf-print").addEventListener("click",()=>{document.body.classList.add("perf-print");window.print()});
 window.addEventListener("afterprint",()=>document.body.classList.remove("perf-print"));
 stageEl.addEventListener("change",render);specialEl.addEventListener("change",render);rivalEl.addEventListener("change",render);
 document.addEventListener("race:data",render);window.addEventListener("online",render);window.addEventListener("offline",render);
 if(data)render();
})();
