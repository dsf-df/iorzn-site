"""Stub for the shop backend.

The production site mounts a private shop API under /shop/api/.
It is not part of this open-source release, so these handlers just 404.
Replace with your own implementation if you need one.
"""


def handle_get(handler):
    handler._send_json(404, {"ok": False, "error": "not included in open-source release"})


def handle_post(handler):
    handler._send_json(404, {"ok": False, "error": "not included in open-source release"})
