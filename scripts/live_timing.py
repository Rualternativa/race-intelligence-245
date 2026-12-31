"""Adapter for a team-authorized, publicly redistributable checkpoint feed.
No undocumented provider endpoints, no private tracking or secret values in output.
The feed must use the documented RI schema, or be translated upstream.
"""
import json
from datetime import datetime, timezone
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

OFFICIAL = "https://www.dakar.live.worldrallyraidchampionship.com/en/"
IDS = {"P", *(str(i) for i in range(1,13))}
def stamp():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")
def timestamp(value):
    if not isinstance(value,str): raise ValueError("invalid timestamp")
    parsed=datetime.fromisoformat(value.replace("Z","+00:00"))
    if parsed.tzinfo is None: raise ValueError("timestamp needs timezone")
    if not 2027 <= parsed.year <= 2028: raise ValueError("timestamp outside event year")
    return parsed.astimezone(timezone.utc).isoformat(timespec="seconds")
def number(value,maximum,integer=False):
    if value is None: return None
    if isinstance(value,bool) or not isinstance(value,(int,float)) or not 0<=value<=maximum or (integer and not isinstance(value,int)):
        raise ValueError("invalid numeric field")
    return value
def short(value):
    if not isinstance(value,str) or not 1<=len(value.strip())<=60: raise ValueError("invalid text field")
    return value.strip()
def parse_timing(raw,calendar):
    obj=json.loads(raw)
    if isinstance(obj,dict) and obj.get("schema")==2:
        return parse_comparison(obj,calendar)
    if not isinstance(obj,dict) or obj.get("schema")!=1 or obj.get("event")!="Dakar 2027" or obj.get("bib")!=245:
        raise ValueError("wrong feed identity")
    stages=obj.get("stages")
    if not isinstance(stages,list) or len(stages)>13: raise ValueError("invalid stages")
    allowed={s["id"]:s for s in calendar if s["id"] in IDS}
    result=[]; seen=set()
    for stage in stages:
        sid=stage["id"]
        if sid not in allowed or sid in seen: raise ValueError("invalid stage")
        seen.add(sid)
        observed=timestamp(stage["observedAt"])
        if observed[:10]<allowed[sid]["date"] or datetime.fromisoformat(observed)>datetime.now(timezone.utc).replace(microsecond=0):
            raise ValueError("timestamp before stage or in future")
        points=stage["points"]
        if not isinstance(points,list) or len(points)>150: raise ValueError("invalid points")
        orders=set(); parsed=[]
        for p in points:
            order=number(p["order"],150,True)
            if order is None or order in orders: raise ValueError("invalid point order")
            orders.add(order)
            rank=number(p.get("rank"),10000,True)
            if rank==0: raise ValueError("invalid rank")
            # Scope is explicit: a missing scope must not be presented as Ultimate.
            scope=short(p["scope"]) if p.get("scope") else None
            if (rank is not None or p.get("gapSeconds") is not None) and not scope: raise ValueError("rank/gap need scope")
            passed=timestamp(p["passedAt"]) if p.get("passedAt") else None
            if passed and (passed>observed or passed[:10]<allowed[sid]["date"]): raise ValueError("invalid passage time")
            km=number(p.get("km"),2000)
            elapsed=number(p.get("elapsedSeconds"),259200,True)
            if elapsed is None and passed is None and rank is None and p.get("gapSeconds") is None:
                raise ValueError("no actual timing values")
            parsed.append({"order":order,"label":short(p["label"]),"km":km,"passedAt":passed,"elapsedSeconds":elapsed,"rank":rank,"gapSeconds":number(p.get("gapSeconds"),259200,True),"scope":scope})
        result.append({"id":sid,"observedAt":observed,"points":sorted(parsed,key=lambda x:x["order"])})
    return result
def parse_comparison(obj,calendar):
    """Version 2: one field of Ultimate entrants; independent timing per special."""
    if obj.get("event")!="Dakar 2027" or obj.get("bib")!=245 or obj.get("category")!="Ultimate":
        raise ValueError("wrong comparison feed identity")
    stages=obj.get("stages")
    if not isinstance(stages,list) or len(stages)>13:raise ValueError("invalid stages")
    allowed={s["id"]:s for s in calendar if s["id"] in IDS}
    result=[]; seen=set()
    for stage in stages:
        sid=stage["id"]
        if sid not in allowed or sid in seen:raise ValueError("invalid stage")
        seen.add(sid)
        observed=timestamp(stage["observedAt"])
        if observed[:10]<allowed[sid]["date"] or datetime.fromisoformat(observed)>datetime.now(timezone.utc).replace(microsecond=0):
            raise ValueError("invalid stage timestamp")
        specials=stage["specials"]
        if not isinstance(specials,list) or len(specials)>8:raise ValueError("invalid specials")
        special_ids=set(); special_orders=set(); parsed_specials=[]
        for special in specials:
            key=short(special["id"]); order=number(special["order"],100,True)
            if key in special_ids or order is None or order in special_orders:raise ValueError("duplicate special")
            special_ids.add(key);special_orders.add(order)
            distance=number(special.get("distanceKm"),2000)
            entrants=special["entrants"]
            if not isinstance(entrants,list) or len(entrants)>200:raise ValueError("invalid entrants")
            people={}
            for e in entrants:
                bib=number(e["bib"],9999,True)
                if not bib or bib in people:raise ValueError("invalid entrant")
                people[bib]={"bib":bib,"name":short(e["name"]) if e.get("name") else None}
            if 245 not in people:raise ValueError("245 absent from entrants")
            pts=special["points"]
            if not isinstance(pts,list) or len(pts)>150:raise ValueError("invalid points")
            points=[]; orders=set()
            for p in pts:
                idx=number(p["order"],150,True)
                if idx is None or idx in orders:raise ValueError("duplicate point")
                orders.add(idx)
                km=number(p.get("km"),2000)
                if km is not None and distance is not None and km>distance:raise ValueError("point outside special")
                entries=p["results"]
                if not isinstance(entries,list) or len(entries)>len(people):raise ValueError("invalid results")
                bibs=set(); times=[]
                for e in entries:
                    bib=e["bib"]
                    if type(bib) is not int or bib not in people or bib in bibs:raise ValueError("unknown or duplicate bib")
                    bibs.add(bib)
                    elapsed=number(e.get("elapsedSeconds"),259200,True)
                    rank=number(e.get("rank"),10000,True)
                    if rank==0:raise ValueError("invalid rank")
                    passed=timestamp(e["passedAt"]) if e.get("passedAt") else None
                    if passed and (passed>observed or passed[:10]<allowed[sid]["date"]):raise ValueError("invalid passage time")
                    if elapsed is None and rank is None and passed is None:raise ValueError("no actual timing values")
                    times.append({"bib":bib,"elapsedSeconds":elapsed,"rank":rank,"passedAt":passed,"gapSeconds":number(e.get("gapSeconds"),259200,True)})
                points.append({"order":idx,"label":short(p["label"]),"km":km,"results":times})
            points.sort(key=lambda x:x["order"])
            last_times={};last_km=None
            for point in points:
                if point["km"] is not None:
                    if last_km is not None and point["km"]<last_km:raise ValueError("decreasing distance")
                    last_km=point["km"]
                for e in point["results"]:
                    elapsed=e["elapsedSeconds"]
                    if elapsed is not None:
                        if elapsed<last_times.get(e["bib"],0):raise ValueError("decreasing cumulative time")
                        last_times[e["bib"]]=elapsed
            parsed_specials.append({"id":key,"order":order,"label":short(special.get("label") or key),"distanceKm":distance,"entrants":list(people.values()),"points":points})
        parsed_specials.sort(key=lambda x:x["order"])
        # Legacy V4 panel projects one special only; never sum across reset clocks.
        active=next((x for x in reversed(parsed_specials) if any(any(e["bib"]==245 for e in p["results"]) for p in x["points"])),None)
        own=[]
        if active:
            for p in active["points"]:
                e=next((e for e in p["results"] if e["bib"]==245),None)
                if e:own.append({"order":p["order"],"label":p["label"],"km":p["km"],"scope":"Ultimate",**{k:e[k] for k in ("elapsedSeconds","rank","gapSeconds","passedAt")}})
        result.append({"id":sid,"observedAt":observed,"points":own,"specials":parsed_specials,"activeSpecial":({"id":active["id"],"label":active["label"],"distanceKm":active["distanceKm"]} if active else None)})
    return result
def https_url(value):
    u=urlsplit(value or "")
    return u.scheme=="https" and bool(u.hostname) and not u.username and not u.password
def race_center_url(value):
    # Only public ASO/W2RC hosts. No userinfo or token-bearing query string.
    if not https_url(value): return OFFICIAL
    u=urlsplit(value)
    if u.query or u.fragment or not any(u.hostname==d or u.hostname.endswith("."+d) for d in ("dakar.com","worldrallyraidchampionship.com")):return OFFICIAL
    return value
def request_feed(url):
    if not https_url(url): raise ValueError("HTTPS required")
    req=Request(url,headers={"Accept":"application/json","User-Agent":"RaceIntelligence245/5.0"})
    with urlopen(req,timeout=12) as res:
        if not https_url(res.geturl()): raise ValueError("HTTPS redirect required")
        return res.read(5000001)
def refresh_live(old,calendar,url="",center="",fetcher=request_feed):
    previous=old.get("liveTiming") or {}
    result={"raceCenterUrl":race_center_url(center),"checkedAt":stamp(),"lastSuccess":previous.get("lastSuccess"),"stages":previous.get("stages",[])}
    if not url:
        # Removing the feed removes its public data from the new snapshot.
        return {**result,"state":"unconfigured","stages":[],"lastSuccess":None}
    try:
        if not https_url(url): raise ValueError("HTTPS required")
        raw=fetcher(url)
        if len(raw)>5000000:raise ValueError("feed exceeds size limit")
        fresh=parse_timing(raw,calendar)
        history={x["id"]:x for x in result["stages"]}
        for stage in fresh:
            prior=history.get(stage["id"])
            if prior is None or stage["observedAt"]>=prior["observedAt"]:history[stage["id"]]=stage
        return {**result,"stages":sorted(history.values(),key=lambda x:0 if x["id"]=="P" else int(x["id"])),"state":"ok","lastSuccess":stamp()}
    except Exception:
        # Never log exception bodies, URLs, credentials or provider data.
        return {**result,"state":"error"}
