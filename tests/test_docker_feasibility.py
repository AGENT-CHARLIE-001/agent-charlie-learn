"""Offline, single-writer experiment. No external services or credentials."""
import json
import sqlite3
import unittest
from contextlib import closing
from http.client import HTTPConnection
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from xml.etree import ElementTree

from fixtures.docker.server import Greeting, HTTPServer

ROOT = Path(__file__).parent / "fixtures" / "docker"
LESSON = json.loads((ROOT / "lesson.json").read_text(encoding="utf-8"))
KEY = LESSON["key"]


def render():
    def read(name):
        return (ROOT / name).read_text(encoding="utf-8").strip()

    fields = dict(LESSON, notes="\n".join("- " + n for n in LESSON["notes"]))
    return read("draft.md.in").format(
        **fields, code=read("server.py"), dockerfile=read("Dockerfile")
    ) + "\n"


def publish(path, pages, failure=None):
    # Open a fresh connection on every attempt to model a process restart.
    with closing(sqlite3.connect(path)) as db:
        body, page_id = db.execute(
            "SELECT body, page_id FROM drafts WHERE lecture = ?", (KEY,)
        ).fetchone()
        if page_id:
            return page_id
        if failure == "before":
            raise TimeoutError
        matches = [p for p in pages if p["key"] == KEY]
        if len(matches) > 1 or (matches and matches[0]["body"] != body):
            raise ValueError("Review existing notes before replacing them")
        if matches:
            page_id = matches[0]["id"]
        else:
            page_id = f"fake-{len(pages) + 1}"
            pages.append(dict(key=KEY, id=page_id, body=body))
            if failure == "after":
                raise TimeoutError
        db.execute("UPDATE drafts SET page_id = ? WHERE lecture = ?", (page_id, KEY))
        db.commit()
        return page_id


class Feasibility(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / "drafts.sqlite"
        self.edited = render() + "\nMy answer: http://127.0.0.1:9090/\n"
        with closing(sqlite3.connect(self.path)) as db:
            db.execute("CREATE TABLE drafts(lecture TEXT PRIMARY KEY, body TEXT, page_id TEXT)")
            db.execute("INSERT INTO drafts VALUES (?, ?, NULL)", (KEY, self.edited))
            db.commit()

    def test_draft(self):
        self.assertEqual(render(), (ROOT / "draft.md").read_text(encoding="utf-8"))
        self.assertIn("8080", ElementTree.parse(ROOT / "ports.svg").getroot()[0].text)
        self.assertIn("](ports.svg)", render())
        self.assertEqual(render().count("https://docs.docker.com/"), 2)

    def retry(self, failure, count):
        pages = []
        with self.assertRaises(TimeoutError):
            publish(self.path, pages, failure)
        self.assertEqual(len(pages), count)
        with closing(sqlite3.connect(self.path)) as db:
            self.assertEqual(db.execute("SELECT * FROM drafts").fetchall(),
                             [(KEY, self.edited, None)])
        self.assertEqual(publish(self.path, pages), "fake-1")
        self.assertEqual(publish(self.path, pages), "fake-1")
        self.assertEqual(pages, [dict(key=KEY, body=self.edited, id="fake-1")])
        with closing(sqlite3.connect(self.path)) as db:
            self.assertEqual(db.execute("SELECT page_id FROM drafts").fetchone(), ("fake-1",))

    def test_failure_before_create(self):
        self.retry("before", 0)

    def test_lost_create_response(self):
        self.retry("after", 1)

    def test_conflicting_page(self):
        pages = [dict(key=KEY, id="existing", body="Keep my notes")]
        with self.assertRaises(ValueError):
            publish(self.path, pages)
        self.assertEqual(pages[0]["body"], "Keep my notes")
        self.assertEqual(len(pages), 1)

    def test_sample_on_loopback(self):
        with HTTPServer(("127.0.0.1", 0), Greeting) as server:
            server.timeout = 3
            thread = Thread(target=server.handle_request)
            thread.start()
            with closing(HTTPConnection(*server.server_address, timeout=3)) as conn:
                conn.request("GET", "/")
                response = conn.getresponse()
                self.assertEqual(response.status, 200)
                self.assertEqual(response.read(), b"Hello from Docker Lab!\n")
            thread.join()


if __name__ == "__main__":
    unittest.main()
