import json,unittest
from datetime import datetime,timezone
from unittest.mock import patch
from live_timing import refresh_live,parse_timing,race_center_url,OFFICIAL
CAL=[{"id":"P","date":"2027-01-09"},{"id":"1","date":"2027-01-10"}]
def sample():
    return {"schema":1,"event":"Dakar 2027","bib":245,"stages":[{"id":"P","observedAt":"2027-01-09T12:05:00Z","points":[{"order":1,"label":"CP 1","km":10,"passedAt":"2027-01-09T12:00:00Z","elapsedSeconds":600,"rank":12,"gapSeconds":50,"scope":"Ultimate"}]}]}
class TimingTests(unittest.TestCase):
    def setUp(self):
        self.clock=patch("live_timing.datetime", wraps=datetime); self.mock=self.clock.start()
        self.mock.now.return_value=datetime(2027,1,10,12,tzinfo=timezone.utc)
    def tearDown(self):self.clock.stop()
    def get(self,x): return json.dumps(x).encode()
    def test_parse(self):
        r=parse_timing(self.get(sample()),CAL)
        self.assertEqual(r[0]["points"][0]["rank"],12)
    def test_wrong_bib(self):
        x=sample();x["bib"]=244
        with self.assertRaises(ValueError):parse_timing(self.get(x),CAL)
    def test_wrong_year(self):
        x=sample();x["event"]="Dakar 2026"
        with self.assertRaises(ValueError):parse_timing(self.get(x),CAL)
    def test_no_scope(self):
        x=sample();del x["stages"][0]["points"][0]["scope"]
        with self.assertRaises(ValueError):parse_timing(self.get(x),CAL)
    def test_unconfigured(self):
        self.assertEqual(refresh_live({},CAL)["state"],"unconfigured")
    def test_retain_on_error(self):
        old=refresh_live({},CAL,"https://example.com/feed",fetcher=lambda _:self.get(sample()))
        self.assertEqual(old["state"],"ok")
        def bad(_):raise OSError("private token")
        r=refresh_live({"liveTiming":old},CAL,"https://example.com/feed",fetcher=bad)
        self.assertEqual(r["state"],"error")
        self.assertEqual(r["stages"],old["stages"])
        self.assertNotIn("private token",str(r))
    def test_retain_history(self):
        old=refresh_live({},CAL,"https://example.com/feed",fetcher=lambda _:self.get(sample()))
        x=sample();x["stages"]=[]
        r=refresh_live({"liveTiming":old},CAL,"https://example.com/feed",fetcher=lambda _:self.get(x))
        self.assertEqual(len(r["stages"]),1)
    def test_unsafe_url(self):
        self.assertEqual(race_center_url("https://dakar.com.evil.example/feed"),OFFICIAL)
        self.assertEqual(race_center_url("https://dakar.com/en/?token=secret"),OFFICIAL)
if __name__=="__main__":unittest.main()
