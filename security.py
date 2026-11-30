"""Bound input before parsing; never log or reflect sensitive request content."""

import asyncio
import os

from starlette.responses import JSONResponse


class RequestBoundary:
    def __init__(self, app):
        self.app = app
        self.active = 0

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)

        async def secured_send(message):
            if message["type"] == "http.response.start":
                message["headers"] = list(message.get("headers", [])) + [
                    (b"cache-control", b"no-store"),
                    (b"x-content-type-options", b"nosniff"),
                    (b"referrer-policy", b"no-referrer"),
                    (b"x-frame-options", b"DENY"),
                ]
            await send(message)

        async def reject(status, detail):
            await JSONResponse({"detail": detail}, status_code=status)(
                scope, receive, secured_send
            )

        if self.active >= 8:
            return await reject(429, "Application busy. Retry shortly.")
        headers = dict(scope.get("headers", []))
        origin = headers.get(b"origin", b"").decode("latin1")
        allowed = {
            "http://localhost:8080",
            "http://127.0.0.1:8080",
            "http://localhost:5173",
            "http://127.0.0.1:5173",
        }
        public_origin = os.getenv("IDA_PUBLIC_ORIGIN", "").rstrip("/")
        if public_origin:
            allowed.add(public_origin)
        if (
            origin
            and origin not in allowed
            and scope["method"] not in ("GET", "HEAD", "OPTIONS")
        ):
            return await reject(403, "Origin is not permitted.")
        self.active += 1
        try:
            limit = (
                13 * 1024 * 1024 if scope["path"] == "/api/upload" else 2 * 1024 * 1024
            )
            chunks = []
            size = 0

            async def read_body():
                nonlocal size
                while True:
                    message = await receive()
                    if message["type"] == "http.disconnect":
                        raise ConnectionError()
                    chunk = message.get("body", b"")
                    size += len(chunk)
                    if size > limit:
                        raise OverflowError()
                    chunks.append(chunk)
                    if not message.get("more_body", False):
                        break

            try:
                await asyncio.wait_for(read_body(), timeout=30)
            except OverflowError:
                return await reject(413, "Request exceeds the permitted size.")
            except TimeoutError:
                return await reject(408, "Request body timed out.")
            except ConnectionError:
                return
            body = b"".join(chunks)
            chunks.clear()
            consumed = False

            async def bounded_receive():
                nonlocal consumed, body
                if not consumed:
                    consumed = True
                    data, body = body, b""
                    return {"type": "http.request", "body": data, "more_body": False}
                return await receive()

            await self.app(scope, bounded_receive, secured_send)
        finally:
            self.active -= 1
