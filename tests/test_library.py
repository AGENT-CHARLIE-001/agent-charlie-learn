import json
import tempfile
import unittest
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
        self.assertEqual(self.client.post("/open", json={"id": record["id"]}).json(), session)
        session["draft"] = "Edited"
        self.assertEqual(self.client.post("/save", json={"session": session}).status_code, 409)
        previous = {k: record[k] for k in ("id", "version")}
        changed = self.client.post("/save", json={"session": session, "replace": previous}).json()
        self.assertEqual(changed["version"], 2)
        self.assertEqual(self.client.post("/delete", json=previous).status_code, 409)
        session["draft"] = "late edit"
        self.assertEqual(self.client.post("/save", json={"session": session, "replace": previous}).status_code, 409)
        current = dict(previous, version=2)
        self.assertEqual(self.client.post("/delete", json=current).status_code, 200)
        self.assertEqual(self.client.post("/save", json={"session": session, "replace": current}).status_code, 409)
        self.assertEqual(self.client.post("/list", json={}).json(), [])
        self.assertEqual(self.client.post("/open", json={"id": current["id"]}).status_code, 404)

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
