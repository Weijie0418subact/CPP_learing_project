#!/usr/bin/env python3
"""Zero-dependency local HTTP + C++ Judge server for Amber C++ Learning Academy (macOS)."""

import argparse
import datetime
import hashlib
import json
import mimetypes
import os
import shutil
import ssl
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import quote, unquote

APP_VERSION = "1.4.0"
APP_DATA_NAME = "CPPLearningAcademy"
GIST_FILE_NAME = "amber-cpp-learning-progress.json"
GIST_DESCRIPTION = "Amber C++ Academy — Cloud Progress Backup (Private)"
REMOTE_REPO = "Weijie0418subact/CPP_learing_project"
REMOTE_RAW_BASE = f"https://raw.githubusercontent.com/{REMOTE_REPO}/main/"
STATIC_FILES = [
    "static/index.html",
    "static/style.css",
    "static/assets/logo.svg",
    "static/js/app.js",
    "static/js/bridge.js",
    "static/js/editor.js",
    "static/js/exercises.js",
    "static/js/judge_ui.js",
    "static/js/visualizers.js",
]
MAC_NATIVE_PROBLEM_IDS = {"P11", "1312-B09", "140401A"}
MATCH_MODE = "relaxed"  # Matches JudgeEngine.cs trailing-space-tolerant AC + token-level PE


def _build_ssl_context():
    """Build a resilient SSLContext for macOS (handles python.org OpenSSL missing default CA)."""
    ca_candidates = []
    try:
        import certifi  # type: ignore
        ca_candidates.append(certifi.where())
    except Exception:
        pass
    ca_candidates.extend([
        "/etc/ssl/cert.pem",
        "/opt/homebrew/etc/openssl@3/cert.pem",
        "/usr/local/etc/openssl@3/cert.pem",
    ])
    for ca_path in ca_candidates:
        if ca_path and os.path.isfile(ca_path):
            try:
                return ssl.create_default_context(cafile=ca_path)
            except Exception:
                pass
    return ssl.create_default_context()


_SSL_CTX = _build_ssl_context()


def _is_ssl_cert_error(exc: Exception) -> bool:
    if isinstance(exc, ssl.SSLError):
        return True
    reason = getattr(exc, "reason", None)
    if isinstance(reason, ssl.SSLError):
        return True
    txt = f"{exc} {reason or ''}".upper()
    return ("CERTIFICATE_VERIFY_FAILED" in txt) or ("SSL" in txt and "VERIFY" in txt) or ("UNABLE TO GET LOCAL ISSUER" in txt)


def _curl_request(method: str, url: str, headers: dict, body_bytes=None, timeout: int = 25):
    """Fallback HTTPS transport using macOS /usr/bin/curl (Security.framework + System Keychain)."""
    curl_bin = "/usr/bin/curl" if os.path.isfile("/usr/bin/curl") else shutil.which("curl")
    if not curl_bin:
        raise ValueError("系統找不到 curl 可用來處理 SSL 憑證備援連線")
    sep = "__AMBER_CURL_STATUS__"
    with tempfile.TemporaryDirectory(prefix="amber_curl_") as tmpdir:
        hdr_path = os.path.join(tmpdir, "headers.txt")
        body_in_path = None
        cmd = [
            curl_bin,
            "-sS",
            "-L",
            "--max-time", str(timeout),
            "-X", method,
            "-D", hdr_path,
            "-w", f"\n{sep}%{http_code}",
        ]
        for k, v in (headers or {}).items():
            cmd.extend(["-H", f"{k}: {v}"])
        if body_bytes is not None:
            body_in_path = os.path.join(tmpdir, "req_body.bin")
            with open(body_in_path, "wb") as bf:
                bf.write(body_bytes)
            cmd.extend(["--data-binary", f"@{body_in_path}"])
        cmd.append(url)
        proc = subprocess.run(cmd, capture_output=True, timeout=timeout + 5)
        if proc.returncode != 0:
            err = proc.stderr.decode("utf-8", errors="replace").strip() or f"curl exit {proc.returncode}"
            raise ValueError(f"curl 連線失敗：{err}")
        out_raw = proc.stdout.decode("utf-8", errors="replace")
        if sep in out_raw:
            body_text, code_str = out_raw.rsplit(sep, 1)
            body_text = body_text.rstrip("\r\n")
            try:
                status_code = int(code_str.strip())
            except Exception:
                status_code = 0
        else:
            body_text = out_raw
            status_code = 200
        resp_headers = {}
        if os.path.isfile(hdr_path):
            with open(hdr_path, "r", encoding="utf-8", errors="replace") as hf:
                blocks = [b for b in hf.read().replace("\r\n", "\n").split("\n\n") if b.strip()]
                if blocks:
                    for line in blocks[-1].split("\n")[1:]:
                        if ":" in line:
                            hk, hv = line.split(":", 1)
                            resp_headers[hk.strip()] = hv.strip()
        return status_code, resp_headers, body_text


def _http_request(method: str, url: str, headers: dict, body_bytes=None, timeout: int = 25):
    req = urllib.request.Request(url, data=body_bytes, method=method)
    for k, v in (headers or {}).items():
        req.add_header(k, v)
    try:
        with urllib.request.urlopen(req, timeout=timeout, context=_SSL_CTX) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
            return resp.status, dict(resp.headers.items()), raw
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", errors="replace") if e.fp else ""
        return e.code, dict(e.headers.items()) if e.headers else {}, raw
    except (urllib.error.URLError, ssl.SSLError) as e:
        if _is_ssl_cert_error(e):
            return _curl_request(method, url, headers, body_bytes, timeout=timeout)
        reason = getattr(e, "reason", e)
        raise ValueError(f"無法連線：{reason}")


def resolve_root() -> str:
    here = os.path.dirname(os.path.abspath(__file__))
    for cand in [here, os.path.dirname(here)]:
        if os.path.isfile(os.path.join(cand, "data", "problems.json")) and os.path.isdir(
            os.path.join(cand, "static")
        ):
            return cand
    return here

ROOT_DIR = resolve_root()
STATIC_DIR = os.path.join(ROOT_DIR, "static")
DATA_DIR = os.path.join(ROOT_DIR, "data")

PROGRESS_DIR = os.path.join(os.path.expanduser("~"), "Library", "Application Support", APP_DATA_NAME)
os.makedirs(PROGRESS_DIR, exist_ok=True)
PROGRESS_FILE = os.path.join(PROGRESS_DIR, "progress.json")
CLOUD_CONFIG_FILE = os.path.join(PROGRESS_DIR, "cloud_sync.json")
CONTENT_CACHE_DIR = os.path.join(PROGRESS_DIR, "content_cache")
STATIC_CACHE_DIR = os.path.join(CONTENT_CACHE_DIR, "static")
CONTENT_META_FILE = os.path.join(CONTENT_CACHE_DIR, "cache_meta.json")
os.makedirs(CONTENT_CACHE_DIR, exist_ok=True)
CLOUD_LOCK = threading.Lock()
DATA_LOCK = threading.Lock()
CONTENT_LOCK = threading.Lock()

PROBLEMS = []
PROBLEMS_MAP = {}
CURRICULUM_RAW = "{}"
UNIT_COUNT = 0
ACTIVE_PROBLEMS_RAW = "[]"
ACTIVE_PROBLEMS_SHA = ""
ACTIVE_CURRICULUM_SHA = ""
BUNDLED_PROBLEMS_SHA = ""
BUNDLED_CURRICULUM_SHA = ""
BUNDLED_STATIC_SHA = {}
ACTIVE_STATIC_SHA = {}
BUNDLED_MAC_SPECIAL = {}
CONTENT_SOURCE = "bundled"
STATIC_USING_CACHE = False


def _sha256_text(text: str) -> str:
    normalized = text.replace("\r\n", "\n").replace("\r", "\n")
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()


def _atomic_write_text(path: str, text: str):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)
    os.replace(tmp, path)


def _compute_bundled_static_digest() -> str:
    lines = [f"{rel}:{BUNDLED_STATIC_SHA.get(rel, '')}" for rel in sorted(STATIC_FILES)]
    return _sha256_text("\n".join(lines) + "\n")


def _has_all_cached_static_files() -> bool:
    for rel in STATIC_FILES:
        sub = rel[len("static/"):]
        if not os.path.isfile(os.path.join(STATIC_CACHE_DIR, sub)):
            return False
    return True


def _ensure_static_cache_mirrored():
    for rel in STATIC_FILES:
        sub = rel[len("static/"):]
        dst = os.path.join(STATIC_CACHE_DIR, sub)
        if not os.path.isfile(dst):
            src = os.path.join(STATIC_DIR, sub)
            if os.path.isfile(src):
                os.makedirs(os.path.dirname(dst), exist_ok=True)
                shutil.copy2(src, dst)


def _validate_and_parse_content(prob_raw: str, curr_raw: str):
    parsed_probs = json.loads(prob_raw)
    if not isinstance(parsed_probs, list) or len(parsed_probs) == 0:
        raise ValueError("problems.json 題庫格式無效或為空")
    pmap = {}
    for p in parsed_probs:
        if not isinstance(p, dict) or not p.get("id") or not p.get("title"):
            raise ValueError("problems.json 包含缺少 id 或 title 的題目")
        pmap[str(p["id"]).upper()] = p
    parsed_curr = json.loads(curr_raw)
    if not isinstance(parsed_curr, dict) or not isinstance(parsed_curr.get("units"), list) or len(parsed_curr["units"]) == 0:
        raise ValueError("curriculum.json 缺少有效的 units 陣列")
    return parsed_probs, pmap, len(parsed_curr["units"])


def _apply_mac_native_overrides(prob_raw: str) -> str:
    """Preserve macOS-native rand()/libc++ outputs for P11/1312-B09/140401A if bundled overrides differ."""
    if not BUNDLED_MAC_SPECIAL:
        return prob_raw
    try:
        items = json.loads(prob_raw)
        changed = False
        for p in items:
            pid = str(p.get("id", "")).upper()
            if pid in BUNDLED_MAC_SPECIAL:
                bundled = BUNDLED_MAC_SPECIAL[pid]
                if p.get("reference_code") == bundled.get("reference_code"):
                    b_tc = bundled.get("testcases", p.get("testcases", []))
                    b_sm = bundled.get("samples", p.get("samples", []))
                    b_note = bundled.get("note")
                    if p.get("testcases") != b_tc or p.get("samples") != b_sm or (b_note and p.get("note") != b_note):
                        p["testcases"] = b_tc
                        p["samples"] = b_sm
                        if b_note:
                            p["note"] = b_note
                        changed = True
        if changed:
            return json.dumps(items, ensure_ascii=False, indent=2)
    except Exception:
        pass
    return prob_raw


def _load_content_meta() -> dict:
    if not os.path.isfile(CONTENT_META_FILE):
        return {}
    try:
        with open(CONTENT_META_FILE, "r", encoding="utf-8") as f:
            d = json.load(f)
            if isinstance(d, dict):
                return d
    except Exception:
        pass
    return {}


def _save_content_meta(meta: dict):
    _atomic_write_text(CONTENT_META_FILE, json.dumps(meta, ensure_ascii=False, indent=2))


def _apply_loaded_content(prob_raw: str, curr_raw: str, source: str):
    global PROBLEMS, PROBLEMS_MAP, CURRICULUM_RAW, UNIT_COUNT
    global ACTIVE_PROBLEMS_RAW, ACTIVE_PROBLEMS_SHA, ACTIVE_CURRICULUM_SHA, CONTENT_SOURCE
    parsed_probs, pmap, ucount = _validate_and_parse_content(prob_raw, curr_raw)
    with DATA_LOCK:
        PROBLEMS = parsed_probs
        PROBLEMS_MAP = pmap
        CURRICULUM_RAW = curr_raw
        UNIT_COUNT = ucount
        ACTIVE_PROBLEMS_RAW = prob_raw
        ACTIVE_PROBLEMS_SHA = _sha256_text(prob_raw)
        ACTIVE_CURRICULUM_SHA = _sha256_text(curr_raw)
        CONTENT_SOURCE = source


def _init_content():
    global BUNDLED_PROBLEMS_SHA, BUNDLED_CURRICULUM_SHA, BUNDLED_MAC_SPECIAL
    global BUNDLED_STATIC_SHA, ACTIVE_STATIC_SHA, STATIC_USING_CACHE
    with open(os.path.join(DATA_DIR, "problems.json"), "r", encoding="utf-8") as f:
        bundled_prob_raw = f.read()
    with open(os.path.join(DATA_DIR, "curriculum.json"), "r", encoding="utf-8") as f:
        bundled_curr_raw = f.read()
    BUNDLED_PROBLEMS_SHA = _sha256_text(bundled_prob_raw)
    BUNDLED_CURRICULUM_SHA = _sha256_text(bundled_curr_raw)
    try:
        for p in json.loads(bundled_prob_raw):
            pid = str(p.get("id", "")).upper()
            if pid in MAC_NATIVE_PROBLEM_IDS:
                BUNDLED_MAC_SPECIAL[pid] = p
    except Exception:
        pass

    BUNDLED_STATIC_SHA = {}
    ACTIVE_STATIC_SHA = {}
    for rel in STATIC_FILES:
        sub = rel[len("static/"):]
        full = os.path.join(STATIC_DIR, sub)
        if os.path.isfile(full):
            with open(full, "r", encoding="utf-8") as f:
                sha = _sha256_text(f.read())
                BUNDLED_STATIC_SHA[rel] = sha
                ACTIVE_STATIC_SHA[rel] = sha
    bundled_static_digest = _compute_bundled_static_digest()

    _apply_loaded_content(bundled_prob_raw, bundled_curr_raw, "bundled")
    STATIC_USING_CACHE = False

    meta = _load_content_meta()
    cached_prob_path = os.path.join(CONTENT_CACHE_DIR, "problems.json")
    cached_curr_path = os.path.join(CONTENT_CACHE_DIR, "curriculum.json")
    if (
        meta.get("appVersion") == APP_VERSION
        and meta.get("bundledProblemsSha256") == BUNDLED_PROBLEMS_SHA
        and meta.get("bundledCurriculumSha256") == BUNDLED_CURRICULUM_SHA
        and meta.get("bundledStaticDigest") == bundled_static_digest
    ):
        if meta.get("source") == "cache" and os.path.isfile(cached_prob_path) and os.path.isfile(cached_curr_path):
            try:
                with open(cached_prob_path, "r", encoding="utf-8") as f:
                    c_prob = f.read()
                with open(cached_curr_path, "r", encoding="utf-8") as f:
                    c_curr = f.read()
                _apply_loaded_content(c_prob, c_curr, "cache")
            except Exception:
                pass
        if meta.get("staticUsingCache") and _has_all_cached_static_files():
            STATIC_USING_CACHE = True
            for rel in STATIC_FILES:
                sub = rel[len("static/"):]
                cp = os.path.join(STATIC_CACHE_DIR, sub)
                if os.path.isfile(cp):
                    with open(cp, "r", encoding="utf-8") as f:
                        ACTIVE_STATIC_SHA[rel] = _sha256_text(f.read())


_init_content()


def _get_active_static_dir() -> str:
    if STATIC_USING_CACHE and _has_all_cached_static_files():
        return STATIC_CACHE_DIR
    return STATIC_DIR


def _content_status_obj(meta: dict) -> dict:
    with DATA_LOCK:
        static_digest = _sha256_text("\n".join(f"{k}:{ACTIVE_STATIC_SHA.get(k, '')}" for k in sorted(STATIC_FILES)))[:8]
        return {
            "source": "cache" if (CONTENT_SOURCE == "cache" or STATIC_USING_CACHE) else "bundled",
            "dataSource": CONTENT_SOURCE,
            "staticSource": "cache" if STATIC_USING_CACHE else "bundled",
            "problemCount": len(PROBLEMS),
            "unitCount": UNIT_COUNT,
            "lastCheckedAt": str(meta.get("lastCheckedAt", "")),
            "lastUpdatedAt": str(meta.get("lastUpdatedAt", "")),
            "problemsHash": ACTIVE_PROBLEMS_SHA[:8],
            "curriculumHash": ACTIVE_CURRICULUM_SHA[:8],
            "staticHash": static_digest,
            "remoteRepo": REMOTE_REPO,
        }


def content_status() -> dict:
    with CONTENT_LOCK:
        return _content_status_obj(_load_content_meta())


def _fetch_remote_file(rel_path: str, if_none_match: str = ""):
    url = REMOTE_RAW_BASE + rel_path
    headers = {
        "User-Agent": f"AmberCPPAcademy/{APP_VERSION}",
        "Cache-Control": "no-cache",
    }
    if if_none_match:
        headers["If-None-Match"] = if_none_match
    status, resp_headers, raw = _http_request("GET", url, headers, None, timeout=15)
    etag = ""
    for hk, hv in (resp_headers or {}).items():
        if hk.lower() == "etag":
            etag = hv
            break
    if status == 304:
        return True, None, etag or if_none_match
    if not (200 <= status < 300):
        raise ValueError(f"遠端伺服器回應 HTTP {status} ({rel_path})")
    return False, raw, etag


def _compute_problem_diff(old_raw: str, new_raw: str):
    added, removed, modified = [], [], []
    try:
        old_list = json.loads(old_raw)
        new_list = json.loads(new_raw)
        old_map = {str(p["id"]).upper(): json.dumps(p, sort_keys=True, ensure_ascii=False) for p in old_list if p.get("id")}
        new_map = {str(p["id"]).upper(): (str(p["id"]), json.dumps(p, sort_keys=True, ensure_ascii=False)) for p in new_list if p.get("id")}
        for k, (orig_id, val) in new_map.items():
            if k not in old_map:
                added.append(orig_id)
            elif old_map[k] != val:
                modified.append(orig_id)
        for p in old_list:
            pid = str(p.get("id", ""))
            if pid and pid.upper() not in new_map:
                removed.append(pid)
    except Exception:
        pass
    return added, removed, modified


def content_check_update(force: bool = False) -> dict:
    global STATIC_USING_CACHE
    with CONTENT_LOCK:
        meta = _load_content_meta()
        now_iso = _utc_now_iso()
        bundled_static_digest = _compute_bundled_static_digest()
        try:
            prob_etag = "" if force else (meta.get("problemsEtag", "") if meta.get("problemsSha256") == ACTIVE_PROBLEMS_SHA else "")
            curr_etag = "" if force else (meta.get("curriculumEtag", "") if meta.get("curriculumSha256") == ACTIVE_CURRICULUM_SHA else "")

            p_not_mod, p_raw, p_new_etag = _fetch_remote_file("data/problems.json", prob_etag)
            c_not_mod, c_raw, c_new_etag = _fetch_remote_file("data/curriculum.json", curr_etag)

            cand_prob_raw = ACTIVE_PROBLEMS_RAW if p_not_mod else _apply_mac_native_overrides(p_raw)
            cand_curr_raw = CURRICULUM_RAW if c_not_mod else c_raw

            cand_prob_sha = ACTIVE_PROBLEMS_SHA if p_not_mod else _sha256_text(cand_prob_raw)
            cand_curr_sha = ACTIVE_CURRICULUM_SHA if c_not_mod else _sha256_text(cand_curr_raw)

            probs_changed = cand_prob_sha != ACTIVE_PROBLEMS_SHA
            curr_changed = cand_curr_sha != ACTIVE_CURRICULUM_SHA

            added, removed, modified = [], [], []
            if probs_changed or curr_changed:
                if probs_changed:
                    added, removed, modified = _compute_problem_diff(ACTIVE_PROBLEMS_RAW, cand_prob_raw)
                _apply_loaded_content(cand_prob_raw, cand_curr_raw, "cache")
                _atomic_write_text(os.path.join(CONTENT_CACHE_DIR, "problems.json"), cand_prob_raw)
                _atomic_write_text(os.path.join(CONTENT_CACHE_DIR, "curriculum.json"), cand_curr_raw)

            static_etags = meta.get("staticEtags") if isinstance(meta.get("staticEtags"), dict) else {}
            static_shas = meta.get("staticSha256") if isinstance(meta.get("staticSha256"), dict) else {}
            updated_static = []
            pending_static = {}

            for rel in STATIC_FILES:
                cur_sha = ACTIVE_STATIC_SHA.get(rel, "")
                etag = "" if force else (static_etags.get(rel, "") if static_shas.get(rel) == cur_sha else "")
                s_not_mod, s_raw, s_new_etag = _fetch_remote_file(rel, etag)
                if not s_not_mod and s_raw is not None:
                    new_sha = _sha256_text(s_raw)
                    if new_sha != cur_sha:
                        pending_static[rel] = s_raw
                        updated_static.append(rel)
                    static_shas[rel] = new_sha
                else:
                    static_shas[rel] = cur_sha
                if s_new_etag:
                    static_etags[rel] = s_new_etag

            static_changed = len(updated_static) > 0
            if static_changed:
                _ensure_static_cache_mirrored()
                for rel, body in pending_static.items():
                    sub = rel[len("static/"):]
                    _atomic_write_text(os.path.join(STATIC_CACHE_DIR, sub), body)
                    ACTIVE_STATIC_SHA[rel] = _sha256_text(body)
                STATIC_USING_CACHE = True

            meta.update({
                "appVersion": APP_VERSION,
                "bundledProblemsSha256": BUNDLED_PROBLEMS_SHA,
                "bundledCurriculumSha256": BUNDLED_CURRICULUM_SHA,
                "bundledStaticDigest": bundled_static_digest,
                "problemsSha256": ACTIVE_PROBLEMS_SHA,
                "curriculumSha256": ACTIVE_CURRICULUM_SHA,
                "problemsEtag": p_new_etag or meta.get("problemsEtag", ""),
                "curriculumEtag": c_new_etag or meta.get("curriculumEtag", ""),
                "staticEtags": static_etags,
                "staticSha256": static_shas,
                "lastCheckedAt": now_iso,
                "source": CONTENT_SOURCE,
                "staticUsingCache": STATIC_USING_CACHE,
            })
            any_updated = probs_changed or curr_changed or static_changed
            if any_updated:
                meta["lastUpdatedAt"] = now_iso
            _save_content_meta(meta)

            if any_updated:
                parts = []
                if added:
                    parts.append(f"新增 {len(added)} 題")
                if modified:
                    parts.append(f"更新 {len(modified)} 題")
                if removed:
                    parts.append(f"移除 {len(removed)} 題")
                if curr_changed:
                    parts.append("課程單元已更新")
                if static_changed:
                    parts.append(f"介面與動畫檔更新 {len(updated_static)} 項")
                detail = "、".join(parts) if parts else ("題庫資料已更新" if probs_changed else "內容已更新")
                msg = f"已熱更新（{detail}，共 {len(PROBLEMS)} 題）"
            else:
                msg = f"題庫、課程與介面已是最新版本（共 {len(PROBLEMS)} 題）"

            return {
                "checked": True,
                "updated": any_updated,
                "offline": False,
                "problemsUpdated": probs_changed,
                "curriculumUpdated": curr_changed,
                "staticUpdated": static_changed,
                "updatedStaticFiles": updated_static,
                "addedIds": added,
                "removedIds": removed,
                "modifiedIds": modified,
                "problemCount": len(PROBLEMS),
                "unitCount": UNIT_COUNT,
                "message": msg,
                "status": _content_status_obj(meta),
            }
        except Exception as exc:
            return {
                "checked": False,
                "updated": False,
                "offline": True,
                "staticUpdated": False,
                "error": str(exc),
                "message": f"無法檢查熱更新：{exc}",
                "problemCount": len(PROBLEMS),
                "unitCount": UNIT_COUNT,
                "status": _content_status_obj(meta),
            }


def content_reset_cache() -> dict:
    global STATIC_USING_CACHE
    with CONTENT_LOCK:
        for fname in ("problems.json", "curriculum.json", "cache_meta.json"):
            fpath = os.path.join(CONTENT_CACHE_DIR, fname)
            try:
                if os.path.isfile(fpath):
                    os.remove(fpath)
            except Exception:
                pass
        try:
            if os.path.isdir(STATIC_CACHE_DIR):
                shutil.rmtree(STATIC_CACHE_DIR)
        except Exception:
            pass
        with open(os.path.join(DATA_DIR, "problems.json"), "r", encoding="utf-8") as f:
            b_prob = f.read()
        with open(os.path.join(DATA_DIR, "curriculum.json"), "r", encoding="utf-8") as f:
            b_curr = f.read()
        _apply_loaded_content(b_prob, b_curr, "bundled")
        ACTIVE_STATIC_SHA.clear()
        ACTIVE_STATIC_SHA.update(BUNDLED_STATIC_SHA)
        STATIC_USING_CACHE = False
        return {
            "reset": True,
            "staticReset": True,
            "problemCount": len(PROBLEMS),
            "unitCount": UNIT_COUNT,
            "message": f"已還原內建題庫與介面（共 {len(PROBLEMS)} 題）",
            "status": _content_status_obj({}),
        }


def _utc_now_iso() -> str:
    return datetime.datetime.now(datetime.timezone.utc).isoformat().replace("+00:00", "Z")


def _mask_token(token: str) -> str:
    if not token:
        return ""
    if len(token) <= 10:
        return "••••" + token[-min(4, len(token)):]
    return token[:4] + "••••••••" + token[-4:]


def _load_cloud_cfg() -> dict:
    if not os.path.isfile(CLOUD_CONFIG_FILE):
        return {"token": "", "username": "", "gistId": "", "gistUrl": "", "autoSync": True, "lastSyncAt": "", "lastSyncSummary": ""}
    try:
        with open(CLOUD_CONFIG_FILE, "r", encoding="utf-8") as f:
            d = json.load(f)
            if isinstance(d, dict):
                return {
                    "token": str(d.get("token", "")),
                    "username": str(d.get("username", "")),
                    "gistId": str(d.get("gistId", "")),
                    "gistUrl": str(d.get("gistUrl", "")),
                    "autoSync": bool(d.get("autoSync", True)),
                    "lastSyncAt": str(d.get("lastSyncAt", "")),
                    "lastSyncSummary": str(d.get("lastSyncSummary", "")),
                }
    except Exception:
        pass
    return {"token": "", "username": "", "gistId": "", "gistUrl": "", "autoSync": True, "lastSyncAt": "", "lastSyncSummary": ""}


def _save_cloud_cfg(cfg: dict):
    tmp = CLOUD_CONFIG_FILE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(cfg, f, ensure_ascii=False, indent=2)
    try:
        os.chmod(tmp, 0o600)
    except Exception:
        pass
    os.replace(tmp, CLOUD_CONFIG_FILE)
    try:
        os.chmod(CLOUD_CONFIG_FILE, 0o600)
    except Exception:
        pass


def _gh_request(method: str, url: str, token: str, body_obj=None):
    data = json.dumps(body_obj, ensure_ascii=False).encode("utf-8") if body_obj is not None else None
    headers = {
        "Authorization": f"Bearer {token}",
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": f"AmberCPPAcademy/{APP_VERSION}",
    }
    if data is not None:
        headers["Content-Type"] = "application/json; charset=utf-8"
    try:
        return _http_request(method, url, headers, data, timeout=25)
    except Exception as e:
        raise ValueError(f"無法連線至 GitHub：{e}")


def _gh_ensure_ok(status: int, raw: str):
    if 200 <= status < 300:
        return
    if status == 401:
        raise ValueError("GitHub Token 無效或已過期（401 Unauthorized），請重新貼上有效 Token。")
    if status == 403:
        raise ValueError("GitHub 權限不足（403 Forbidden），請確認 Token 已勾選 gist 權限。")
    msg = f"GitHub API 錯誤 ({status})"
    try:
        j = json.loads(raw)
        if isinstance(j, dict) and j.get("message"):
            msg = f"GitHub API 錯誤 ({status})：{j['message']}"
    except Exception:
        pass
    raise ValueError(msg)


def _find_existing_gist(token: str):
    status, _, raw = _gh_request("GET", "https://api.github.com/gists?per_page=100", token)
    if not (200 <= status < 300):
        return None
    try:
        arr = json.loads(raw)
        if not isinstance(arr, list):
            return None
        for item in arr:
            files = item.get("files") if isinstance(item, dict) else None
            if isinstance(files, dict) and GIST_FILE_NAME in files:
                gid = str(item.get("id", ""))
                gurl = str(item.get("html_url", ""))
                if gid:
                    return gid, gurl
    except Exception:
        pass
    return None


def cloud_status():
    with CLOUD_LOCK:
        cfg = _load_cloud_cfg()
        has_token = bool(cfg.get("token"))
        return {
            "configured": has_token,
            "hasToken": has_token,
            "tokenMasked": _mask_token(cfg.get("token", "")) if has_token else "",
            "username": cfg.get("username", ""),
            "gistId": cfg.get("gistId", ""),
            "gistUrl": cfg.get("gistUrl", ""),
            "autoSync": bool(cfg.get("autoSync", True)),
            "lastSyncAt": cfg.get("lastSyncAt", ""),
            "lastSyncSummary": cfg.get("lastSyncSummary", ""),
        }


def cloud_save_config(payload: dict):
    with CLOUD_LOCK:
        cfg = _load_cloud_cfg()
        raw_token = payload.get("token")
        token = str(raw_token).strip() if raw_token and str(raw_token).strip() else cfg.get("token", "")
        if not token:
            raise ValueError("請輸入 GitHub Personal Access Token（需勾選 gist 權限）。")
        if "autoSync" in payload and isinstance(payload["autoSync"], bool):
            cfg["autoSync"] = payload["autoSync"]
        if "gistId" in payload and payload["gistId"] is not None:
            gid = str(payload["gistId"]).strip()
            if "/" in gid:
                gid = gid.rstrip("/").split("/")[-1]
            cfg["gistId"] = gid
            if not gid:
                cfg["gistUrl"] = ""

        status, headers, raw = _gh_request("GET", "https://api.github.com/user", token)
        _gh_ensure_ok(status, raw)
        user_obj = json.loads(raw) if raw else {}
        username = str(user_obj.get("login", ""))
        scopes = ""
        for k, v in headers.items():
            if k.lower() == "x-oauth-scopes":
                scopes = str(v)
                break
        if scopes and "gist" not in scopes.lower():
            raise ValueError("此 Token 未勾選 gist 權限！請重新建立並勾選「gist」權限。")

        cfg["token"] = token
        cfg["username"] = username
        if not cfg.get("gistId"):
            found = _find_existing_gist(token)
            if found:
                cfg["gistId"], cfg["gistUrl"] = found
        elif not cfg.get("gistUrl"):
            cfg["gistUrl"] = f"https://gist.github.com/{username}/{cfg['gistId']}"

        _save_cloud_cfg(cfg)
        return {
            "configured": True,
            "hasToken": True,
            "tokenMasked": _mask_token(token),
            "username": cfg["username"],
            "scopes": scopes,
            "gistId": cfg["gistId"],
            "gistUrl": cfg["gistUrl"],
            "autoSync": cfg["autoSync"],
            "lastSyncAt": cfg["lastSyncAt"],
            "lastSyncSummary": cfg["lastSyncSummary"],
        }


def cloud_disconnect():
    with CLOUD_LOCK:
        try:
            if os.path.isfile(CLOUD_CONFIG_FILE):
                os.remove(CLOUD_CONFIG_FILE)
        except Exception:
            pass
        return {
            "configured": False,
            "hasToken": False,
            "tokenMasked": "",
            "username": "",
            "gistId": "",
            "gistUrl": "",
            "autoSync": True,
            "lastSyncAt": "",
            "lastSyncSummary": "",
        }


def cloud_pull():
    with CLOUD_LOCK:
        cfg = _load_cloud_cfg()
        token = cfg.get("token", "")
        if not token:
            raise ValueError("尚未設定 GitHub Token，請先連線雲端。")
        if not cfg.get("gistId"):
            found = _find_existing_gist(token)
            if not found:
                return {"found": False, "gistId": "", "gistUrl": "", "updatedAt": "", "backup": None}
            cfg["gistId"], cfg["gistUrl"] = found
            _save_cloud_cfg(cfg)

        status, _, raw = _gh_request("GET", f"https://api.github.com/gists/{quote(cfg['gistId'])}", token)
        if status == 404:
            found = _find_existing_gist(token)
            if not found:
                cfg["gistId"] = ""
                cfg["gistUrl"] = ""
                _save_cloud_cfg(cfg)
                return {"found": False, "gistId": "", "gistUrl": "", "updatedAt": "", "backup": None}
            cfg["gistId"], cfg["gistUrl"] = found
            _save_cloud_cfg(cfg)
            status, _, raw = _gh_request("GET", f"https://api.github.com/gists/{quote(cfg['gistId'])}", token)
        _gh_ensure_ok(status, raw)

        doc = json.loads(raw)
        html_url = str(doc.get("html_url", "") or cfg.get("gistUrl", ""))
        updated_at = str(doc.get("updated_at", ""))
        if html_url:
            cfg["gistUrl"] = html_url
        files = doc.get("files") if isinstance(doc, dict) else None
        f_obj = files.get(GIST_FILE_NAME) if isinstance(files, dict) else None
        content = None
        if isinstance(f_obj, dict):
            if f_obj.get("truncated") and f_obj.get("raw_url"):
                r_st, _, r_raw = _gh_request("GET", str(f_obj["raw_url"]), token)
                _gh_ensure_ok(r_st, r_raw)
                content = r_raw
            else:
                content = f_obj.get("content")
        if not content or not str(content).strip():
            return {"found": False, "gistId": cfg["gistId"], "gistUrl": cfg["gistUrl"], "updatedAt": updated_at, "backup": None}

        backup_obj = json.loads(content)
        cfg["lastSyncAt"] = _utc_now_iso()
        cfg["lastSyncSummary"] = "已從雲端拉取"
        _save_cloud_cfg(cfg)
        return {"found": True, "gistId": cfg["gistId"], "gistUrl": cfg["gistUrl"], "updatedAt": updated_at, "backup": backup_obj}


def cloud_push(content_json: str):
    with CLOUD_LOCK:
        cfg = _load_cloud_cfg()
        token = cfg.get("token", "")
        if not token:
            raise ValueError("尚未設定 GitHub Token，請先連線雲端。")
        if not cfg.get("gistId"):
            found = _find_existing_gist(token)
            if found:
                cfg["gistId"], cfg["gistUrl"] = found

        files_payload = {GIST_FILE_NAME: {"content": content_json if (content_json and content_json.strip()) else "{}"}}
        if cfg.get("gistId"):
            status, _, raw = _gh_request(
                "PATCH",
                f"https://api.github.com/gists/{quote(cfg['gistId'])}",
                token,
                {"description": GIST_DESCRIPTION, "files": files_payload},
            )
            if status == 404:
                status, _, raw = _gh_request(
                    "POST",
                    "https://api.github.com/gists",
                    token,
                    {"description": GIST_DESCRIPTION, "public": False, "files": files_payload},
                )
        else:
            status, _, raw = _gh_request(
                "POST",
                "https://api.github.com/gists",
                token,
                {"description": GIST_DESCRIPTION, "public": False, "files": files_payload},
            )
        _gh_ensure_ok(status, raw)
        doc = json.loads(raw)
        cfg["gistId"] = str(doc.get("id", cfg.get("gistId", "")))
        cfg["gistUrl"] = str(doc.get("html_url", cfg.get("gistUrl", "")))
        updated_at = str(doc.get("updated_at", ""))
        cfg["lastSyncAt"] = _utc_now_iso()
        cfg["lastSyncSummary"] = "已同步至雲端"
        _save_cloud_cfg(cfg)
        return {"pushed": True, "gistId": cfg["gistId"], "gistUrl": cfg["gistUrl"], "updatedAt": updated_at, "lastSyncAt": cfg["lastSyncAt"]}

def find_compiler(names):
    for n in names:
        p = shutil.which(n)
        if p:
            return p
    for base in ("/opt/homebrew/bin", "/usr/local/bin", "/usr/bin"):
        for n in names:
            cand = os.path.join(base, n)
            if os.path.isfile(cand) and os.access(cand, os.X_OK):
                return cand
    return None

def get_version(exe):
    if not exe:
        return None
    try:
        r = subprocess.run([exe, "--version"], capture_output=True, text=True, timeout=5)
        line = (r.stdout or r.stderr or "").splitlines()
        return line[0].strip() if line else None
    except Exception:
        return None

def relaxed_norm(s: str) -> str:
    s = (s or "").replace("\r\n", "\n").replace("\r", "\n")
    return "\n".join(line.rstrip(" \t") for line in s.split("\n")).rstrip("\n")

def compare_outputs(actual: str, expected: str):
    a_norm = relaxed_norm(actual)
    e_norm = relaxed_norm(expected)
    if a_norm == e_norm:
        return ("AC", "")
    if a_norm.split() == e_norm.split():
        return ("PE", "PE：輸出數值完全正確，但空白／換行格式不符！")
    return ("WA", "")

def select_compiler(language: str):
    lang = (language or "").strip().lower()
    if lang in ("cpp_gpp", "g++"):
        g = find_compiler(["g++"])
        if g:
            return g
    c = find_compiler(["clang++", "g++"])
    if c:
        return c
    return None

def judge_cases(language: str, code: str, cases: list, time_limit_sec: float = 2.0):
    if not (code or "").strip():
        return {"verdict": "CE", "score": 0, "passed": 0, "total": len(cases), "compile_error": "程式碼不可為空。", "total_time_ms": 0, "cases": []}
    cc = select_compiler(language)
    if not cc:
        return {"verdict": "CE", "score": 0, "passed": 0, "total": len(cases), "compile_error": "找不到 C++ 編譯器 (clang++ / g++)，請在終端機執行：xcode-select --install", "total_time_ms": 0, "cases": []}

    workdir = tempfile.mkdtemp(prefix="cpplearn_mac_")
    try:
        src = os.path.join(workdir, "main.cpp")
        exe = os.path.join(workdir, "main")
        with open(src, "w", encoding="utf-8", newline="\n") as f:
            f.write((code or "").replace("\r\n", "\n"))
        comp = subprocess.run([cc, "-std=c++17", "-O2", src, "-o", exe], cwd=workdir, capture_output=True, text=True, timeout=20)
        if comp.returncode != 0:
            msg = (comp.stderr or comp.stdout or "編譯失敗").strip()
            return {"verdict": "CE", "score": 0, "passed": 0, "total": len(cases), "compile_error": msg, "total_time_ms": 0, "cases": []}

        results = []
        passed = 0
        total_ms = 0.0
        overall = "AC"
        tl = max(0.2, float(time_limit_sec or 2.0))

        for idx, tc in enumerate(cases):
            inp = tc.get("input", "")
            exp = tc.get("output", "")
            t0 = time.perf_counter()
            try:
                run = subprocess.run([exe], input=inp, cwd=workdir, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=tl)
                ms = round((time.perf_counter() - t0) * 1000, 2)
                total_ms += ms
                if run.returncode != 0:
                    status = "RE"
                    msg = (run.stderr or f"Exit code {run.returncode}").strip()
                    actual = run.stdout or ""
                    stderr = msg
                else:
                    status, msg = compare_outputs(run.stdout or "", exp)
                    if status == "AC":
                        passed += 1
                    actual = run.stdout or ""
                    stderr = (run.stderr or "").strip()
            except subprocess.TimeoutExpired as exc:
                ms = round((time.perf_counter() - t0) * 1000, 2)
                total_ms += ms
                status = "TLE"
                msg = f"超過時間限制 ({tl:.1f}s)"
                actual = (exc.stdout or b"").decode("utf-8", errors="replace") if isinstance(exc.stdout, bytes) else (exc.stdout or "")
                stderr = msg

            if status != "AC" and overall == "AC":
                overall = status
            elif status not in ("AC", "PE") and overall == "PE":
                overall = status

            results.append({
                "index": idx + 1,
                "is_sample": bool(tc.get("is_sample", False)),
                "status": status,
                "message": msg,
                "time_ms": ms,
                "input": inp,
                "expected": exp,
                "actual": actual,
                "stderr": stderr,
            })

        total = len(cases)
        return {
            "verdict": overall,
            "score": int(round(passed * 100.0 / total)) if total > 0 else 0,
            "passed": passed,
            "total": total,
            "compile_error": "",
            "total_time_ms": round(total_ms, 2),
            "cases": results,
        }
    finally:
        shutil.rmtree(workdir, ignore_errors=True)

def run_custom(language: str, code: str, stdin_text: str):
    r = judge_cases(language, code, [{"input": stdin_text or "", "output": ""}], 2.0)
    if r["verdict"] == "CE":
        return {"status": "CE", "compile_error": r["compile_error"], "stdout": "", "stderr": "", "time_ms": 0}
    c0 = r["cases"][0]
    st = c0["status"] if c0["status"] in ("RE", "TLE") else "OK"
    return {"status": st, "compile_error": "", "stdout": c0["actual"], "stderr": c0["stderr"], "time_ms": c0["time_ms"]}

def save_export_file(filename: str, content: str):
    safe_name = os.path.basename(filename or "amber-cpp-backup.json")
    if not safe_name.endswith(".json"):
        safe_name += ".json"
    dl_dir = os.path.join(os.path.expanduser("~"), "Downloads")
    os.makedirs(dl_dir, exist_ok=True)
    target = os.path.join(dl_dir, safe_name)
    stem, ext = os.path.splitext(safe_name)
    n = 1
    while os.path.exists(target):
        target = os.path.join(dl_dir, f"{stem}-{n}{ext}")
        n += 1
    with open(target, "w", encoding="utf-8") as f:
        f.write(content or "{}")
    return {"saved": True, "cancelled": False, "path": target}

class Handler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        return

    def _send_json(self, raw_bytes: bytes, status: int = 200):
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw_bytes)))
        self.end_headers()
        self.wfile.write(raw_bytes)

    def do_POST(self):
        if not self.path.startswith("/api/"):
            self.send_error(404)
            return
        action = unquote(self.path[5:].split("?", 1)[0])
        length = int(self.headers.get("Content-Length", "0"))
        body = self.rfile.read(length).decode("utf-8") if length > 0 else "{}"
        try:
            payload = json.loads(body) if body else {}
            if action == "curriculum":
                self._send_json(f'{{"ok":true,"data":{CURRICULUM_RAW}}}'.encode("utf-8"))
                return
            if action == "health":
                clang = find_compiler(["clang++"])
                gpp = find_compiler(["g++"])
                data = {
                    "platform": "macos",
                    "cpp_available": bool(clang or gpp),
                    "clang_available": bool(clang),
                    "clang_version": get_version(clang),
                    "gpp_available": bool(gpp),
                    "gpp_version": get_version(gpp),
                    "msvc_available": False,
                    "problem_count": len(PROBLEMS),
                }
            elif action == "problems":
                summaries = []
                for p in PROBLEMS:
                    summaries.append({
                        "id": p["id"],
                        "unit": p.get("unit", ""),
                        "course_unit_id": p.get("course_unit_id", ""),
                        "title": p["title"],
                        "difficulty": p.get("difficulty", "基礎"),
                        "tags": p.get("tags", []),
                        "preferred_compiler": "cpp_clang",
                        "time_limit_sec": p.get("time_limit_sec", 2.0),
                        "testcase_count": len(p.get("testcases", [])),
                    })
                data = {"problems": summaries}
            elif action == "problem_detail":
                pid = str(payload.get("id", "")).upper()
                p = PROBLEMS_MAP.get(pid)
                if not p:
                    raise ValueError(f"找不到題目 {pid}")
                data = dict(p)
                data["preferred_compiler"] = "cpp_clang"
                data["testcase_count"] = len(p.get("testcases", []))
            elif action == "submit":
                pid = str(payload.get("problem_id", "")).upper()
                p = PROBLEMS_MAP.get(pid)
                if not p:
                    raise ValueError(f"找不到題目 {pid}")
                data = judge_cases(payload.get("language", "cpp_clang"), payload.get("code", ""), p.get("testcases", []), p.get("time_limit_sec", 2.0))
            elif action == "judge_mini":
                data = judge_cases(payload.get("language", "cpp_clang"), payload.get("code", ""), payload.get("cases", []), 2.0)
            elif action == "run":
                data = run_custom(payload.get("language", "cpp_clang"), payload.get("code", ""), payload.get("stdin", ""))
            elif action == "load_progress":
                if os.path.isfile(PROGRESS_FILE):
                    with open(PROGRESS_FILE, "r", encoding="utf-8") as f:
                        data = json.load(f)
                else:
                    data = None
            elif action == "save_progress":
                with open(PROGRESS_FILE, "w", encoding="utf-8") as f:
                    json.dump(payload.get("progress", {}), f, ensure_ascii=False)
                data = {"saved": True}
            elif action == "export_backup":
                data = save_export_file(payload.get("filename", "amber-cpp-backup.json"), payload.get("content", "{}"))
            elif action == "cloud_status":
                data = cloud_status()
            elif action == "cloud_save_config":
                data = cloud_save_config(payload)
            elif action == "cloud_disconnect":
                data = cloud_disconnect()
            elif action == "cloud_pull":
                data = cloud_pull()
            elif action == "cloud_push":
                data = cloud_push(str(payload.get("content", "{}")))
            elif action == "content_status":
                data = content_status()
            elif action == "content_check_update":
                data = content_check_update(bool(payload.get("force", False)))
            elif action == "content_reset_cache":
                data = content_reset_cache()
            elif action == "app_check_update":
                data = {
                    "supported": False,
                    "platform": "macos",
                    "currentVersion": APP_VERSION,
                    "latestVersion": "",
                    "hasUpdate": False,
                    "releaseUrl": f"https://github.com/{REMOTE_REPO}/releases/latest",
                    "message": "macOS 請至 GitHub Releases 下載新版 .app（題庫與介面支援自動熱更新）",
                }
            elif action == "app_install_update":
                raise ValueError("一鍵覆蓋重啟目前僅支援 Windows 版，macOS 請使用 GitHub Releases 下載新版 .app。")
            elif action == "open_url":
                url = str(payload.get("url", ""))
                if url.startswith(("https://", "http://")):
                    webbrowser.open(url)
                    data = {"opened": True}
                else:
                    data = {"opened": False}
            elif action == "set_theme":
                data = {"theme": payload.get("theme", "dark")}
            else:
                raise ValueError(f"未知的動作: {action}")
            self._send_json(json.dumps({"ok": True, "data": data}, ensure_ascii=False).encode("utf-8"))
        except Exception as exc:
            self._send_json(json.dumps({"ok": False, "error": str(exc)}, ensure_ascii=False).encode("utf-8"), status=500)

    def do_GET(self):
        rel = unquote(self.path.split("?", 1)[0])
        if rel == "/":
            rel = "/index.html"
        active_static = _get_active_static_dir()
        full = os.path.realpath(os.path.join(active_static, rel.lstrip("/")))
        if not full.startswith(os.path.realpath(active_static)) or not os.path.isfile(full):
            full = os.path.realpath(os.path.join(STATIC_DIR, rel.lstrip("/")))
            if not full.startswith(os.path.realpath(STATIC_DIR)) or not os.path.isfile(full):
                self.send_error(404)
                return
        ctype, _ = mimetypes.guess_type(full)
        if full.endswith(".js"):
            ctype = "application/javascript; charset=utf-8"
        elif full.endswith(".css"):
            ctype = "text/css; charset=utf-8"
        elif full.endswith(".html"):
            ctype = "text/html; charset=utf-8"
        elif full.endswith(".svg"):
            ctype = "image/svg+xml"
        with open(full, "rb") as f:
            raw = f.read()
        self.send_response(200)
        self.send_header("Content-Type", ctype or "application/octet-stream")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=0)
    parser.add_argument("--open-browser", action="store_true")
    args = parser.parse_args()

    httpd = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    port = httpd.server_address[1]
    url = f"http://127.0.0.1:{port}"
    print(url, flush=True)
    if args.open_browser:
        webbrowser.open(url + "/index.html")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()

if __name__ == "__main__":
    main()
