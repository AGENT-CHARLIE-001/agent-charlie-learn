import asyncio
import json
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import Event
from uuid import uuid4

import httpx
from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.main import create_app
from app.provider import Command, Provider, MODEL

RESULT = {"summary": "Docker 🚀", "explanation": "Tokenization हिन्दी", "practice": "Try it"}
INPUT = {"kind": "note", "text": "Explain tokenization 🚀"}


def answer(result=RESULT):
    return httpx.Response(200, json={"model": MODEL, "choices": [
        {"finish_reason": "stop", "message": {"content": json.dumps(result)}}]})


class ProviderTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name) / "library.sqlite"
        self.sent = []
        self.reply = answer()
        self.config = Provider(enabled=True, transport=httpx.MockTransport(self.send),
                               authorize=lambda command: True)
        self.body = {"id": str(uuid4()), "model": MODEL, "confirmed": True, "inputs": [INPUT]}
        self.client = self.connect(self.config)

    def connect(self, provider=None):
        return TestClient(create_app(self.path, "a" * 32, provider=provider),
                          base_url="http://127.0.0.1:8765",
                          headers={"origin": "chrome-extension://" + "a" * 32, "X-Charlie": "library-v1"})

    async def send(self, request):
        self.sent.append(request)
        return self.reply

    def post(self, **changes):
        return self.client.post("/generate", json=self.body | changes)

    def delayed_transport(self):
        started, stopped = Event(), Event()

        async def delayed(request):
            self.sent.append(request)
            if started.is_set():
                return answer()
            try:
                started.set()
                await asyncio.Event().wait()
            finally:
                stopped.set()

        self.config.transport = httpx.MockTransport(delayed)
        return started, stopped

    def test_explicit_cancel_and_fresh_generation(self):
        started, stopped = self.delayed_transport()
        with self.client, ThreadPoolExecutor(max_workers=1) as pool:
            pending = pool.submit(self.post)
            self.assertTrue(started.wait(5))
            ack = self.client.post("/cancel", json={"id": self.body["id"]})
            self.assertEqual(ack.status_code, 200)
            self.assertEqual(ack.json(), {"cancelled": True})
            original = pending.result(timeout=5)
            self.assertTrue(stopped.is_set())
            self.assertFalse(self.config.active)
            self.assertEqual(original.status_code, 499)
            self.assertEqual(original.json(), {"detail": "Generation cancelled"})
            fresh = str(uuid4())
            response = self.post(id=fresh)
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json(), RESULT)
            self.assertEqual(self.post(id=fresh).status_code, 409)
            self.assertEqual(len(self.sent), 2)
            self.assertFalse(self.config.active)

    def test_disconnect_cleans_up_transport(self):
        started, stopped = self.delayed_transport()

        class Disconnected:
            async def is_disconnected(self):
                return started.is_set()

        async def run():
            with self.assertRaises(HTTPException) as caught:
                await self.config.generate(Command(**self.body), Disconnected())
            self.assertTrue(stopped.is_set())
            self.assertFalse(self.config.active)
            self.assertEqual(caught.exception.status_code, 499)
            self.assertEqual(caught.exception.detail, "Generation cancelled")

        asyncio.run(run())

    def test_compact_input_byte_limit(self):
        prefix = json.dumps([INPUT], ensure_ascii=False, separators=(",", ":")).encode()
        text = INPUT["text"] + "x" * (8192 - len(prefix))
        self.assertEqual(self.post(inputs=[INPUT | {"text": text}]).status_code, 200)
        sent = json.loads(self.sent[0].content)["messages"][1]["content"]
        self.assertEqual(len(sent.encode()), 8192)
        excess = self.post(id=str(uuid4()), inputs=[INPUT | {"text": text + "x"}])
        self.assertEqual(excess.status_code, 413)
        self.assertEqual(len(self.sent), 1)

    def test_generation_body_byte_limit(self):
        for size, status in [(9000, 200), (9001, 413)]:
            raw = json.dumps(self.body | {"id": str(uuid4())}).encode().ljust(size)
            response = self.client.post("/generate", content=raw,
                                        headers={"Content-Type": "application/json"})
            self.assertEqual(response.status_code, status)
        self.assertEqual(len(self.sent), 1)

    def test_disabled_missing_and_unauthorized(self):
        for config, code in [(None, 503), (Provider(enabled=True), 503),
                             (Provider(enabled=True, transport=self.config.transport), 403)]:
            self.assertEqual(self.connect(config).post("/generate", json=self.body).status_code, code)
        self.assertFalse(self.sent)

    def test_allowlist_and_duplicate(self):
        result = self.post()
        self.assertEqual(result.json(), RESULT)
        self.assertEqual(self.post().status_code, 409)
        self.assertEqual(len(self.sent), 1)
        req = self.sent[0]
        self.assertEqual(str(req.url), "https://api.groq.com/openai/v1/chat/completions")
        data = json.loads(req.content)
        self.assertEqual(set(data), {"messages", "model", "max_completion_tokens", "response_format"})
        self.assertEqual(data["model"], MODEL)
        self.assertTrue(data["response_format"]["json_schema"]["strict"])
        self.assertEqual(json.loads(data["messages"][1]["content"]), [INPUT])
        self.assertEqual(self.client.post("/list", json={}).json(), [])

    def test_reject_private_oversize_and_unconfirmed(self):
        for changes in [{"confirmed": False}, {"model": "other"}, {"draft": "hidden"},
                        {"inputs": []}, {"inputs": [INPUT | {"name": "private"}]},
                        {"inputs": [INPUT | {"kind": "image"}]}] + [
                            {"inputs": [INPUT | {"text": text}]} for text in
                            ["  ", "Bearer sample", "api_key=example", "token=example", "gsk_syntheticexample",
                             "https://example.invalid", "x" * 8193, "🚀" * 3000]]:
            self.assertIn(self.post(**changes).status_code, [413, 422])
        self.assertFalse(self.sent)

    def test_quota_no_replay(self):
        self.reply = httpx.Response(429, headers={"retry-after": "90"})
        self.assertEqual(self.post().headers["retry-after"], "90")
        self.assertEqual(self.post(id=str(uuid4())).status_code, 429)
        self.assertEqual(len(self.sent), 1)

    def test_bad_responses_sanitized(self):
        body = answer().json()
        incomplete = body["choices"][0] | {"finish_reason": "length"}
        for reply in [httpx.Response(500, text="canary"), httpx.Response(302),
                      httpx.Response(200, json=body | {"model": "canary"}),
                      httpx.Response(200, json=body | {"choices": []}),
                      httpx.Response(200, json=body | {"choices": [incomplete]}),
                      httpx.Response(200, content=b"x"*33000), answer({"extra": "canary"}),
                      answer(RESULT | {"summary": "\ud800"}), answer(RESULT | {"practice": "🚀"*513})]:
            self.reply = reply
            result = self.post(id=str(uuid4()))
            self.assertEqual(result.status_code, 502)
            self.assertNotIn("canary", result.text)

    def test_deadline_cancels_transport(self):
        stopped = []
        async def slow(request):
            try:
                await asyncio.sleep(2)
            finally:
                stopped.append(True)
        self.config.transport = httpx.MockTransport(slow)
        self.config.timeout = 0.05
        self.assertEqual(self.post().status_code, 504)
        self.assertEqual(stopped, [True])
