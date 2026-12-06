#!/usr/bin/env python3
"""
Source RCON TCP client, L4D2 status/ondemand parsers, local server auto-detection,
real-time local log tailer, and DPAPI-encrypted profile storage.

Zero external dependencies (Python stdlib + common_io.py).
"""

from __future__ import annotations

from datetime import datetime
import os
from pathlib import Path
import re
import socket
import struct
import threading
import time
from typing import Callable, Dict, List, Optional, Tuple
import uuid

from common_io import (
    atomic_write_json,
    atomic_write_text,
    decode_text_bytes,
    dpapi_protect_b64,
    dpapi_unprotect_b64,
    safe_load_json,
)

TOOLS_DIR = Path(__file__).resolve().parent
RCON_CONFIG_PATH = TOOLS_DIR / "rcon_config.json"

# Valve Source RCON packet types
SERVERDATA_RESPONSE_VALUE = 0
SERVERDATA_EXECCOMMAND = 2
SERVERDATA_AUTH_RESPONSE = 2
SERVERDATA_AUTH = 3

MAX_OUTBOUND_BODY_BYTES = 4000
MAX_PACKET_SIZE = 65536
MAX_RESPONSE_BYTES = 2 * 1024 * 1024  # 2 MiB hard safety cap
MAX_HISTORY_LEN = 50

# Built-in L4D2 Official Campaigns (first chapters)
OFFICIAL_L4D2_CAMPAIGNS: List[dict] = [
    {"key": "c1", "display": "死亡中心 (Dead Center)", "first_map": "c1m1_hotel", "chapters": [
        {"map": "c1m1_hotel", "display": "1: 旅馆 (Hotel)"},
        {"map": "c1m2_streets", "display": "2: 街道 (Streets)"},
        {"map": "c1m3_mall", "display": "3: 购物中心 (Mall)"},
        {"map": "c1m4_atrium", "display": "4: 中厅 (Atrium)"},
    ]},
    {"key": "c2", "display": "黑色狂欢节 (Dark Carnival)", "first_map": "c2m1_highway", "chapters": [
        {"map": "c2m1_highway", "display": "1: 高速公路 (Highway)"},
        {"map": "c2m2_fairgrounds", "display": "2: 游乐场 (Fairgrounds)"},
        {"map": "c2m3_coaster", "display": "3: 过山车 (Coaster)"},
        {"map": "c2m4_barns", "display": "4: 谷仓 (Barns)"},
        {"map": "c2m5_concert", "display": "5: 音乐会 (Concert)"},
    ]},
    {"key": "c3", "display": "沼泽激战 (Swamp Fever)", "first_map": "c3m1_plankcountry", "chapters": [
        {"map": "c3m1_plankcountry", "display": "1: 乡村 (Plank Country)"},
        {"map": "c3m2_swamp", "display": "2: 沼泽 (Swamp)"},
        {"map": "c3m3_shantytown", "display": "3: 贫民窟 (Shanty Town)"},
        {"map": "c3m4_plantation", "display": "4: 种植园 (Plantation)"},
    ]},
    {"key": "c4", "display": "暴风骤雨 (Hard Rain)", "first_map": "c4m1_milltown_a", "chapters": [
        {"map": "c4m1_milltown_a", "display": "1: 密尔城 (Milltown)"},
        {"map": "c4m2_sugarmill_a", "display": "2: 糖厂 (Sugar Mill)"},
        {"map": "c4m3_sugarmill_b", "display": "3: 逃离糖厂 (Mill Escape)"},
        {"map": "c4m4_milltown_b", "display": "4: 重返小镇 (Return to Town)"},
        {"map": "c4m5_milltown_escape", "display": "5: 小镇逃生 (Town Escape)"},
    ]},
    {"key": "c5", "display": "教区 (The Parish)", "first_map": "c5m1_waterfront", "chapters": [
        {"map": "c5m1_waterfront", "display": "1: 码头 (Waterfront)"},
        {"map": "c5m2_park", "display": "2: 公园 (Park)"},
        {"map": "c5m3_cemetery", "display": "3: 墓地 (Cemetery)"},
        {"map": "c5m4_quarter", "display": "4: 特区 (Quarter)"},
        {"map": "c5m5_bridge", "display": "5: 大桥 (Bridge)"},
    ]},
    {"key": "c6", "display": "短暂时刻 (The Passing)", "first_map": "c6m1_riverbank", "chapters": [
        {"map": "c6m1_riverbank", "display": "1: 河畔 (Riverbank)"},
        {"map": "c6m2_bedlam", "display": "2: 地下 (Underground)"},
        {"map": "c6m3_port", "display": "3: 港口 (Port)"},
    ]},
    {"key": "c7", "display": "牺牲 (The Sacrifice)", "first_map": "c7m1_docks", "chapters": [
        {"map": "c7m1_docks", "display": "1: 码头 (Docks)"},
        {"map": "c7m2_barge", "display": "2: 驳船 (Barge)"},
        {"map": "c7m3_port", "display": "3: 港口 (Port)"},
    ]},
    {"key": "c8", "display": "毫不留情 (No Mercy)", "first_map": "c8m1_apartment", "chapters": [
        {"map": "c8m1_apartment", "display": "1: 公寓 (Apartments)"},
        {"map": "c8m2_subway", "display": "2: 地铁 (Subway)"},
        {"map": "c8m3_sewers", "display": "3: 下水道 (Sewer)"},
        {"map": "c8m4_interior", "display": "4: 医院 (Hospital)"},
        {"map": "c8m5_rooftop", "display": "5: 屋顶 (Rooftop)"},
    ]},
    {"key": "c9", "display": "坠机险途 (Crash Course)", "first_map": "c9m1_alleys", "chapters": [
        {"map": "c9m1_alleys", "display": "1: 小巷 (The Alleys)"},
        {"map": "c9m2_lots", "display": "2: 卡车停车场 (The Truck Depot)"},
    ]},
    {"key": "c10", "display": "死亡丧钟 (Death Toll)", "first_map": "c10m1_caves", "chapters": [
        {"map": "c10m1_caves", "display": "1: 收费公路 (The Turnpike)"},
        {"map": "c10m2_drainage", "display": "2: 排水沟 (The Drains)"},
        {"map": "c10m3_ranchhouse", "display": "3: 教堂 (The Church)"},
        {"map": "c10m4_mainstreet", "display": "4: 小镇 (The Town)"},
        {"map": "c10m5_houseboat", "display": "5: 船屋 (Boathouse)"},
    ]},
    {"key": "c11", "display": "静寂时分 (Dead Air)", "first_map": "c11m1_greenhouse", "chapters": [
        {"map": "c11m1_greenhouse", "display": "1: 温室 (The Greenhouse)"},
        {"map": "c11m2_offices", "display": "2: 起重机 (The Crane)"},
        {"map": "c11m3_garage", "display": "3: 建筑工地 (Construction Site)"},
        {"map": "c11m4_terminal", "display": "4: 航站楼 (The Terminal)"},
        {"map": "c11m5_runway", "display": "5: 跑道 (Runway)"},
    ]},
    {"key": "c12", "display": "血腥收获 (Blood Harvest)", "first_map": "c12m1_hilltop", "chapters": [
        {"map": "c12m1_hilltop", "display": "1: 森林 (The Woods)"},
        {"map": "c12m2_traintunnel", "display": "2: 隧道 (The Tunnel)"},
        {"map": "c12m3_bridge", "display": "3: 大桥 (The Bridge)"},
        {"map": "c12m4_barn", "display": "4: 火车站 (The Train Station)"},
        {"map": "c12m5_cornfield", "display": "5: 农舍 (Farmhouse)"},
    ]},
    {"key": "c13", "display": "刺骨寒溪 (Cold Stream)", "first_map": "c13m1_alpinecreek", "chapters": [
        {"map": "c13m1_alpinecreek", "display": "1: 高山溪流 (Alpine Creek)"},
        {"map": "c13m2_southpinestream", "display": "2: 南松溪 (South Pine Stream)"},
        {"map": "c13m3_memorialbridge", "display": "3: 纪念大桥 (Memorial Bridge)"},
        {"map": "c13m4_cutthroatcreek", "display": "4: 残酷溪 (Cut-throat Creek)"},
    ]},
    {"key": "c14", "display": "临死一搏 (The Last Stand)", "first_map": "c14m1_junkyard", "chapters": [
        {"map": "c14m1_junkyard", "display": "1: 废品场 (The Junkyard)"},
        {"map": "c14m2_lighthouse", "display": "2: 灯塔 (The Lighthouse)"},
    ]},
]


class RconError(Exception):
    """Base error for Source RCON operations."""


class RconAuthError(RconError):
    """Raised when RCON password is rejected (id == -1). Never auto-retry."""


class RconConnectionError(RconError):
    """Raised on TCP connect/disconnect/framing failure."""


class RconTimeoutError(RconError):
    """Raised when a socket operation times out."""


def parse_host_port(server_addr: str, default_port: int = 27015) -> Tuple[str, int]:
    """Parse IPv4, hostname, or [IPv6]:port into (host, port)."""
    raw = str(server_addr or "").strip()
    if not raw:
        raise ValueError("Empty server address")
    if raw.startswith("["):
        end_br = raw.find("]")
        if end_br == -1:
            raise ValueError("Invalid IPv6 address")
        host = raw[1:end_br].strip()
        rest = raw[end_br + 1 :].strip()
        port = default_port
        if rest:
            if not rest.startswith(":"):
                raise ValueError("Invalid port syntax")
            port = int(rest[1:].strip())
    elif raw.count(":") == 1:
        h, p = raw.split(":", 1)
        host = h.strip()
        port = int(p.strip())
    elif ":" in raw:
        host = raw
        port = default_port
    else:
        host = raw
        port = default_port
    if not host or not (1 <= port <= 65535):
        raise ValueError("Invalid host or port")
    return host, port


def format_host_port(host: str, port: int) -> str:
    h = str(host or "").strip()
    if ":" in h and not h.startswith("["):
        return f"[{h}]:{int(port)}"
    return f"{h}:{int(port)}"


def _pack_packet(req_id: int, pkt_type: int, body: str) -> bytes:
    body_bytes = body.encode("utf-8", errors="replace")
    if len(body_bytes) > MAX_OUTBOUND_BODY_BYTES:
        raise RconError(f"Command too long ({len(body_bytes)} bytes, max {MAX_OUTBOUND_BODY_BYTES})")
    payload = struct.pack("<ii", req_id, pkt_type) + body_bytes + b"\x00\x00"
    return struct.pack("<i", len(payload)) + payload


def _recv_exact(sock: socket.socket, n: int) -> bytes:
    buf = bytearray()
    while len(buf) < n:
        try:
            chunk = sock.recv(n - len(buf))
        except socket.timeout as exc:
            raise RconTimeoutError("RCON socket read timed out") from exc
        except OSError as exc:
            raise RconConnectionError(f"RCON socket read error: {exc}") from exc
        if not chunk:
            raise RconConnectionError("RCON connection closed by server")
        buf.extend(chunk)
    return bytes(buf)


def _read_packet(sock: socket.socket) -> Tuple[int, int, bytes]:
    raw_size = _recv_exact(sock, 4)
    (size,) = struct.unpack("<i", raw_size)
    if size < 10 or size > MAX_PACKET_SIZE:
        raise RconConnectionError(f"Invalid RCON packet size: {size}")
    payload = _recv_exact(sock, size)
    req_id, pkt_type = struct.unpack("<ii", payload[:8])
    body = payload[8:-2]
    return req_id, pkt_type, body


class SourceRconClient:
    """
    Thread-safe Valve Source RCON TCP client with multi-packet sentinel reassembly
    and strict anti-ban protection (zero retries on RconAuthError).
    """

    def __init__(self) -> None:
        self._lock = threading.RLock()
        self._sock: Optional[socket.socket] = None
        self._req_seq: int = 1
        self._authenticated: bool = False
        self._host: str = ""
        self._port: int = 0
        self._password: str = ""
        self._timeout: float = 5.0
        self._profile_id: str = ""
        self._connected_at: float = 0.0

    def _next_id(self) -> int:
        self._req_seq += 1
        if self._req_seq > 0x7FFF0000:
            self._req_seq = 10
        return self._req_seq

    def _close_sock_unlocked(self) -> None:
        s = self._sock
        self._sock = None
        if s is not None:
            try:
                s.shutdown(socket.SHUT_RDWR)
            except OSError:
                pass
            try:
                s.close()
            except OSError:
                pass

    @property
    def is_connected(self) -> bool:
        with self._lock:
            return self._sock is not None and self._authenticated

    def get_state_snapshot(self) -> dict:
        with self._lock:
            return {
                "connected": self._sock is not None and self._authenticated,
                "host": self._host,
                "port": self._port,
                "address": format_host_port(self._host, self._port) if self._host and self._port else "",
                "profile_id": self._profile_id,
                "connected_at": self._connected_at,
            }

    def connect(
        self,
        host: str,
        port: int,
        password: str,
        *,
        timeout: float = 5.0,
        profile_id: str = "",
    ) -> dict:
        if not host or not (1 <= int(port) <= 65535):
            raise ValueError("Invalid host or port")
        if password is None or str(password) == "":
            raise RconAuthError("RCON password cannot be empty")
        if any(ch in str(password) for ch in ("\x00", "\r", "\n")):
            raise ValueError("RCON password contains invalid control characters")

        with self._lock:
            self._close_sock_unlocked()
            self._authenticated = False
            self._host = str(host).strip()
            self._port = int(port)
            self._password = str(password)
            self._timeout = max(1.0, min(30.0, float(timeout)))
            self._profile_id = str(profile_id or "")
            self._open_and_auth_unlocked()
            self._connected_at = time.time()
            return self.get_state_snapshot()

    def _open_and_auth_unlocked(self) -> None:
        try:
            sock = socket.create_connection((self._host, self._port), timeout=self._timeout)
        except socket.timeout as exc:
            raise RconTimeoutError(f"TCP connect timed out ({self._host}:{self._port})") from exc
        except OSError as exc:
            raise RconConnectionError(f"TCP connect failed ({self._host}:{self._port}): {exc}") from exc

        try:
            sock.settimeout(self._timeout)
            try:
                sock.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
            except OSError:
                pass

            auth_id = self._next_id()
            sock.sendall(_pack_packet(auth_id, SERVERDATA_AUTH, self._password))

            # SRCDS normally replies with an empty SERVERDATA_RESPONSE_VALUE (0)
            # followed by SERVERDATA_AUTH_RESPONSE (2) carrying auth_id or -1.
            authed = False
            for _ in range(16):
                resp_id, pkt_type, _body = _read_packet(sock)
                if pkt_type == SERVERDATA_AUTH_RESPONSE:
                    if resp_id == -1:
                        # CRITICAL: never auto-retry on wrong password (prevents sv_rcon_banpenalty IP ban)
                        self._password = ""
                        self._authenticated = False
                        raise RconAuthError("RCON authentication failed (wrong password or rcon_password empty on server)")
                    if resp_id == auth_id:
                        authed = True
                        break
            if not authed:
                raise RconConnectionError("Server did not return a valid RCON auth response")

            self._sock = sock
            self._authenticated = True
        except Exception:
            try:
                sock.close()
            except OSError:
                pass
            self._sock = None
            self._authenticated = False
            raise

    def disconnect(self) -> dict:
        with self._lock:
            self._close_sock_unlocked()
            self._authenticated = False
            self._password = ""
            self._connected_at = 0.0
            return self.get_state_snapshot()

    def execute(self, command: str, *, allow_reconnect: bool = True) -> str:
        cmd = str(command or "").strip()
        if not cmd:
            return ""
        if any(ch in cmd for ch in ("\r", "\n", "\x00")):
            raise ValueError("Command cannot contain newline or NUL characters")

        with self._lock:
            if self._sock is None or not self._authenticated:
                if allow_reconnect and self._authenticated and self._host and self._port and self._password:
                    self._open_and_auth_unlocked()
                else:
                    raise RconConnectionError("Not connected to RCON server")

            try:
                return self._execute_once_unlocked(cmd)
            except (RconConnectionError, BrokenPipeError, ConnectionResetError, OSError) as exc:
                self._close_sock_unlocked()
                if allow_reconnect and self._authenticated and self._host and self._port and self._password:
                    # One transparent reconnect for dropped connections (e.g. map change / restart)
                    self._open_and_auth_unlocked()
                    return self._execute_once_unlocked(cmd)
                self._authenticated = False
                raise RconConnectionError(str(exc)) from exc

    def _execute_once_unlocked(self, cmd: str) -> str:
        sock = self._sock
        if sock is None:
            raise RconConnectionError("Not connected")

        req_id = self._next_id()
        sentinel_id = self._next_id()
        try:
            sock.sendall(
                _pack_packet(req_id, SERVERDATA_EXECCOMMAND, cmd)
                + _pack_packet(sentinel_id, SERVERDATA_RESPONSE_VALUE, "")
            )
        except socket.timeout as exc:
            raise RconTimeoutError("RCON send timed out") from exc
        except OSError as exc:
            raise RconConnectionError(f"RCON send failed: {exc}") from exc

        chunks: List[bytes] = []
        total_bytes = 0
        ignored = 0

        while True:
            try:
                resp_id, pkt_type, body = _read_packet(sock)
            except RconTimeoutError:
                if chunks:
                    break
                raise

            if resp_id == sentinel_id:
                break
            if resp_id == req_id and pkt_type == SERVERDATA_RESPONSE_VALUE:
                if body:
                    total_bytes += len(body)
                    if total_bytes > MAX_RESPONSE_BYTES:
                        raise RconError(f"RCON response exceeded {MAX_RESPONSE_BYTES} byte limit")
                    chunks.append(body)
            else:
                # Drain stale trailing marker packets (e.g., 0x00010000 from prior sentinel)
                ignored += 1
                if ignored > 64:
                    break

        raw_out = b"".join(chunks)
        return decode_text_bytes(raw_out) if raw_out else ""


# =============================================================================
# L4D2 Status & On-Demand Status Parsers
# =============================================================================

_STATUS_HUMAN_RE = re.compile(
    r'^#\s*(\d+)\s+(?:\d+\s+)?"([^"]*)"\s+(STEAM_[0-9:]+|\[U:[^\]]+\])\s+(\S+)\s+(\d+)\s+(\d+)\s+(\S+)(?:\s+(\d+))?(?:\s+(\S+))?'
)
_STATUS_BOT_RE = re.compile(
    r'^#\s*(\d+)\s+(?:\d+\s+)?"([^"]*)"\s+BOT(?:\s+(\S+))?'
)
_STATUS_FALLBACK_RE = re.compile(
    r'^#\s*(\d+)\s+(?:\d+\s+)?"([^"]*)"\s+(.+)$'
)


def parse_l4d2_status(text: str) -> dict:
    """Parse L4D2 `status` RCON output into structured metadata & player list."""
    hostname = ""
    version = ""
    address = ""
    cur_map = ""
    humans = 0
    bots = 0
    max_players = 0
    players: List[dict] = []

    for raw_line in (text or "").splitlines():
        line = raw_line.strip()
        if not line:
            continue

        if not hostname and line.lower().startswith("hostname:"):
            hostname = line.split(":", 1)[1].strip()
            continue
        if not version and re.match(r"^version\s*:", line, re.I):
            version = line.split(":", 1)[1].strip()
            continue
        if not address and re.match(r"^udp/ip\s*:", line, re.I):
            address = line.split(":", 1)[1].strip()
            continue
        if not cur_map and re.match(r"^map\s*:", line, re.I):
            rest = line.split(":", 1)[1].strip()
            cur_map = rest.split()[0] if rest else ""
            continue
        if re.match(r"^players\s*:", line, re.I):
            m = re.search(r"(\d+)\s+humans?,\s*(\d+)\s+bots?\s*\((\d+)\s+max\)", line, re.I)
            if m:
                humans = int(m.group(1))
                bots = int(m.group(2))
                max_players = int(m.group(3))
            else:
                m2 = re.search(r"(\d+)\s*\((\d+)\s+max\)", line, re.I)
                if m2:
                    humans = int(m2.group(1))
                    max_players = int(m2.group(2))
            continue

        if line.startswith("#") and not line.lower().startswith("# userid") and not line.lower().startswith("#end"):
            mh = _STATUS_HUMAN_RE.match(line)
            if mh:
                players.append({
                    "userid": int(mh.group(1)),
                    "name": mh.group(2),
                    "steamid": mh.group(3),
                    "is_bot": False,
                    "connected": mh.group(4),
                    "ping": int(mh.group(5)),
                    "loss": int(mh.group(6)),
                    "state": mh.group(7),
                    "rate": int(mh.group(8)) if mh.group(8) else 0,
                    "adr": mh.group(9) or "",
                })
                continue
            mb = _STATUS_BOT_RE.match(line)
            if mb:
                players.append({
                    "userid": int(mb.group(1)),
                    "name": mb.group(2),
                    "steamid": "BOT",
                    "is_bot": True,
                    "connected": "",
                    "ping": 0,
                    "loss": 0,
                    "state": mb.group(3) or "active",
                    "rate": 0,
                    "adr": "",
                })
                continue
            mf = _STATUS_FALLBACK_RE.match(line)
            if mf:
                tail = mf.group(3).strip()
                is_bot = tail.upper().startswith("BOT")
                players.append({
                    "userid": int(mf.group(1)),
                    "name": mf.group(2),
                    "steamid": "BOT" if is_bot else tail.split()[0],
                    "is_bot": is_bot,
                    "connected": "",
                    "ping": 0,
                    "loss": 0,
                    "state": "active",
                    "rate": 0,
                    "adr": "",
                })

    # Reconcile counts if header omitted them
    if players and humans == 0 and bots == 0:
        humans = sum(1 for p in players if not p["is_bot"])
        bots = sum(1 for p in players if p["is_bot"])

    # Humans first, then bots, sorted by userid
    players.sort(key=lambda p: (1 if p["is_bot"] else 0, p["userid"]))

    return {
        "hostname": hostname,
        "version": version,
        "address": address,
        "map": cur_map,
        "humans": humans,
        "bots": bots,
        "max_players": max_players,
        "players": players,
    }


def parse_ondemand_status(text: str) -> dict:
    """Parse `sm_od_status` output from l4d2_ondemand_maps.smx."""
    raw = str(text or "")
    if "[OnDemandMaps" not in raw and "冷库战役数量" not in raw:
        return {
            "available": False,
            "campaign_count": 0,
            "current_map": "",
            "mounted_key": "",
            "helper_online": False,
            "cold_mode": False,
        }

    camp_cnt = 0
    cur_map = ""
    mounted = ""
    helper_online = False
    cold_mode = False

    m = re.search(r"冷库战役数量:\s*(\d+)", raw)
    if m:
        camp_cnt = int(m.group(1))
    m = re.search(r"当前运行关卡:\s*(\S+)", raw)
    if m:
        cur_map = m.group(1).strip()
    m = re.search(r"当前已挂载冷库:\s*(.+)", raw)
    if m:
        val = m.group(1).strip()
        mounted = "" if val.startswith("(") or "_empty" in val else val
    m = re.search(r"挂载助手状态:\s*(\S+).*?冷库按需模式:\s*(\S+)", raw)
    if m:
        helper_online = m.group(1).strip() == "在线"
        cold_mode = m.group(2).strip() == "已开启"

    return {
        "available": True,
        "campaign_count": camp_cnt,
        "current_map": cur_map,
        "mounted_key": mounted,
        "helper_online": helper_online,
        "cold_mode": cold_mode,
    }


# =============================================================================
# Safe Structured Quick Commands
# =============================================================================

_SAFE_MAP_RE = re.compile(r"^[A-Za-z0-9_.\-]{1,96}$")
_SAFE_PLUGIN_RE = re.compile(r"^[A-Za-z0-9_./\-]{1,128}$")
_SAFE_DIFFICULTIES = {"Easy", "Normal", "Hard", "Impossible"}
_SAFE_PRESET_CMDS = {
    "status": "status",
    "sm_od_status": "sm_od_status",
    "sm_od_reload": "sm_od_reload",
    "sm_od_unload": "sm_od_unload",
    "sm_od_unload_force": "sm_od_unload force",
    "sm_plugins_list": "sm plugins list",
    "exec_server_cfg": "exec server.cfg",
    "reload_od_plugin": "sm plugins reload l4d2_ondemand_maps",
}


def _sanitize_quoted_arg(text: str, max_len: int = 160) -> str:
    cleaned = re.sub(r'[\r\n\x00";]+', " ", str(text or ""))
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned[:max_len]


def build_quick_command(action: str, params: Optional[dict] = None) -> str:
    """Build a validated, injection-safe SRCDS console command from structured UI action."""
    act = str(action or "").strip().lower()
    p = params if isinstance(params, dict) else {}

    if act == "preset":
        key = str(p.get("key") or "").strip()
        if key not in _SAFE_PRESET_CMDS:
            raise ValueError(f"Unknown preset command: {key}")
        return _SAFE_PRESET_CMDS[key]

    if act == "kick":
        uid_s = str(p.get("userid", "")).strip()
        if not uid_s.isdigit():
            raise ValueError("Invalid userid")
        reason = _sanitize_quoted_arg(str(p.get("reason") or ""), 80)
        return f'kickid {uid_s} "{reason}"' if reason else f"kickid {uid_s}"

    if act == "ban":
        uid_s = str(p.get("userid", "")).strip()
        if not uid_s.isdigit():
            raise ValueError("Invalid userid")
        try:
            minutes = int(p.get("minutes", 60))
        except (TypeError, ValueError) as exc:
            raise ValueError("Invalid ban duration") from exc
        if minutes < 0 or minutes > 525600:
            raise ValueError("Ban duration out of range (0..525600)")
        reason = _sanitize_quoted_arg(str(p.get("reason") or "Banned by admin"), 80)
        return f'sm_ban #{uid_s} {minutes} "{reason}"'

    if act == "change_map":
        map_name = str(p.get("map") or "").strip()
        if not _SAFE_MAP_RE.match(map_name):
            raise ValueError(f"Invalid map name: {map_name}")
        use_od = bool(p.get("use_ondemand", True))
        return f"sm_od_map {map_name}" if use_od else f"changelevel {map_name}"

    if act == "reload_plugin":
        plugin = str(p.get("plugin") or "").strip()
        if not _SAFE_PLUGIN_RE.match(plugin) or ".." in plugin:
            raise ValueError(f"Invalid plugin name: {plugin}")
        return f"sm plugins reload {plugin}"

    if act == "say":
        msg = _sanitize_quoted_arg(str(p.get("message") or ""), 200)
        if not msg:
            raise ValueError("Empty broadcast message")
        return f"say {msg}"

    if act == "difficulty":
        level = str(p.get("level") or "").strip()
        if level not in _SAFE_DIFFICULTIES:
            raise ValueError(f"Invalid difficulty: {level}")
        return f"sm_cvar z_difficulty {level}"

    raise ValueError(f"Unsupported quick action: {act}")


# =============================================================================
# Cold & Official Map Catalog Loader
# =============================================================================

def load_cold_campaigns_from_cfg(left4dead2_dir: Optional[Path]) -> List[dict]:
    """Read addons/sourcemod/configs/ondemand_maps.cfg for Console quick map switcher."""
    if not left4dead2_dir:
        return []
    cfg_path = Path(left4dead2_dir) / "addons" / "sourcemod" / "configs" / "ondemand_maps.cfg"
    if not cfg_path.is_file():
        return []
    try:
        import sync_workshop_maps as sync_mod
        text = decode_text_bytes(cfg_path.read_bytes())
        parsed = sync_mod.parse_kv(text)
    except Exception:
        return []

    root = None
    for k, v in parsed:
        if k.lower() == "ondemandmaps" and isinstance(v, list):
            root = v
            break
    if not root:
        return []

    out: List[dict] = []
    for camp_key, camp_body in root:
        if not isinstance(camp_body, list):
            continue
        display = camp_key
        gamemodes = ""
        chapters: List[dict] = []
        for ck, cv in camp_body:
            cl = ck.lower()
            if cl == "display" and isinstance(cv, str):
                display = cv.strip() or camp_key
            elif cl == "gamemodes" and isinstance(cv, str):
                gamemodes = cv.strip()
            elif cl == "chapters" and isinstance(cv, list):
                for _idx, chap_body in cv:
                    if not isinstance(chap_body, list):
                        continue
                    c_map = ""
                    c_disp = ""
                    for mk, mv in chap_body:
                        ml = mk.lower()
                        if ml == "map" and isinstance(mv, str):
                            c_map = mv.strip()
                        elif ml == "display" and isinstance(mv, str):
                            c_disp = mv.strip()
                    if c_map:
                        chapters.append({"map": c_map, "display": c_disp or c_map})
        if chapters:
            out.append({
                "key": camp_key,
                "display": display,
                "gamemodes": gamemodes,
                "first_map": chapters[0]["map"],
                "chapters": chapters,
            })
    out.sort(key=lambda x: x["display"].lower())
    return out


def load_map_catalog(left4dead2_dir: Optional[Path]) -> dict:
    return {
        "cold": load_cold_campaigns_from_cfg(left4dead2_dir),
        "official": OFFICIAL_L4D2_CAMPAIGNS,
    }


# =============================================================================
# Local Server RCON Auto-Detection & server.cfg Helper
# =============================================================================

_RCON_PASS_LINE_RE = re.compile(
    r'^(\s*rcon_password\s+)(?:"([^"]*)"|([^\s/]+))(.*)$',
    re.IGNORECASE,
)


def _strip_cfg_comment(line: str) -> str:
    in_quote = False
    for i, ch in enumerate(line):
        if ch == '"':
            in_quote = not in_quote
        elif not in_quote and ch == "/" and i + 1 < len(line) and line[i + 1] == "/":
            return line[:i]
    return line


def detect_local_server_rcon(left4dead2_dir: Optional[Path]) -> dict:
    """Inspect local server directory, launch .bat, running srcds ports, and server.cfg."""
    result = {
        "ok": False,
        "host": "127.0.0.1",
        "port": 27015,
        "port_source": "default",
        "has_password": False,
        "password": "",
        "server_cfg_exists": False,
        "server_cfg_path": "",
        "sm_log_dir_exists": False,
        "console_log_exists": False,
    }

    l4d2_dir: Optional[Path] = None
    if left4dead2_dir:
        p = Path(left4dead2_dir)
        if p.is_dir():
            l4d2_dir = p

    if l4d2_dir is not None:
        result["ok"] = True
        srv_root = l4d2_dir.parent if l4d2_dir.name.lower() == "left4dead2" else l4d2_dir
        result["sm_log_dir_exists"] = (l4d2_dir / "addons" / "sourcemod" / "logs").is_dir()
        result["console_log_exists"] = (l4d2_dir / "console.log").is_file()

        # 1. Inspect launch scripts (<server_root>/*.bat) for -port and +rcon_password
        bat_candidates: List[Path] = []
        primary_bat = srv_root / "l4d2.bat"
        if primary_bat.is_file():
            bat_candidates.append(primary_bat)
        try:
            for b in sorted(srv_root.glob("*.bat")):
                if b not in bat_candidates:
                    bat_candidates.append(b)
        except OSError:
            pass

        bat_password = ""
        for bat in bat_candidates[:8]:
            try:
                txt = decode_text_bytes(bat.read_bytes())
            except OSError:
                continue
            if "srcds" not in txt.lower():
                continue
            mp = re.search(r"(?:^|\s)[-+](?:host)?port\s+(\d{2,5})(?:\s|$)", txt, re.I)
            if mp:
                cand_port = int(mp.group(1))
                if 1 <= cand_port <= 65535:
                    result["port"] = cand_port
                    result["port_source"] = bat.name
            mr = re.search(r'\+rcon_password\s+(?:"([^"]*)"|([^\s"]+))', txt, re.I)
            if mr:
                bat_password = (mr.group(1) if mr.group(1) is not None else (mr.group(2) or "")).strip()
            if result["port_source"] != "default":
                break

        # 2. Inspect <left4dead2_dir>/cfg/server.cfg for rcon_password
        server_cfg = l4d2_dir / "cfg" / "server.cfg"
        result["server_cfg_path"] = str(server_cfg)
        if server_cfg.is_file():
            result["server_cfg_exists"] = True
            try:
                cfg_text = decode_text_bytes(server_cfg.read_bytes())
                found_pw: Optional[str] = None
                for raw_line in cfg_text.splitlines():
                    code = _strip_cfg_comment(raw_line).strip()
                    if not code:
                        continue
                    m = _RCON_PASS_LINE_RE.match(code)
                    if m:
                        found_pw = m.group(2) if m.group(2) is not None else (m.group(3) or "")
                pw = found_pw if found_pw is not None else bat_password
                if pw:
                    result["has_password"] = True
                    result["password"] = pw
            except OSError:
                pass
        elif bat_password:
            result["has_password"] = True
            result["password"] = bat_password

    # 3. Fallback: probe running srcds UDP/TCP port on local machine
    if result["port_source"] == "default":
        try:
            import client_addon_manager as client_mgr
            ports = client_mgr._probe_local_srcds_ports()
            if ports:
                result["port"] = int(ports[0])
                result["port_source"] = "srcds"
                result["ok"] = True
        except Exception:
            pass

    return result


def set_local_server_rcon_password(left4dead2_dir: Path, new_password: str) -> dict:
    """Safely update rcon_password in <left4dead2_dir>/cfg/server.cfg preserving comments."""
    pw = str(new_password or "").strip()
    if not pw:
        raise ValueError("Password cannot be empty")
    if len(pw) > 64:
        raise ValueError("Password too long (max 64 characters)")
    if any(ch in pw for ch in ('"', "'", ";", "\r", "\n", "\x00")):
        raise ValueError("Password cannot contain quotes, semicolons, or newlines")

    l4d2_dir = Path(left4dead2_dir)
    if not l4d2_dir.is_dir():
        raise FileNotFoundError(f"Server directory not found: {l4d2_dir}")
    cfg_dir = l4d2_dir / "cfg"
    cfg_dir.mkdir(parents=True, exist_ok=True)
    server_cfg = cfg_dir / "server.cfg"

    if server_cfg.is_file():
        raw = server_cfg.read_bytes()
        newline = "\r\n" if b"\r\n" in raw else "\n"
        text = decode_text_bytes(raw)
        lines = text.splitlines()
        last_idx = -1
        for idx, raw_line in enumerate(lines):
            code = _strip_cfg_comment(raw_line).strip()
            if code and _RCON_PASS_LINE_RE.match(code):
                last_idx = idx
        if last_idx >= 0:
            orig = lines[last_idx]
            comment_pos = -1
            in_q = False
            for i, ch in enumerate(orig):
                if ch == '"':
                    in_q = not in_q
                elif not in_q and ch == "/" and i + 1 < len(orig) and orig[i + 1] == "/":
                    comment_pos = i
                    break
            comment_suffix = f"  {orig[comment_pos:]}" if comment_pos >= 0 else ""
            lines[last_idx] = f'rcon_password "{pw}"{comment_suffix}'
        else:
            lines.append(f'rcon_password "{pw}"')
        new_text = newline.join(lines) + newline
        atomic_write_text(server_cfg, new_text, encoding="utf-8", newline="")
    else:
        atomic_write_text(server_cfg, f'rcon_password "{pw}"\r\n', encoding="utf-8", newline="")

    return {"ok": True, "path": str(server_cfg)}


# =============================================================================
# Local Real-Time Log Tailer (SourceMod logs + console.log)
# =============================================================================

class LocalLogTailer:
    """
    Low-overhead background tailer for local server SourceMod logs (L<YYYYMMDD>.log,
    errors_<YYYYMMDD>.log, rolling across midnight) and optional console.log.
    """

    def __init__(self, on_lines: Callable[[List[dict]], None], poll_interval: float = 0.5) -> None:
        self._on_lines = on_lines
        self._poll_interval = max(0.2, float(poll_interval))
        self._lock = threading.Lock()
        self._stop_evt = threading.Event()
        self._thread: Optional[threading.Thread] = None
        self._l4d2_dir: Optional[Path] = None
        self._tail_sm: bool = False
        self._tail_con: bool = False
        self._offsets: Dict[str, int] = {}

    def start(self, l4d2_dir: Path, *, tail_sm: bool = True, tail_con: bool = False) -> None:
        with self._lock:
            self._l4d2_dir = Path(l4d2_dir)
            self._tail_sm = bool(tail_sm)
            self._tail_con = bool(tail_con)
            if not (self._tail_sm or self._tail_con):
                self._stop_unlocked()
                return
            if self._thread is not None and self._thread.is_alive():
                return
            self._offsets.clear()
            self._stop_evt.clear()
            t = threading.Thread(target=self._run_loop, name="rcon_log_tailer", daemon=True)
            self._thread = t
            t.start()

    def update_options(self, l4d2_dir: Optional[Path], *, tail_sm: bool, tail_con: bool) -> None:
        if l4d2_dir and (tail_sm or tail_con):
            self.start(l4d2_dir, tail_sm=tail_sm, tail_con=tail_con)
        else:
            self.stop()

    def stop(self) -> None:
        with self._lock:
            self._stop_unlocked()

    def _stop_unlocked(self) -> None:
        self._stop_evt.set()
        t = self._thread
        self._thread = None
        self._offsets.clear()
        if t is not None and t.is_alive() and t is not threading.current_thread():
            t.join(timeout=1.5)

    def _active_targets(self) -> List[Tuple[str, Path]]:
        with self._lock:
            d = self._l4d2_dir
            t_sm = self._tail_sm
            t_con = self._tail_con
        if d is None or not d.is_dir():
            return []
        targets: List[Tuple[str, Path]] = []
        if t_sm:
            today = datetime.now().strftime("%Y%m%d")
            sm_dir = d / "addons" / "sourcemod" / "logs"
            targets.append(("sm", sm_dir / f"L{today}.log"))
            targets.append(("sm_err", sm_dir / f"errors_{today}.log"))
        if t_con:
            targets.append(("console", d / "console.log"))
        return targets

    def _read_new_lines(self, source: str, path: Path, initial_tail_bytes: int = 8192) -> List[dict]:
        key = f"{source}:{str(path).lower()}"
        if not path.is_file():
            return []
        try:
            st_size = path.stat().st_size
        except OSError:
            return []

        prev = self._offsets.get(key)
        is_initial = prev is None
        if is_initial:
            start_off = max(0, st_size - initial_tail_bytes)
        elif st_size < prev:
            # File truncated / rotated
            start_off = 0
        elif st_size == prev:
            return []
        else:
            start_off = prev

        try:
            with open(path, "rb") as fh:
                fh.seek(start_off)
                raw = fh.read(min(262144, st_size - start_off))
                new_off = fh.tell()
        except OSError:
            return []

        self._offsets[key] = new_off
        if not raw:
            return []

        text = decode_text_bytes(raw)
        lines = text.splitlines()
        if is_initial and start_off > 0 and lines:
            lines = lines[1:]  # drop partial leading line
        if is_initial and len(lines) > 30:
            lines = lines[-30:]

        return [{"source": source, "text": ln} for ln in lines if ln.strip()]

    def _run_loop(self) -> None:
        while not self._stop_evt.is_set():
            batch: List[dict] = []
            for src, p in self._active_targets():
                if self._stop_evt.is_set():
                    break
                batch.extend(self._read_new_lines(src, p))
            if batch:
                try:
                    self._on_lines(batch)
                except Exception:
                    pass
            self._stop_evt.wait(self._poll_interval)


# =============================================================================
# DPAPI-Encrypted Profile & History Store
# =============================================================================

_SENSITIVE_CMD_RE = re.compile(r"^\s*(?:rcon_password|sv_password)\b", re.IGNORECASE)


class RconConfigStore:
    """Persistent store for RCON profiles (DPAPI-encrypted passwords) & command history."""

    def __init__(self, path: Path = RCON_CONFIG_PATH) -> None:
        self._path = Path(path)
        self._lock = threading.Lock()

    def _load_raw_unlocked(self) -> dict:
        data = safe_load_json(self._path, {}, backup_corrupt=True)
        if not isinstance(data, dict):
            data = {}
        if not isinstance(data.get("profiles"), list):
            data["profiles"] = []
        if not isinstance(data.get("history"), list):
            data["history"] = []
        data.setdefault("active_profile_id", "")
        try:
            ar = int(data.get("auto_refresh_sec", 10))
        except (TypeError, ValueError):
            ar = 10
        data["auto_refresh_sec"] = ar if ar in (0, 5, 10, 30) else 10
        return data

    def _save_raw_unlocked(self, data: dict) -> None:
        atomic_write_json(self._path, data, indent=2)

    def get_public_state(self) -> dict:
        with self._lock:
            data = self._load_raw_unlocked()
            pub_profiles = []
            for p in data["profiles"]:
                if not isinstance(p, dict):
                    continue
                pub_profiles.append({
                    "id": str(p.get("id") or ""),
                    "name": str(p.get("name") or ""),
                    "host": str(p.get("host") or "127.0.0.1"),
                    "port": int(p.get("port") or 27015),
                    "has_password": bool(p.get("password_enc")),
                    "is_local": bool(p.get("is_local", False)),
                    "tail_sm_log": bool(p.get("tail_sm_log", True)),
                    "tail_console_log": bool(p.get("tail_console_log", False)),
                })
            return {
                "profiles": pub_profiles,
                "active_profile_id": str(data.get("active_profile_id") or ""),
                "history": [str(x) for x in data["history"][-MAX_HISTORY_LEN:]],
                "auto_refresh_sec": int(data.get("auto_refresh_sec", 10)),
            }

    def get_profile_with_password(self, profile_id: str) -> Optional[dict]:
        pid = str(profile_id or "").strip()
        if not pid:
            return None
        with self._lock:
            data = self._load_raw_unlocked()
            for p in data["profiles"]:
                if isinstance(p, dict) and str(p.get("id") or "") == pid:
                    out = dict(p)
                    enc = str(p.get("password_enc") or "")
                    if enc:
                        try:
                            out["password"] = dpapi_unprotect_b64(enc)
                        except Exception:
                            out["password"] = ""
                    else:
                        out["password"] = ""
                    return out
        return None

    def save_profile(self, profile: dict) -> Tuple[dict, dict]:
        """Create or update a profile. Keeps existing password_enc if password is None/omitted."""
        host_raw = str(profile.get("host") or "").strip()
        port_raw = profile.get("port")
        if ":" in host_raw and port_raw in (None, "", 0):
            host, port = parse_host_port(host_raw, default_port=27015)
        else:
            host = host_raw or "127.0.0.1"
            port = int(port_raw) if port_raw not in (None, "") else 27015
            if not (1 <= port <= 65535):
                raise ValueError("Invalid port")

        pid = str(profile.get("id") or "").strip() or uuid.uuid4().hex[:12]
        name = str(profile.get("name") or "").strip() or format_host_port(host, port)
        name = name[:60]

        with self._lock:
            data = self._load_raw_unlocked()
            existing = next((p for p in data["profiles"] if isinstance(p, dict) and str(p.get("id")) == pid), None)

            raw_pw = profile.get("password")
            clear_pw = bool(profile.get("clear_password", False))
            if clear_pw:
                pw_enc = ""
            elif raw_pw is not None and str(raw_pw) != "":
                pw_enc = dpapi_protect_b64(str(raw_pw))
            elif existing is not None:
                pw_enc = str(existing.get("password_enc") or "")
            else:
                pw_enc = ""

            rec = {
                "id": pid,
                "name": name,
                "host": host,
                "port": port,
                "password_enc": pw_enc,
                "is_local": bool(profile.get("is_local", host.lower() in ("127.0.0.1", "localhost", "::1"))),
                "tail_sm_log": bool(profile.get("tail_sm_log", True)),
                "tail_console_log": bool(profile.get("tail_console_log", False)),
            }

            if existing is not None:
                idx = data["profiles"].index(existing)
                data["profiles"][idx] = rec
            else:
                data["profiles"].append(rec)
            data["active_profile_id"] = pid
            self._save_raw_unlocked(data)

        return (
            {
                "id": rec["id"],
                "name": rec["name"],
                "host": rec["host"],
                "port": rec["port"],
                "has_password": bool(rec["password_enc"]),
                "is_local": rec["is_local"],
                "tail_sm_log": rec["tail_sm_log"],
                "tail_console_log": rec["tail_console_log"],
            },
            self.get_public_state(),
        )

    def delete_profile(self, profile_id: str) -> dict:
        pid = str(profile_id or "").strip()
        with self._lock:
            data = self._load_raw_unlocked()
            data["profiles"] = [p for p in data["profiles"] if not (isinstance(p, dict) and str(p.get("id")) == pid)]
            if str(data.get("active_profile_id") or "") == pid:
                data["active_profile_id"] = str(data["profiles"][0].get("id") or "") if data["profiles"] else ""
            self._save_raw_unlocked(data)
        return self.get_public_state()

    def set_prefs(self, *, active_profile_id: Optional[str] = None, auto_refresh_sec: Optional[int] = None) -> dict:
        with self._lock:
            data = self._load_raw_unlocked()
            if active_profile_id is not None:
                data["active_profile_id"] = str(active_profile_id)
            if auto_refresh_sec is not None:
                val = int(auto_refresh_sec)
                data["auto_refresh_sec"] = val if val in (0, 5, 10, 30) else 10
            self._save_raw_unlocked(data)
        return self.get_public_state()

    def append_history(self, command: str) -> List[str]:
        cmd = str(command or "").strip()
        if not cmd or _SENSITIVE_CMD_RE.match(cmd):
            return self.get_public_state()["history"]
        with self._lock:
            data = self._load_raw_unlocked()
            hist = [str(x) for x in data["history"] if str(x) != cmd]
            hist.append(cmd)
            data["history"] = hist[-MAX_HISTORY_LEN:]
            self._save_raw_unlocked(data)
            return list(data["history"])
