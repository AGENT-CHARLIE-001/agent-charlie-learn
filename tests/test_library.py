import json
import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path

from fastapi.testclient import TestClient
from app.main import create_app

FIXTURE = Path(__file__).parent / "fixtures/docker"
EXTENSION = "a" * 32
HEADERS = {"Origin": "chrome-extension://" + EXTENSION, "X-Charlie": "library-v1"}


def example():
    lesson = json.loads((FIXTURE / "lesson.json").read_text(encoding="utf8"))
    return {k: lesson[k] for k in ("course", "section", "lecture", "url")} | {
        "notes": [{"time": "01:08", "body": lesson["notes"][1]}],
        "files": [], "draft": "My Docker notes", "outdated": False, "step": 3,
    }


class Library(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name) / "test.sqlite"
        self.client = self.connect()

    def connect(self):
        return TestClient(create_app(self.path, EXTENSION), headers=HEADERS,
                          base_url="http://127.0.0.1:8765")

    def test_restart_retry_replace_and_delete(self):
        session = example()
        first = self.client.post("/save", json={"session": session})
        self.assertEqual(first.status_code, 200)
        record = first.json()
        self.client = self.connect()
        self.assertEqual(self.client.post("/save", json={"session": session}).json(), record)
        self.assertEqual(self.client.post("/list", json={}).json(), [record])
        self.assertEqual(self.client.post("/open", json={"id": record["id"]}).json(),
                         {"id": record["id"], "version": 1, "session": session})
        session["draft"] = "Edited"
        self.assertEqual(self.client.post("/save", json={"session": session}).status_code, 409)
        previous = {k: record[k] for k in ("id", "version")}
        changed = self.client.post("/save", json={"session": session, "replace": previous}).json()
        self.assertEqual(changed["version"], 2)
        self.assertEqual(self.client.post("/save", json={"session": session, "replace": previous}).json(), changed)
        self.assertEqual(self.client.post("/open", json={"id": record["id"]}).json(),
                         {"id": record["id"], "version": 2, "session": session})
        self.assertEqual(self.client.post("/delete", json=previous).status_code, 409)
        session["draft"] = "late edit"
        self.assertEqual(self.client.post("/save", json={"session": session, "replace": previous}).status_code, 409)
        current = dict(previous, version=2)
        self.assertEqual(self.client.post("/delete", json=current).status_code, 200)
        self.assertEqual(self.client.post("/save", json={"session": session, "replace": current}).status_code, 409)
        self.assertEqual(self.client.post("/list", json={}).json(), [])
        self.assertEqual(self.client.post("/open", json={"id": current["id"]}).status_code, 404)
        recreated = self.client.post("/save", json={"session": session}).json()
        self.assertNotEqual(current["id"], recreated["id"])
        self.assertEqual(self.client.post("/save", json={"session": session, "replace": current}).status_code, 409)
        self.assertEqual(self.client.post("/delete", json=current).status_code, 409)
        self.assertEqual(self.client.post("/list", json={}).json(), [recreated])

    def test_query_and_fragment_are_part_of_identity(self):
        url = example()["url"]
        variants = [url, url + "?t=68", url + "#part-1", url + "?t=68#part-1"]
        for variant in variants:
            session = example() | {"url": variant}
            created = self.client.post("/save", json={"session": session}).json()
            self.assertEqual(created["url"], variant)
            other = dict(session, url=url)
            if variant != url:
                replacement = {"id": created["id"], "version": created["version"]}
                response = self.client.post("/save", json={"session": other, "replace": replacement})
                self.assertEqual(response.status_code, 409)
        entries = self.client.post("/list", json={}).json()
        self.assertCountEqual([entry["url"] for entry in entries], variants)

    def test_new_timestamps_are_ascii(self):
        for index, time in enumerate(("", "01:02", "12:59:59", "60:00", "00:60", "01:60:00", "01:0२", "२:01:02")):
            with self.subTest(time=time):
                session = example()
                session["url"] += f"#{index}"
                session["notes"][0]["time"] = time
                response = self.client.post("/save", json={"session": session})
                self.assertEqual(response.status_code, 200 if index < 3 else 422)
                if index >= 3:
                    self.assertEqual(response.json(), {"error": 422, "field": "notes"})

    def test_legacy_timestamp_requires_explicit_correction(self):
        session = example()
        session["notes"][0]["time"] = "01:0२"
        payload = json.dumps(session)
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("INSERT INTO lectures(url, payload, version) VALUES(?, ?, 7)",
                       (session["url"], payload))
        opened = self.client.post("/open", json={"id": 1}).json()
        self.assertEqual(opened, {"id": 1, "version": 7, "session": session})
        command = {"session": opened["session"], "replace": {"id": 1, "version": 7}}
        self.assertEqual(self.client.post("/save", json=command).status_code, 422)
        with closing(sqlite3.connect(self.path)) as db:
            self.assertEqual(db.execute("SELECT version,payload FROM lectures").fetchone(), (7, payload))
        command["session"]["notes"][0]["time"] = "01:02"
        self.assertEqual(self.client.post("/save", json=command).json()["version"], 8)
        self.assertEqual(self.client.post("/open", json={"id": 1}).json(),
                         {"id": 1, "version": 8, "session": command["session"]})

    def test_session_limits(self):
        note = {"time": "01:08", "body": "N" * 20000}
        text = {"name": "T" * 255, "size": 64000, "text": "é" * 32000}
        pdf = {"name": "a.pdf", "size": 936000}
        url = example()["url"].ljust(2048, "u")
        limit = example() | {
            "lecture": "L" * 160, "url": url, "draft": "D" * 1500000,
            "notes": [note] + [{"time": "", "body": ""}] * 499,
            "files": [text, pdf] + [{"name": f"{n}.pdf", "size": 0} for n in range(4)],
        }
        self.assertEqual(self.client.post("/save", json={"session": limit}).status_code, 200)
        cases = [
            ("course", "C" * 161), ("section", "S" * 161), ("lecture", "L" * 161),
            ("url", url + "x"), ("draft", limit["draft"] + "x"),
            ("notes", limit["notes"] + [note]), ("notes", [dict(note, body=note["body"] + "x")]),
            ("files", limit["files"] + [pdf]), ("files", [text, dict(pdf, size=936001)]),
            ("files", [dict(text, name="T" * 256)]), ("files", [dict(text, text=text["text"] + "x")]),
        ]
        for field, value in cases:
            with self.subTest(field=field):
                response = self.client.post("/save", json={"session": example() | {field: value}})
                self.assertEqual(response.status_code, 422)
                self.assertEqual(response.json(), {"error": 422, "field": field})

    def test_request_size_in_utf8_bytes(self):
        payload = json.dumps({"session": example() | {"draft": "中" * 1_499_000}},
                             ensure_ascii=False).encode()
        headers = {"Content-Type": "application/json"}
        body = payload.ljust(4_500_000)
        self.assertEqual(self.client.post("/save", content=body, headers=headers).status_code, 200)
        self.assertEqual(self.client.post("/save", content=body + b" ", headers=headers).status_code, 413)

    def test_existing_snapshot_read_without_rewrite(self):
        session = example()
        session["files"] = [{"name": "notes.txt", "size": 64000, "text": "é" * 32001}]
        payload = json.dumps(session)
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("INSERT INTO lectures(url, payload, version) VALUES(?, ?, 9)",
                       (session["url"], payload))
        client = self.connect()
        self.assertEqual(client.post("/open", json={"id": 1}).json(),
                         {"id": 1, "version": 9, "session": session})
        self.assertEqual(client.post("/save", json={"session": session}).status_code, 422)
        with closing(sqlite3.connect(self.path)) as db:
            self.assertEqual(db.execute("SELECT version,payload FROM lectures").fetchone(),
                             (9, payload))

    def test_boundary_and_validation(self):
        for headers in [{"Origin": "https://example.invalid"}, {"X-Charlie": ""}, {"Host": "example.invalid"}]:
            self.assertEqual(self.client.post("/list", json={}, headers=headers).status_code, 403)
        session = example()
        for patch in ({"url": "file:///notes"}, {"draft": " "}, {"lecture": ""},
                      {"files": [{"name": "bad", "size": 5, "image": "https://example.invalid"}]}):
            response = self.client.post("/save", json={"session": session | patch})
            self.assertEqual(response.status_code, 422)
            self.assertNotIn(session["draft"], response.text)
        self.assertEqual(self.client.post("/save", json={"data": "x" * 5_000_000}).status_code, 413)
        self.assertEqual(self.client.post("/list", json={}).json(), [])

    def test_lecture_identity_and_invalid_inputs(self):
        first = example()
        second = first | {"url": "https://example.invalid/docker-lab/02/05"}
        for session in (first, second):
            self.assertEqual(self.client.post("/save", json={"session": session}).status_code, 200)
        self.assertEqual(len(self.client.post("/list", json={}).json()), 2)
        for patch in ({"outdated": True}, {"url": "https://user:pass@example.invalid/"},
                      {"notes": [{"time": "01:99", "body": "invalid time"}]}):
            self.assertEqual(self.client.post("/save", json={"session": first | patch}).status_code, 422)
        self.assertEqual(self.client.post("/list", content="{}").status_code, 415)


if __name__ == "__main__":
    unittest.main()
