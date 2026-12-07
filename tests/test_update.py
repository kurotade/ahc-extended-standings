import unittest
from unittest.mock import Mock

from update import extract_rows, select_contests, Fetcher


class TestStandings(unittest.TestCase):
	def test_select(self):
		catalog = [
			{"id": "ahc001", "start_epoch_second": 10, "duration_second": 20},
			{"id": "ahc002", "start_epoch_second": 60, "duration_second": 30},
			{"id": "abc001", "start_epoch_second": 0, "duration_second": 10},
		]
		self.assertEqual([c["id"] for c in select_contests(catalog, 80)], ["ahc001"])

	def test_rows(self):
		def entry(rank, user, score, elapsed):
			return {"Rank": rank, "UserScreenName": user,
			        "TotalResult": {"Score": score, "Elapsed": elapsed}}
		payload = {"StandingsData": [
			entry(3, "a", 900, 10),
			entry(1, "a", 1000, 1_000_000_000),
			entry(2, "b", 950, -1),
			entry(4, "c", 800, 5),
		]}
		rows = extract_rows(payload, 0, 2)
		self.assertEqual([r["user"] for r in rows], ["a", "b"])
		self.assertEqual(rows[0]["score100"], "1000")
		self.assertEqual(rows[0]["estimated_at"], "1970-01-01T09:00:01+09:00")
		self.assertIsNone(rows[1]["estimated_at"])

	def test_bad_schema(self):
		with self.assertRaises(ValueError):
			extract_rows({}, 0, 100)

	def test_fallback(self):
		fetcher = Fetcher("dummy")
		missing = Mock(status_code=404)
		ok = Mock(status_code=200)
		ok.json.return_value = {"StandingsData": []}
		fetcher.get = Mock(side_effect=[missing, ok])
		self.assertEqual(fetcher.standings("ahc001")[0], "official")
		self.assertEqual(fetcher.get.call_count, 2)

	def test_auth_failure(self):
		fetcher = Fetcher("dummy")
		fetcher.get = Mock(return_value=Mock(status_code=403))
		with self.assertRaises(RuntimeError):
			fetcher.standings("ahc001")
		self.assertEqual(fetcher.get.call_count, 1)


if __name__ == "__main__":
	unittest.main()
