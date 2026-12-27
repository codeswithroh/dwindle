import hashlib
import zlib

from .lexer import tokenize

VERSION = b"\x01"
OWNER_BYTES = 6
JOB_BYTES = 8
HEADER_BYTES = 1 + OWNER_BYTES + JOB_BYTES
MAX_PAYLOAD_BYTES = 900
MAX_UNPACKED_BYTES = 64_000


class BadPayload(ValueError):
    pass


def normalize(source):
    return " ".join(tokenize(source))


def _seal_owner(hotkey):
    return hashlib.blake2b(hotkey.encode(), digest_size=OWNER_BYTES).digest()


def pack(job_id, hotkey, source):
    payload = VERSION + _seal_owner(hotkey) + bytes.fromhex(job_id) + zlib.compress(source.encode(), 9)
    if len(payload) > MAX_PAYLOAD_BYTES:
        raise BadPayload(f"program needs {len(payload)} bytes on chain, the limit is {MAX_PAYLOAD_BYTES}")
    return payload


def unpack(payload, hotkey):
    if payload[:1] != VERSION or len(payload) <= HEADER_BYTES:
        raise BadPayload("unknown payload format")
    if payload[1:1 + OWNER_BYTES] != _seal_owner(hotkey):
        raise BadPayload("payload was sealed by another miner")
    stream = zlib.decompressobj()
    try:
        body = stream.decompress(payload[HEADER_BYTES:], MAX_UNPACKED_BYTES)
        if not stream.eof:
            raise BadPayload("payload is truncated or too large")
        return payload[1 + OWNER_BYTES:HEADER_BYTES].hex(), body.decode()
    except (zlib.error, UnicodeDecodeError) as error:
        raise BadPayload("payload cannot be read") from error
