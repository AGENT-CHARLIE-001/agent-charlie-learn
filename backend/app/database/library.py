import sqlite3
from contextlib import closing
from pathlib import Path


class Conflict(Exception):
    pass


class Library:
    def __init__(self, path: Path):
        self.path = path
        path.parent.mkdir(parents=True, exist_ok=True)
        with closing(self.connect()) as db, db:
            version = db.execute("PRAGMA user_version").fetchone()[0]
            if version == 0:
                db.execute("BEGIN IMMEDIATE")
                db.execute("""CREATE TABLE lectures (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    url TEXT UNIQUE NOT NULL,
                    payload TEXT NOT NULL,
                    version INTEGER NOT NULL DEFAULT 1,
                    updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                )""")
                db.execute("PRAGMA user_version = 1")
            elif version != 1:
                raise RuntimeError("Unsupported library version")

    def connect(self):
        db = sqlite3.connect(self.path, timeout=2)
        db.row_factory = sqlite3.Row
        return db

    summary = """SELECT id, url, version, updated,
        json_extract(payload, '$.lecture') AS lecture,
        json_extract(payload, '$.course') AS course,
        json_extract(payload, '$.section') AS section FROM lectures"""

    def entries(self):
        with closing(self.connect()) as db:
            return [dict(r) for r in db.execute(self.summary + " ORDER BY updated DESC, id DESC")]

    def read(self, entry_id):
        with closing(self.connect()) as db:
            return db.execute("SELECT id, version, payload FROM lectures WHERE id=?",
                              (entry_id,)).fetchone()

    def save(self, url, payload, replace):
        with closing(self.connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            row = db.execute("SELECT * FROM lectures WHERE url=?", (url,)).fetchone()
            if row is None:
                if replace:
                    raise Conflict
                db.execute("INSERT INTO lectures(url,payload) VALUES (?,?)", (url, payload))
            elif replace and replace.id != row["id"]:
                raise Conflict
            elif row["payload"] == payload:
                # An unchanged save or the immediate retry of a committed replacement.
                if replace and row["version"] not in (replace.version, replace.version + 1):
                    raise Conflict
            else:
                if not replace or row["version"] != replace.version:
                    raise Conflict
                db.execute("""UPDATE lectures SET payload=?, version=version+1,
                              updated=CURRENT_TIMESTAMP WHERE id=?""", (payload, row["id"]))
            return dict(db.execute(self.summary + " WHERE url=?", (url,)).fetchone())

    def delete(self, entry_id, version):
        with closing(self.connect()) as db, db:
            if not db.execute("DELETE FROM lectures WHERE id=? AND version=?", (entry_id, version)).rowcount:
                raise Conflict
