"""Operator-only provider configuration and pinned, public HTTPS connections."""

import http.client
import ipaddress
import json
import os
import re
import socket
import ssl
import threading
import time
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler

_SLOTS = threading.BoundedSemaphore(2)


class NoRedirect(HTTPRedirectHandler):
    # Retained for compatibility; the transport below never follows redirects.
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def configuration():
    values = tuple(
        os.getenv(name, "").strip()
        for name in ("IDA_LLM_ENDPOINT", "IDA_LLM_API_KEY", "IDA_LLM_MODEL")
    )
    if not all(values) or any("\r" in v or "\n" in v for v in values):
        return None
    return values


def approved_address(endpoint):
    allowed = {
        item.strip().rstrip("/")
        for item in os.getenv("IDA_LLM_ENDPOINTS", "").split(",")
        if item.strip()
    }
    parsed = urlsplit(endpoint)
    if (
        endpoint.rstrip("/") not in allowed
        or parsed.scheme != "https"
        or not parsed.hostname
        or parsed.username
        or parsed.password
        or parsed.query
        or parsed.fragment
        or parsed.port not in (None, 443)
        or "\\" in endpoint
    ):
        raise ValueError("Provider endpoint is not approved.")
    addresses = socket.getaddrinfo(parsed.hostname, 443, type=socket.SOCK_STREAM)
    ips = {item[4][0] for item in addresses}
    if not ips or any(
        (
            not ipaddress.ip_address(ip).is_global
            or ipaddress.ip_address(ip).is_multicast
        )
        for ip in ips
    ):
        raise ValueError("Provider address is not public.")
    return parsed, sorted(ips)[0]


class PinnedHTTPS(http.client.HTTPSConnection):
    def __init__(self, hostname, ip, timeout=20):
        super().__init__(
            hostname, port=443, timeout=timeout, context=ssl.create_default_context()
        )
        self.ip = ip

    def connect(self):
        # Connect to the checked address without a second DNS lookup; TLS still
        # verifies the original hostname. Environment proxy settings are unused.
        sock = socket.create_connection((self.ip, 443), timeout=self.timeout)
        try:
            self.sock = self._context.wrap_socket(sock, server_hostname=self.host)
        except Exception:
            sock.close()
            raise


def request_completion(endpoint, api_key, body):
    config = configuration()
    if not config or endpoint != config[0] or api_key != config[1]:
        raise ValueError("Provider configuration is server-only.")
    if len(body) > 256 * 1024 or not _SLOTS.acquire(blocking=False):
        raise ValueError("Provider capacity or request limit exceeded.")
    connection = None
    try:
        parsed, ip = approved_address(endpoint)
        deadline = time.monotonic() + 35
        connection = PinnedHTTPS(parsed.hostname, ip, 35)
        connection.request(
            "POST",
            parsed.path.rstrip("/") + "/chat/completions",
            body=body,
            headers={
                "Authorization": "Bearer " + api_key,
                "Content-Type": "application/json",
            },
        )
        response = connection.getresponse()
        if response.status != 200:
            raise ValueError(f"Provider request failed (HTTP {response.status}).")
        chunks = []
        length = 0
        while length <= 1024 * 1024:
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                raise TimeoutError("Provider deadline exceeded.")
            if connection.sock:
                connection.sock.settimeout(min(20, remaining))
            chunk = response.read1(min(65536, 1024 * 1024 + 1 - length))
            if not chunk:
                break
            chunks.append(chunk)
            length += len(chunk)
        raw = b"".join(chunks)
        if len(raw) > 1024 * 1024:
            raise ValueError("Provider response too large.")
        return json.loads(raw)
    finally:
        if connection:
            connection.close()
        _SLOTS.release()


def native_request(
    path, payload=None, timeout=40, limit=8 * 1024 * 1024, method="POST"
):
    """POST to the Gemini-native API on the same operator-approved host.

    Used for speech (text-to-speech and transcription), which the OpenAI-style
    endpoint does not offer. Same allowlist, public-address and pinned-IP checks.
    """
    config = configuration()
    if not config:
        raise ValueError("Provider is not configured.")
    endpoint, api_key, _ = config
    if len(payload or b"") > 2 * 1024 * 1024 or not _SLOTS.acquire(blocking=False):
        raise ValueError("Provider capacity or request limit exceeded.")
    connection = None
    try:
        parsed, ip = approved_address(endpoint)
        base = parsed.path.rstrip("/")
        if not base.endswith("/openai"):
            raise ValueError("Voice features need the Gemini endpoint.")
        deadline = time.monotonic() + timeout
        connection = PinnedHTTPS(parsed.hostname, ip, timeout)
        connection.request(
            method,
            base[: -len("/openai")] + path,
            body=payload,
            headers={"x-goog-api-key": api_key, "Content-Type": "application/json"},
        )
        response = connection.getresponse()
        if response.status != 200:
            detail = ""
            try:
                detail = str(json.loads(response.read(4096))["error"]["message"])
            except Exception:
                pass
            detail = re.sub(r"AIza[0-9A-Za-z_-]{20,}", "[key]", detail)[:200]
            raise ValueError(
                f"Provider request failed (HTTP {response.status})"
                + (f": {detail}" if detail else "")
                + "."
            )
        chunks, length = [], 0
        while length <= limit:
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                raise TimeoutError("Provider deadline exceeded.")
            if connection.sock:
                connection.sock.settimeout(min(20, remaining))
            chunk = response.read1(min(65536, limit + 1 - length))
            if not chunk:
                break
            chunks.append(chunk)
            length += len(chunk)
        raw = b"".join(chunks)
        if len(raw) > limit:
            raise ValueError("Provider response too large.")
        return json.loads(raw)
    finally:
        if connection:
            connection.close()
        _SLOTS.release()
