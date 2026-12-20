"""Synthetic loopback server for test-library.mjs. No provider network client."""
import asyncio
import json
import os
import sys
from pathlib import Path

import httpx
import uvicorn

from backend.app.main import create_app
from backend.app.provider import MODEL, Provider

EXPECTED = [{"kind": "note", "text": "Explain tokenization 🚀"}]
outcomes = iter(["quota", "failure", "invalid", "slow", "ok", "ok"])


async def respond(request):
    data = json.loads(request.content)
    assert json.loads(data["messages"][1]["content"]) == EXPECTED
    outcome = next(outcomes)
    if outcome == "quota":
        return httpx.Response(429, headers={"retry-after": "3"})
    if outcome == "failure":
        return httpx.Response(500, text="synthetic-canary")
    if outcome == "slow":
        await asyncio.sleep(5)
    result = {"summary": "Tokens 🚀", "explanation": "Text becomes smaller units.",
              "practice": "Split a short sentence."}
    if outcome == "invalid":
        del result["summary"]
    return httpx.Response(200, json={"model": MODEL, "choices": [{
        "finish_reason": "stop", "message": {"content": json.dumps(result)}}]})


if __name__ == "__main__":
    provider = Provider(enabled=True, transport=httpx.MockTransport(respond),
                        authorize=lambda cmd: [item.model_dump() for item in cmd.inputs] == EXPECTED)
    uvicorn.run(create_app(Path(os.environ["CHARLIE_DB"]), sys.argv[1], provider=provider),
                host="127.0.0.1", port=8765, access_log=False, proxy_headers=False)
