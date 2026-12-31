"use strict";
(()=>{
 const OFFICIAL="https://www.dakar.live.worldrallyraidchampionship.com/en/";
 const select=$("timing-stage");
 const duration=n=>Number.isInteger(n)&&n>=0?[Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(x=>String(x).padStart(2,"0")).join(":"):"—";
 const gap=n=>Number.isInteger(n)&&n>=0?"+"+duration(n):"—";
 const label=s=>s.kind+" · "+fmtDate(s.date);
 function render(){
  if(!data)return;
  const stages=data.stages.filter(s=>!["T","R"].includes(s.id)),old=select.value||"auto";
  select.replaceChildren();let auto=elem("option","Automática · etapa do dia");auto.value="auto";select.append(auto);
  for(const s of stages){const option=elem("option",label(s)+" · "+s.route.replaceAll(" > "," → "));option.value=s.id;select.append(option)}
  select.value=[...select.options].some(o=>o.value===old)?old:"auto";
  const day=today(),s=select.value==="auto"?(stages.find(x=>x.date===day)||stages.find(x=>x.date>day)||stages.at(-1)):stages.find(x=>x.id===select.value);
  const timing=data.liveTiming||{},feed=timing.state||"unconfigured";
  $("timing-official").href=safeUrl(timing.raceCenterUrl,OFFICIAL);
  $("timing-stage-date").textContent=s?label(s):"Sem calendário";
  $("timing-route").textContent=s?s.route.replaceAll(" > "," → "):"Etapa indisponível";
  $("timing-distance").textContent=fmtKm(s?.specialKm);
  const record=timing.stages?.find(x=>x.id===s?.id);
  const active=record?.activeSpecial,dist=active?active.distanceKm:s?.specialKm;
  $("timing-distance-label").textContent=active?active.label+" · distância programada":"Especial programada";
  $("timing-distance").textContent=fmtKm(dist);
  if(active)$("timing-route").textContent+=" · "+active.label;
  const points=(record?.points||[]).filter(p=>p&&Number.isInteger(p.order)).sort((a,b)=>a.order-b.order);
  const last=points.at(-1);
  const stamp=record?.observedAt;
  const stale=!navigator.onLine||feed==="error"||!Number.isFinite(Date.parse(stamp))||Date.now()-Date.parse(stamp)>30*60000;
  const status=$("timing-status");status.className="live-status";
  if(!s||s.date>day)status.textContent="Por decorrer";
  else if(last){status.textContent=stale&&s.date>=day?"Dados desatualizados":s.date<day?"Histórico de passagens":"Dados recebidos";status.classList.add(stale&&s.date>=day?"stale":"current")}
  else if(feed==="error"){status.textContent="Falha na recolha";status.classList.add("stale")}
  else status.textContent=feed==="ok"?"A aguardar passagens":"Consulta oficial externa";
  $("timing-last").textContent=last?.label||"—";
  $("timing-rank").textContent=Number.isInteger(last?.rank)?last.rank+".º":"—";
  $("timing-rank").title=last?.scope||"";
  $("timing-elapsed").textContent=duration(last?.elapsedSeconds);
  $("timing-gap").textContent=gap(last?.gapSeconds);
  const hasKm=Number.isFinite(last?.km)&&Number.isFinite(dist)&&dist>0&&last.km<=dist;
  $("timing-track").hidden=!hasKm;
  $("timing-progress-fill").style.width=hasKm?(100*last.km/dist)+"%":"0%";
  $("timing-progress-label").textContent=hasKm?fmtKm(last.km)+" / "+fmtKm(dist):"—";
  const list=$("timing-points"),rows=$("timing-rows");list.replaceChildren();rows.replaceChildren();list.hidden=!points.length;
  for(const p of points){
   list.append(elem("span",p.label+(Number.isFinite(p.km)?" · "+fmtKm(p.km):""),"timing-point"));
   const tr=elem("tr");for(const v of [p.label,fmtKm(p.km),p.passedAt?fmtStamp(p.passedAt):"—",duration(p.elapsedSeconds),Number.isInteger(p.rank)?p.rank+".º":"—",gap(p.gapSeconds),p.scope||"—"])tr.append(elem("td",v));rows.append(tr);
  }
  $("timing-empty").hidden=!!points.length;$("timing-table-wrap").hidden=!points.length;
  $("timing-explain").textContent=s?.date>day?"A etapa ainda não chegou no calendário. Os pontos só serão apresentados quando recebidos de uma fonte autorizada.":feed==="error"?"A última tentativa de recolha falhou. Consulta diretamente a plataforma oficial.":feed==="ok"?"Ainda não foram recebidos registos para esta etapa. Consulta diretamente a plataforma oficial.":"Ainda não existe um feed autorizado de tempos intermédios ligado a este painel. O Race Center oficial permite acompanhar o dorsal 245 e os tempos nos pontos publicados.";
  const result=s&&resultFor(s.id,"stage"),out=$("timing-result");out.hidden=!result;out.replaceChildren();
  if(result){out.append(elem("strong","Resultado de etapa (não é um parcial) · "),document.createTextNode(rankText(result)+" · "+result.scope+(result.time?" · "+result.time:"")+(result.gap?" · "+result.gap:"")+" "),link("Fonte ↗",result.url,"textlink"))}
  $("timing-fresh").textContent=(feed==="unconfigured"?"Feed de passagens ainda não configurado.":feed==="error"?"Falha na última consulta; registos anteriores mantidos.": "Fonte: feed de tempos configurado pela equipa.")+(stamp?" · Último registo desta etapa: "+fmtStamp(stamp)+" (PT).":"")+(timing.checkedAt?" Consulta do serviço: "+fmtStamp(timing.checkedAt)+".":"")+(stale&&points.length?" A informação pode estar desatualizada.":"");
 }
 select.addEventListener("change",render);
 $("timing-refresh").addEventListener("click",()=>load());
 document.addEventListener("race:data",render);window.addEventListener("online",render);window.addEventListener("offline",render);
 if(data)render();
})();
