#!/usr/bin/env python3
"""Refresh the public data snapshot. No API keys, no private group contents."""
from __future__ import annotations
import json, os, re, sys, time, unicodedata, hashlib
from datetime import datetime, date, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlencode, urljoin, urlsplit
from xml.etree import ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from lxml import html
from live_timing import refresh_live

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "snapshot.json"
BASE = "https://www.dakar.com"
ROUTE = BASE + "/en/overall-route"
RANK = BASE + "/en/rankings"
OFFICIAL_NEWS = BASE + "/en/news"
PROFILE = BASE + "/en/competitor/245"
RACE = "https://www.dakar.live.worldrallyraidchampionship.com/en/"
NEWS = "https://news.google.com/rss/search?" + urlencode({"q": '"Pedro Gonçalves" Dakar after:2026-12-01', "hl": "pt-PT", "gl": "PT", "ceid": "PT:pt-150"})
BIB = 245
CREWS = {245:"goncalves", 232:"barreto", 240:"ferreira", 254:"gameiro"}
WEATHER_URL = "https://api.open-meteo.com/v1/forecast"
# Approximate city centres, never GPS coordinates of the crew or actual stage route.
CITIES = {"portimao":(37.14,-8.54,"Portimão"),"bouarfa":(32.53,-1.96,"Bouârfa"),
          "zagora":(30.33,-5.84,"Zagora"),"agadir":(30.43,-9.60,"Agadir"),
          "smara":(26.74,-11.67,"Smara"),"marrakech":(31.63,-8.00,"Marraquexe")}
def weather_query(stage):
    city=normalize(stage["route"].split(">")[-1])
    if city not in CITIES: return None
    lat,lon,name=CITIES[city]
    return WEATHER_URL+"?"+urlencode({"latitude":lat,"longitude":lon,
        "daily":"temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max",
        "timezone":"auto","forecast_days":16}),name

def parse_weather(raw,stage,city):
    obj=json.loads(raw); daily=obj["daily"]; idx=daily["time"].index(stage["date"])
    result={"stage":stage["id"],"date":stage["date"],"city":city,"observedAt":now()}
    for key,source in (("min","temperature_2m_min"),("max","temperature_2m_max"),
                        ("rain","precipitation_sum"),("wind","wind_speed_10m_max")):
        v=daily[source][idx]; result[key]=v if isinstance(v,(int,float)) else None
    return result

def now(): return datetime.now(timezone.utc).isoformat(timespec="seconds")
def normalize(s):
    return " ".join(unicodedata.normalize("NFKD", str(s)).encode("ascii","ignore").decode().lower().split())
def clean(s): return " ".join(str(s).split())
def fetch(url):
    for attempt in range(2):
        try:
            req = Request(url, headers={"User-Agent":"RaceIntelligence245/1.0 (public rally results reader)", "Accept":"text/html,application/xml,application/rss+xml,*/*"})
            with urlopen(req, timeout=16) as r:
                return r.read(8_000_000)
        except Exception:
            if attempt: raise
            time.sleep(2)

def parse_route(raw):
    doc = html.fromstring(raw)
    stages = []
    for tr in doc.xpath("//table//tr"):
        cells = [clean(c.text_content()) for c in tr.xpath("./td|./th")]
        if len(cells) < 4 or not re.fullmatch(r"P|T|R|[1-9]|1[0-2]", cells[0]): continue
        m = re.search(r"january\s+(\d+),?\s+2027", cells[1], re.I)
        if not m: continue
        km = [int(x.replace(" ","").replace(",","")) for x in re.findall(r"([\d, ]+)\s*km", cells[3], re.I)]
        stage = cells[0]
        stages.append({"id":stage,"date":f"2027-01-{int(m.group(1)):02d}","route":cells[2],
                       "kind":{"P":"Prólogo","T":"Transferência","R":"Descanso"}.get(stage,"Etapa "+stage),
                       "totalKm":km[0] if km else None,"specialKm":km[1] if len(km)>1 else None,
                       "url": f"{BASE}/en/stage-{0 if stage=='P' else stage}/car" if stage not in ("T","R") else ROUTE})
    if len(stages)!=15 or len({s['id'] for s in stages})!=15:
        raise ValueError(f"calendário incompleto: {len(stages)} linhas")
    return stages

def parse_news(raw):
    root = ET.fromstring(raw)
    if root.tag != 'rss' or root.find('channel') is None: raise ValueError("RSS inválido")
    items=[]; seen=set()
    for i in root.findall("./channel/item"):
        title=clean(i.findtext("title","")); source=clean(i.findtext("source","")); link=i.findtext("link","")
        if not (title and source and urlsplit(link).scheme=="https"): continue
        title=title.removesuffix(" - "+source)
        key=normalize(title)
        if key in seen: continue
        # The query is broad; avoid homonymous athletes and unrelated headlines.
        if any(s in key for s in ["wrestling","sporting","futebol","congresso","escritorio"]): continue
        if not any(s in key for s in ["pedro goncalves","nuno sousa","dakar"]): continue
        try: d=parsedate_to_datetime(i.findtext("pubDate","")).astimezone(timezone.utc).isoformat()
        except (ValueError,TypeError): continue
        if d[:10] < "2026-12-01": continue
        items.append({"title":title,"source":source,"url":link,"date":d})
        seen.add(key)
    return sorted(items,key=lambda i:i["date"],reverse=True)[:25]

def parse_official_news(raw):
    doc=html.fromstring(raw); items=[]
    for a in doc.xpath('//a[contains(@href,"/en/news/2027/")][@data-date]'):
        titles=a.xpath('.//h3')
        if not titles: continue
        try: d=datetime.fromtimestamp(int(a.get("data-date")),timezone.utc).isoformat()
        except (ValueError,TypeError,OverflowError): continue
        items.append({"title":clean(titles[0].text_content()),"source":"Dakar · oficial","date":d,"url":urljoin(BASE,a.get("href"))})
    if not items: raise ValueError("notícias oficiais não reconhecidas")
    return sorted(items,key=lambda i:i["date"],reverse=True)[:8]

def kind_of(s):
    s=normalize(s)
    if re.search(r"\b(overall|general|cumulative|scratch|cumulatif)\b",s): return "overall"
    if re.search(r"\b(stage|etape|special)\b",s): return "stage"
    return None

def rank_number(value):
    m=re.fullmatch(r"\s*(\d{1,3})(?:[.º°]|st|nd|rd|th)?\s*",value)
    return int(m.group(1)) if m else None

def parse_rankings(raw, url, stage_id, crews=None):
    """Conservative HTML adapter. Only explicitly labelled result tables; fail closed."""
    doc=html.fromstring(raw)
    results=[]
    crews = crews if crews is not None else {BIB:"goncalves"}
    for table in doc.xpath("//table"):
        caption=" ".join(table.xpath("./caption//text()"))
        heading=table.xpath("preceding::*[self::h2 or self::h3 or self::h4][1]")
        heading=clean(heading[0].text_content()) if heading else ""
        label=clean(" ".join([caption,table.get("aria-label",""),heading]))
        kind=kind_of(label)
        if not kind: continue
        ths=table.xpath(".//thead//tr[last()]/th|.//thead//tr[last()]/td")
        if not ths: ths=table.xpath(".//tr[1]/th")
        headers=[normalize(c.text_content()) for c in ths]
        def col(*patterns):
            return next((i for i,h in enumerate(headers) if any(re.search(p,h) for p in patterns)),None)
        bib_col=col(r"^(n[°o.]?|#|bib|number|numero|car no\.?|no\.?|n° de course)$",r"^bib ")
        rank_col=col(r"^(rank|ranking|pos\.?|position|place|rang|classement|class\.)$")
        driver_col=col(r"driver|pilote|competitor|concurrent|crew")
        group_col=col(r"category|group|groupe|classe|class$")
        time_col=col(r"^time$",r"^temps$",r"^total time$",r"^elapsed")
        gap_col=col(r"^gap",r"^diff",r"^ecart")
        if bib_col is None or rank_col is None: continue
        for tr in table.xpath(".//tr[td]"):
            values=[clean(c.text_content()) for c in tr.xpath("./td")]
            if len(values)<=max(bib_col,rank_col): continue
            bib=rank_number(values[bib_col])
            if bib not in crews: continue
            if driver_col is not None and (len(values)<=driver_col or crews[bib] not in normalize(values[driver_col])): continue
            pos=rank_number(values[rank_col])
            if not pos: continue
            def get(c): return values[c] if c is not None and c<len(values) else None
            # Explicit category only. A generic Car ranking is not assumed to be Ultimate.
            scope="Ultimate" if "ultimate" in normalize(label) else "Carros / âmbito não especificado"
            results.append({"bib":bib,"stage":stage_id,"type":kind,"rank":pos,"scope":scope,
                            "group":get(group_col),"time":get(time_col),"gap":get(gap_col),
                            "url":url,"label":label,"observedAt":now()})
    return results

def read_old():
    try: return json.loads(OUT.read_text())
    except (OSError,ValueError): return {}

def refresh_forecasts(stages, old, day, fetcher=fetch):
    """Fetch once per city; retain timestamped previous results on failure."""
    eligible=[s for s in stages if s["date"]>=day and s["id"] not in ("T","R")][:5]
    previous={str(w["stage"]):w for w in old if isinstance(w,dict) and "stage" in w}
    forecasts=[]; errors=[]; responses={}
    for s in eligible:
        query=weather_query(s)
        if not query: continue
        url,city=query
        prior=previous.get(s["id"])
        if prior and prior.get("date")!=s["date"]: prior=None
        if prior:
            try:
                if (datetime.now(timezone.utc)-datetime.fromisoformat(prior["observedAt"])).total_seconds()<3600:
                    forecasts.append(prior);continue
            except (ValueError,TypeError,KeyError): pass
        try:
            if url not in responses:
                try: responses[url]=fetcher(url)
                except Exception as e: responses[url]=e
            raw=responses[url]
            if isinstance(raw,Exception): raise raw
            forecasts.append(parse_weather(raw,s,city))
        except Exception as e:
            errors.append(f"{s['id']}: {e}")
            if prior: forecasts.append(prior)
    return forecasts,errors

def ai_facts(data):
    rows=[r for r in data.get("results",[]) if r.get("bib",245)==245]
    if not rows:return None,[]
    order=lambda r:0 if r["stage"]=="P" else int(r["stage"])
    latest=max(rows,key=lambda r:(order(r),r["scope"]=="Ultimate"))
    stage=latest["stage"];scope=latest["scope"]
    same=[r for r in rows if r["stage"]==stage and r["scope"]==scope]
    label="Prólogo" if stage=="P" else "Etapa "+stage
    stage_r=next((r for r in same if r["type"]=="stage"),None)
    overall=next((r for r in same if r["type"]=="overall"),None)
    facts=[]
    if stage_r:facts.append(f"{label}: {stage_r['rank']}.º lugar na etapa ({scope}).")
    if overall:
        facts.append(f"{label}: {overall['rank']}.º lugar na geral ({scope}).")
        prev=[r for r in rows if r["type"]=="overall" and r["scope"]==scope and order(r)<order(overall)]
        if prev:
            previous=max(prev,key=order);delta=previous["rank"]-overall["rank"]
            facts.append(f"Variação da geral face ao último resultado comparável: {delta:+d} posições.")
    if overall and re.fullmatch(r"\+?\d{1,3}:[0-5]\d:[0-5]\d",overall.get("gap") or ""):
        facts.append("Diferença para o líder: "+overall["gap"]+".")
    return stage,facts

def ai_digest(data,old,enabled,key,model,requester=None):
    """Optional model selects fact IDs; public text can only come from verified facts."""
    if not enabled or not key:return None
    stage,facts=ai_facts(data)
    if not facts:return None
    signature=hashlib.sha256(json.dumps(facts,ensure_ascii=False).encode()).hexdigest()
    prior=old.get("dailyAI") or {}
    if prior.get("signature")==signature:return prior
    # At most one attempted generation per UTC date, including errors.
    day=datetime.now(timezone.utc).date().isoformat()
    if old.get("aiAttemptDate")==day:
        data["aiAttemptDate"]=day
        return None
    data["aiAttemptDate"]=day
    try:
        payload={"model":model,"store":False,"max_output_tokens":80,
          "instructions":"Escolhe até três frases factuais que melhor resumem a prestação de um concorrente Dakar. Devolve APENAS um array JSON de índices inteiros, sem texto extra, pela ordem editorial. Não escrevas novas frases, interpretações ou factos.",
          "input":json.dumps(dict(enumerate(facts)),ensure_ascii=False)}
        if requester: response=requester(payload)
        else:
            req=Request("https://api.openai.com/v1/responses",data=json.dumps(payload).encode(),
                        headers={"Authorization":"Bearer "+key,"Content-Type":"application/json"},method="POST")
            with urlopen(req,timeout=25) as conn:response=json.load(conn)
        output="".join(c.get("text","") for item in response.get("output",[]) for c in item.get("content",[]) if c.get("type")=="output_text")
        ids=json.loads(output)
        if not isinstance(ids,list) or not 1<=len(ids)<=3 or any(type(i) is not int or not 0<=i<len(facts) for i in ids) or len(set(ids))!=len(ids):return None
        return {"stage":stage,"signature":signature,"generatedAt":now(),"model":model,"lines":[facts[i] for i in ids]}
    except Exception: return None # never print API keys or provider responses

def update():
    old=read_old(); data={**old,"schema":1,"updatedAt":now()}
    previous=old.get("sources",{}); sources={}
    def success(name,url,detail):
        sources[name]={"state":"ok","url":url,"checkedAt":now(),"lastSuccess":now(),"detail":detail}
    def failed(name,url,error):
        sources[name]={"state":"error","url":url,"checkedAt":now(),"lastSuccess":previous.get(name,{}).get("lastSuccess"),"detail":str(error)[:160]}
    try:
        data["stages"]=parse_route(fetch(ROUTE)); success("route",ROUTE,"Calendário oficial")
    except Exception as e: failed("route",ROUTE,e); data.setdefault("stages",[])
    try:
        data["news"]=parse_news(fetch(NEWS)); success("news",NEWS,f"{len(data['news'])} títulos indexados")
    except Exception as e: failed("news",NEWS,e); data.setdefault("news",[])
    try:
        data["officialNews"]=parse_official_news(fetch(OFFICIAL_NEWS)); success("officialNews",OFFICIAL_NEWS,f"{len(data['officialNews'])} notícias oficiais")
    except Exception as e: failed("officialNews",OFFICIAL_NEWS,e); data.setdefault("officialNews",[])
    # Query only eligible stages; re-check the last two to capture penalties/corrections.
    today=datetime.now(timezone.utc).date().isoformat()
    eligible=[s for s in data["stages"] if s["date"]<=today and s["id"] not in ("T","R")]
    if today > "2027-02-01": eligible=[]
    history={(r.get("bib",245),r["stage"],r["type"],r["scope"]):r for r in old.get("results",[])}
    try:
        public=fetch(RANK); found=[]
        def one(s): return parse_rankings(fetch(s["url"]),s["url"],s["id"],CREWS)
        pending=[s for s in eligible if not any(r["stage"]==s["id"] for r in history.values()) or s in eligible[-2:]]
        # Limit to 4 requests per run, prioritising current results and then oldest missing.
        selected=list({s["id"]:s for s in pending[-2:]+pending[:2]}.values())
        errors=[]
        if selected:
            with ThreadPoolExecutor(max_workers=2) as pool:
                tasks=[(s,pool.submit(one,s)) for s in selected]
                for s,t in tasks:
                    try: found.extend(t.result())
                    except Exception as e: errors.append(f"{s['id']}: {e}")
        for r in found: history[(r.get("bib",245),r["stage"],r["type"],r["scope"])]=r
        if errors: failed("rankings",RANK,"; ".join(errors))
        elif today < "2027-01-09": success("rankings",RANK,"Antes do prólogo; classificações ainda não publicadas")
        elif today > "2027-02-01": success("rankings",RANK,"Janela de recolha encerrada")
        else: success("rankings",RANK,"Tabelas oficiais verificadas; sem leitura estruturada nesta consulta" if not found else f"{len(found)} registos reconhecidos")
        data["rankingsState"]="available" if history else ("pending" if today<"2027-01-09" else "unavailable")
    except Exception as e:
        failed("rankings",RANK,e); data["rankingsState"]="available" if history else "unavailable"
    data["results"]=sorted(history.values(),key=lambda r:(0 if r["stage"]=="P" else int(r["stage"]),r["scope"],r["type"]))
    next_stage=next((s for s in data["stages"] if s["date"]>=today),None)
    try:
        query=weather_query(next_stage) if next_stage else None
        if query:
            url,city=query
            old_weather=old.get("weather") or {}
            # Cache forecasts for one hour.
            old_stamp=old_weather.get("observedAt")
            recent=old_stamp and (datetime.now(timezone.utc)-datetime.fromisoformat(old_stamp)).total_seconds()<3600
            if recent and old_weather.get("stage")==next_stage["id"] and old_weather.get("date")==next_stage["date"]:
                data["weather"]=old_weather
                sources["weather"]=previous.get("weather",{"state":"ok","url":WEATHER_URL,"detail":"Previsão em cache","lastSuccess":old_stamp,"checkedAt":now()})
            else:
                data["weather"]=parse_weather(fetch(url),next_stage,city)
                success("weather",WEATHER_URL,"Previsão para a cidade de chegada, não para a especial")
        else:
            data["weather"]=None
            success("weather",WEATHER_URL,"Sem previsão aplicável à próxima etapa")
    except Exception as e:
        failed("weather",WEATHER_URL,e)
        if (old.get("weather") or {}).get("stage")!= (next_stage or {}).get("id"): data["weather"]=None
    try:
        # Seed from the current single-city forecast to avoid duplicate requests.
        seed=list(old.get("forecasts") or [])
        if data.get("weather"): seed=[w for w in seed if w.get("stage")!=data["weather"]["stage"]]+[data["weather"]]
        data["forecasts"], forecast_errors=refresh_forecasts(data["stages"],seed,today)
        if forecast_errors: failed("forecast",WEATHER_URL,"; ".join(forecast_errors))
        else: success("forecast",WEATHER_URL,f"{len(data['forecasts'])} previsões para as próximas etapas")
    except Exception as e: failed("forecast",WEATHER_URL,e); data.setdefault("forecasts",[])
    data["liveTiming"]=refresh_live(old,data["stages"],os.environ.get("RI_LIVE_FEED_URL",""),os.environ.get("RI_RACE_CENTER_URL",""))
    data["dailyAI"]=ai_digest(data,old,os.environ.get("RI_AI_ENABLED","").lower()=="true",
                               os.environ.get("OPENAI_API_KEY",""),os.environ.get("RI_AI_MODEL") or "gpt-4.1-mini")
    data["sources"]=sources
    OUT.parent.mkdir(exist_ok=True)
    tmp=OUT.with_suffix(".tmp"); tmp.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n",encoding="utf-8"); os.replace(tmp,OUT)
    print(json.dumps({k:v["detail"] for k,v in sources.items()},ensure_ascii=False))
    return data

if __name__=="__main__": update()
