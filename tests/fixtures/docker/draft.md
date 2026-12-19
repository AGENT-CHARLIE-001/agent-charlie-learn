# 04 · Why can't I reach my container?

Docker Lab / 02 · Networking · [Invented lecture](https://example.invalid/docker-lab/02/04) · `docker-lab/02/04`

**Summary** — To reach a container from this PC, publish a host port and map it to the port the service listens on.

## Lecture notes

- 00:12 · My server listens on 8000 inside the container.
- 01:08 · EXPOSE 8000 alone left the host browser disconnected.
- 02:15 · I published host port 8080 and got the lesson greeting.

![Docker forwards host 8080 to container 8000](ports.svg)

## AI explanation · prepared offline for this example

The two ports belong to different network environments. The browser uses 8080 on the host. Python listens on 8000 inside the container. Binding Python to the container's own loopback would prevent the forwarded connection from reaching it.

From the fixture directory with Docker running, try this in a disposable lab.

```sh
docker build -t charlie-ports .
docker run --rm -p 127.0.0.1:8080:8000 charlie-ports
```

Open http://127.0.0.1:8080/ on the host. Expect **Hello from Docker Lab!** Stop the foreground container with Ctrl+C.

### Selected Dockerfile

```dockerfile
FROM python:3.12-slim
WORKDIR /lesson
COPY server.py .
EXPOSE 8000
CMD ["python", "server.py"]
```

### Selected server.py

```python
from http.server import BaseHTTPRequestHandler, HTTPServer


class Greeting(BaseHTTPRequestHandler):
    def do_GET(self):
        body = b"Hello from Docker Lab!\n"
        self.send_response(200)
        self.send_header("Content-Type", "text/plain")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    HTTPServer(("0.0.0.0", 8000), Greeting).serve_forever()
```

The handler returns plain text on GET. The final line starts the listener. Run it inside the lab container only.

## Verified documentation · 2026-12-19

- [Dockerfile EXPOSE](https://docs.docker.com/reference/dockerfile/#expose) documents the intended port. Publishing happens at runtime.
- [Docker port publishing](https://docs.docker.com/engine/network/port-publishing/) explains why omitting the host IP can expose the port on all interfaces. Docker warns that releases before 28.0.0 can allow same-network access even for localhost publishing.

## Practice and revision

- Pitfall — reversing the ports sends traffic to a container port with no listener.
- Practice — host port 8080 is busy. Change only the host port to 9090. What URL works now?
- Tomorrow — sketch the two endpoints from memory and explain why changing EXPOSE alone cannot fix the connection.
