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
    req=Request(url,headers={"Accept":"application/json","User-Agent":"RaceIntelligence245/4.0"})
    with urlopen(req,timeout=12) as res:
        if not https_url(res.geturl()): raise ValueError("HTTPS redirect required")
        return res.read(1000001)
def refresh_live(old,calendar,url="",center="",fetcher=request_feed):
    previous=old.get("liveTiming") or {}
    result={"raceCenterUrl":race_center_url(center),"checkedAt":stamp(),"lastSuccess":previous.get("lastSuccess"),"stages":previous.get("stages",[])}
    if not url:
        # Removing the feed removes its public data from the new snapshot.
        return {**result,"state":"unconfigured","stages":[],"lastSuccess":None}
    try:
        if not https_url(url): raise ValueError("HTTPS required")
        raw=fetcher(url)
        if len(raw)>1000000:raise ValueError("feed exceeds size limit")
        fresh=parse_timing(raw,calendar)
        history={x["id"]:x for x in result["stages"]}
        for stage in fresh:
            prior=history.get(stage["id"])
            if prior is None or stage["observedAt"]>=prior["observedAt"]:history[stage["id"]]=stage
        return {**result,"stages":sorted(history.values(),key=lambda x:0 if x["id"]=="P" else int(x["id"])),"state":"ok","lastSuccess":stamp()}
    except Exception:
        # Never log exception bodies, URLs, credentials or provider data.
        return {**result,"state":"error"}
