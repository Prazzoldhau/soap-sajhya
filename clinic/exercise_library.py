"""The Sajhya exercise library, read live from sajhya.com - ported from the desktop app's
ExerciseLibraryClient.cs. Only that one fixed address and only the library itself: nothing about a
patient is ever sent. Pictures are kept in memory for the process, not written to disk. The site needs
a key (ask whoever looks after sajhya.com for it); until LIBRARY_KEY is set, every call fails with a
plain message explaining that, same as the desktop app does before a key is entered."""

import base64
import json
import os
import re
import threading
import urllib.error
import urllib.parse
import urllib.request

BASE_URL = "https://sajhya.com"
LIST_PATH = "/exercise-app/api/get-exercises/?sub_region_id="
MAX_IMAGE_BYTES = 2 * 1024 * 1024
MAX_CACHED_IMAGES = 400
TIMEOUT = 10

# only library pictures can be asked for, never any other address or path
IMAGE_PATH_RE = re.compile(r"^/static/exercises/[A-Za-z0-9 _()\-./]+\.(png|jpg|jpeg|gif|webp)$", re.IGNORECASE)

KEY_MESSAGE = "The exercise library needs a key. Ask whoever looks after the Sajhya website for it, and set it as this server's LIBRARY_KEY."

_images = {}
_lock = threading.Lock()


class LibraryError(Exception):
    """A problem the user should be told about in plain words."""


def _is_library_image_path(path):
    return bool(path) and ".." not in path and bool(IMAGE_PATH_RE.match(path))


def _region_of(image_path):
    marker = "/static/exercises/"
    if not image_path.startswith(marker):
        return "Other"
    folder = image_path[len(marker):].split("/")[0]
    return folder[:1].upper() + folder[1:] if folder else "Other"


def _request(url):
    req = urllib.request.Request(url)
    key = (os.environ.get("LIBRARY_KEY") or "").strip()
    if key:
        req.add_header("X-Library-Key", key)
    return req


def _needs_key(resp, url):
    ctype = (resp.headers.get("Content-Type") or "").lower()
    return "login" in resp.geturl().lower() or ctype.startswith("text/html")


def _parse(data):
    root = json.loads(data)
    out = []
    for node in root.get("exercises") or []:
        if not isinstance(node, dict):
            continue
        def s(key):
            return str(node.get(key, "") or "").strip()

        def i(key):
            try:
                return int(node.get(key) or 0)
            except (TypeError, ValueError):
                return 0

        name = s("exercise_name")
        if not name:
            continue
        url = s("exercise_url")
        path = url if _is_library_image_path(url) else ""
        out.append({
            "id": i("id"), "name": name, "type": s("exercise_type"), "difficulty": i("difficulty_level"),
            "sets": i("default_sets"), "reps": i("default_reps"), "holdSec": i("hold_time_sec"),
            "description": s("exercise_description"), "imagePath": path, "region": _region_of(url),
        })
    return out


def _load_one(sub_region_id):
    if not (os.environ.get("LIBRARY_KEY") or "").strip():
        raise LibraryError(KEY_MESSAGE)
    url = BASE_URL + LIST_PATH + str(sub_region_id)
    try:
        with urllib.request.urlopen(_request(url), timeout=TIMEOUT) as resp:
            if resp.status == 404:
                return []
            if _needs_key(resp, url):
                raise LibraryError(KEY_MESSAGE)
            return _parse(resp.read())
    except urllib.error.HTTPError as e:
        if e.code in (401, 403):
            raise LibraryError(KEY_MESSAGE)
        if e.code == 404:
            return []
        raise LibraryError("Could not read the exercise library from sajhya.com. Check the internet connection and try again.")
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError):
        raise LibraryError("Could not read the exercise library from sajhya.com. Check the internet connection and try again.")


def load_groups(first_id, count):
    if first_id < 1 or count < 1 or count > 16:
        raise LibraryError("That range of the exercise library is not valid.")
    all_exercises = []
    for sub_region_id in range(first_id, first_id + count):
        all_exercises.extend(_load_one(sub_region_id))
    return {"exercises": all_exercises}


def image(path):
    if not _is_library_image_path(path):
        raise LibraryError("That is not an exercise library picture.")
    with _lock:
        cached = _images.get(path)
    if cached:
        return cached
    if not (os.environ.get("LIBRARY_KEY") or "").strip():
        raise LibraryError(KEY_MESSAGE)
    url = BASE_URL + "/" + "/".join(urllib.parse.quote(part) for part in path.lstrip("/").split("/"))
    try:
        with urllib.request.urlopen(_request(url), timeout=TIMEOUT) as resp:
            if _needs_key(resp, url):
                raise LibraryError(KEY_MESSAGE)
            ctype = (resp.headers.get("Content-Type") or "").split(";")[0].strip()
            if not ctype.startswith("image/"):
                raise LibraryError("The library returned something that is not a picture.")
            content_length = resp.headers.get("Content-Length")
            if content_length and int(content_length) > MAX_IMAGE_BYTES:
                raise LibraryError("That picture is too large to show.")
            data = resp.read(MAX_IMAGE_BYTES + 1)
            if len(data) > MAX_IMAGE_BYTES:
                raise LibraryError("That picture is too large to show.")
            data_url = f"data:{ctype};base64,{base64.b64encode(data).decode('ascii')}"
    except urllib.error.HTTPError as e:
        if e.code in (401, 403):
            raise LibraryError(KEY_MESSAGE)
        raise LibraryError("Could not load the picture from sajhya.com.")
    except (urllib.error.URLError, TimeoutError):
        raise LibraryError("Could not load the picture from sajhya.com.")
    with _lock:
        if len(_images) >= MAX_CACHED_IMAGES:
            _images.clear()
        _images[path] = data_url
    return data_url
