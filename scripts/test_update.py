import unittest
from update import parse_rankings, parse_route, parse_news

class Tests(unittest.TestCase):
    def test_explicit_table(self):
        html=b"""<html><h2>Overall ranking - Ultimate</h2><table><thead><tr><th>Rank</th><th>Bib</th><th>Driver</th><th>Gap</th></tr></thead><tbody><tr><td>12</td><td>245</td><td>Pedro Goncalves</td><td>+00:05:00</td></tr><tr><td>13</td><td>246</td><td>Other</td><td>+00:06:00</td></tr></tbody></table></html>"""
        r=parse_rankings(html,"https://www.dakar.com/en/stage-1/car","1")
        self.assertEqual(len(r),1)
        self.assertEqual((r[0]["rank"],r[0]["scope"],r[0]["type"],r[0]["gap"]),(12,"Ultimate","overall","+00:05:00"))
    def test_wrong_crew(self):
        html=b"<h2>Stage classification</h2><table><tr><th>Rank</th><th>Bib</th><th>Driver</th></tr><tr><td>12</td><td>245</td><td>Other Driver</td></tr></table>"
        self.assertEqual(parse_rankings(html,"https://www.dakar.com","1"),[])
    def test_unknown_scope_not_ultimate(self):
        html=b"<h2>Stage classification</h2><table><tr><th>Rank</th><th>Bib</th></tr><tr><td>12</td><td>245</td></tr></table>"
        self.assertEqual(parse_rankings(html,"https://www.dakar.com","1")[0]["scope"],"Carros / âmbito não especificado")
    def test_no_classification(self):
        html=b"<h2>Ranking is coming</h2><p>No rankings yet.</p>"
        self.assertEqual(parse_rankings(html,"https://www.dakar.com","P"),[])
    def test_incomplete_route(self):
        with self.assertRaises(ValueError): parse_route(b"<html><table></table></html>")
    def test_empty_rss(self):
        self.assertEqual(parse_news(b"<rss><channel></channel></rss>"),[])
if __name__=="__main__": unittest.main()
