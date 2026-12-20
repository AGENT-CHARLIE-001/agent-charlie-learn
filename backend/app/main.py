import argparse
import os
import re
import sqlite3
from pathlib import Path
from typing import Annotated, Literal

import uvicorn
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import (
    AnyHttpUrl, BaseModel, ConfigDict, Field, TypeAdapter,
    ValidationError, ValidationInfo, field_validator,
)

from .database.library import Conflict, Library
from .provider import Provider


class Model(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)


class Note(Model):
    time: str = Field(max_length=10, pattern=r"^((\d+:)?[0-5]?\d:[0-5]\d)?$")
    body: str = Field(max_length=20000)

    @field_validator("time")
    @classmethod
    def ascii_timestamp(cls, value, info: ValidationInfo):
        # The original pattern admitted Unicode decimal digits. Keep old rows readable.
        if not value.isascii() and not (info.context and info.context.get("stored")):
            raise ValueError("Use digits 0–9 in timestamps")
        return value


class Attachment(Model):
    name: str = Field(min_length=1, max_length=255)
    size: int = Field(ge=0, le=1000000)
    text: str | None = Field(default=None, max_length=64000)
    image: str | None = Field(default=None, max_length=1400000,
                              pattern=r"^data:image/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$")


Title = Annotated[str, Field(min_length=1, max_length=160, pattern=r"\S")]


class Session(Model):
    course: Title
    section: Title
    lecture: Title
    url: str = Field(max_length=2048)
    notes: list[Note] = Field(min_length=1, max_length=500)
    files: list[Attachment] = Field(max_length=6)
    step: Literal[3]
    draft: str = Field(max_length=1500000, pattern=r"\S")
    outdated: Literal[False]

    @field_validator("url")
    @classmethod
    def web_url(cls, value):
        parsed = TypeAdapter(AnyHttpUrl).validate_python(value)
        if parsed.username or parsed.password or not value.startswith(("http://", "https://")):
            raise ValueError("Use a web URL without credentials")
        return value

    @field_validator("files")
    @classmethod
    def file_limit(cls, files, info: ValidationInfo):
        if sum(f.size for f in files) > 1000000:
            raise ValueError("Attachment limit exceeded")
        # Older snapshots checked character count only. Keep those readable.
        if not (info.context and info.context.get("stored")):
            for file in files:
                if file.text is not None and len(file.text.encode()) > 64000:
                    raise ValueError("Text attachment exceeds 64000 UTF-8 bytes")
        return files


class Entry(Model):
    id: int = Field(gt=0, le=2**63 - 1)


class Revision(Entry):
    version: int = Field(gt=0, le=2**63 - 1)


class Save(Model):
    session: Session
    replace: Revision | None = None


def failure(status):
    return JSONResponse({"error": status}, status_code=status)


def create_app(path: Path, extension_id: str, *, provider: Provider | None = None):
    if not re.fullmatch("[a-p]{32}", extension_id):
        raise ValueError("Expected the 32-letter extension ID shown in Chrome")
    origin = "chrome-extension://" + extension_id
    library = Library(path)
    app = FastAPI(openapi_url=None)
    provider = provider or Provider()
    app.post("/generate")(provider.generate)
    app.post("/cancel")(provider.cancel)

    @app.middleware("http")
    async def local_only(request: Request, call_next):
        headers = request.headers
        if (headers.get("host") != "127.0.0.1:8765" or headers.get("origin") != origin
                or headers.get("x-charlie") != "library-v1" or request.method != "POST"):
            return failure(403)
        if headers.get("content-type") != "application/json":
            return failure(415)
        length = headers.get("content-length", "")
        limit = {"/generate": 9000, "/cancel": 128}.get(request.url.path, 4_500_000)
        if not re.fullmatch("[0-9]{1,7}", length) or int(length) > limit:
            return failure(413)
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
        return response

    @app.exception_handler(RequestValidationError)
    async def invalid(request, exc):
        # Never echo arbitrary property names, submitted values or parser diagnostics.
        location = exc.errors()[0]["loc"]
        field = next((key for key in location if key in Session.model_fields or key == "replace"),
                     "session")
        return JSONResponse({"error": 422, "field": field}, status_code=422)

    @app.exception_handler(Conflict)
    async def conflict(request, exc):
        return failure(409)

    @app.exception_handler(sqlite3.Error)
    async def unavailable(request, exc):
        return failure(503)

    @app.post("/list")
    def entries():
        return library.entries()

    @app.post("/open")
    def load(entry: Entry):
        data = library.read(entry.id)
        if data is None:
            raise HTTPException(404)
        try:
            session = Session.model_validate_json(data["payload"], context={"stored": True})
        except ValidationError:
            return failure(503)
        return {"id": data["id"], "version": data["version"],
                "session": session.model_dump(exclude_none=True)}

    @app.post("/save")
    def save(command: Save):
        session = command.session
        return library.save(session.url, session.model_dump_json(exclude_none=True), command.replace)

    @app.post("/delete")
    def delete(entry: Revision):
        library.delete(entry.id, entry.version)
        return {"deleted": True}

    return app


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--extension-id", required=True)
    args = parser.parse_args()
    default_path = Path(os.environ.get("LOCALAPPDATA", Path.home())) / "CharlieLearn" / "library.sqlite"
    db_path = Path(os.environ.get("CHARLIE_DB", default_path))
    uvicorn.run(create_app(db_path, args.extension_id), host="127.0.0.1", port=8765,
                access_log=False, proxy_headers=False)
