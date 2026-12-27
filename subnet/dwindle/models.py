from dataclasses import asdict, dataclass, field
import hashlib
import json

from .compilers import compiler
from .crash import Crash


@dataclass(frozen=True)
class Job:
    source: str
    flags: tuple[str, ...]
    toolchains: tuple[str, ...]
    crash: Crash
    pattern: tuple[str, ...]
    start_tokens: int
    baseline_tokens: int
    baseline_source: str
    origin: str = ""

    @property
    def language(self):
        return compiler(self.toolchains[0]).LANGUAGE

    @property
    def id(self):
        body = json.dumps([self.source, self.flags, self.toolchains], sort_keys=True)
        return hashlib.sha256(body.encode()).hexdigest()[:16]

    def to_dict(self):
        return {"id": self.id, **asdict(self)}

    @classmethod
    def from_dict(cls, data):
        crash = data["crash"]
        return cls(
            source=data["source"],
            flags=tuple(data["flags"]),
            toolchains=tuple(data["toolchains"]),
            crash=Crash(crash["site"], tuple(crash["queries"]), crash["errors"]),
            pattern=tuple(data["pattern"]),
            start_tokens=data["start_tokens"],
            baseline_tokens=data["baseline_tokens"],
            baseline_source=data["baseline_source"],
            origin=data.get("origin", ""),
        )


@dataclass(frozen=True)
class Verdict:
    accepted: bool
    reason: str
    tokens: int = 0


@dataclass(frozen=True)
class Submission:
    job_id: str
    miner: str
    order: tuple[int, int]
    source: str


@dataclass(frozen=True)
class Award:
    job_id: str
    miner: str
    before: int
    after: int
    halvings: float
    source: str = field(repr=False, default="")
