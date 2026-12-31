import json,unittest
from datetime import datetime,timezone
from unittest.mock import patch
from live_timing import parse_timing,refresh_live
CAL=[{"id":"1","date":"2027-01-10"}]
def sample():
    return {"schema":2,"event":"Dakar 2027","bib":245,"category":"Ultimate","stages":[{"id":"1","observedAt":"2027-01-10T12:05:00Z","specials":[{"id":"SS-A","order":1,"label":"SS A","distanceKm":110,"entrants":[{"bib":245,"name":"Equipa teste"},{"bib":901,"name":"Rival teste"},{"bib":902}],"points":[{"order":1,"label":"CP 1","km":10,"results":[{"bib":245,"elapsedSeconds":600,"rank":2},{"bib":901,"elapsedSeconds":580,"rank":1}]},{"order":2,"label":"CP 2","km":20,"results":[{"bib":245,"elapsedSeconds":1150,"rank":1},{"bib":901,"elapsedSeconds":1180,"rank":2}]}]}]}]}
class ComparisonTests(unittest.TestCase):
    def setUp(self):
        self.clock=patch("live_timing.datetime", wraps=datetime);self.mock=self.clock.start();self.mock.now.return_value=datetime(2027,1,10,13,tzinfo=timezone.utc)
    def tearDown(self):self.clock.stop()
    def parse(self,x):return parse_timing(json.dumps(x).encode(),CAL)
    def test_comparison(self):
        out=self.parse(sample())[0]
        self.assertEqual(len(out["specials"][0]["entrants"]),3)
        self.assertEqual(out["points"][1]["elapsedSeconds"],1150)
        self.assertEqual(out["activeSpecial"]["id"],"SS-A")
    def test_resets(self):
        x=sample();s=x["stages"][0]["specials"];s.append({"id":"SS-B","order":2,"label":"SS B","distanceKm":2,"entrants":s[0]["entrants"],"points":[{"order":1,"label":"ASS","km":2,"results":[{"bib":245,"elapsedSeconds":100}]}]})
        out=self.parse(x)[0]
        self.assertEqual(out["activeSpecial"]["id"],"SS-B");self.assertEqual(out["points"][0]["elapsedSeconds"],100);self.assertEqual(len(out["specials"]),2)
    def test_wrong_category(self):
        x=sample();x["category"]="Challenger"
        with self.assertRaises(ValueError):self.parse(x)
    def test_duplicate_bib(self):
        x=sample();r=x["stages"][0]["specials"][0]["points"][0]["results"];r.append(r[0])
        with self.assertRaises(ValueError):self.parse(x)
    def test_decreasing_time(self):
        x=sample();x["stages"][0]["specials"][0]["points"][1]["results"][0]["elapsedSeconds"]=100
        with self.assertRaises(ValueError):self.parse(x)
    def test_rank_not_inferred(self):
        x=sample();del x["stages"][0]["specials"][0]["points"][0]["results"][0]["rank"]
        self.assertIsNone(self.parse(x)[0]["points"][0]["rank"])
    def test_secret_does_not_leak(self):
        r=refresh_live({},CAL,"https://example.com/?token=private",fetcher=lambda _:json.dumps(sample()).encode())
        self.assertEqual(r["state"],"ok");self.assertNotIn("private",str(r))
    def test_feed_state(self):
        self.assertEqual(refresh_live({},CAL)["state"],"unconfigured")
if __name__=="__main__":unittest.main()
