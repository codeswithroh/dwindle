from dataclasses import dataclass, field
from pathlib import Path
import json


@dataclass(frozen=True)
class Settings:
    network: str
    netuid: int
    start_block: int
    round_blocks: int
    reveal_gap: int
    burn_uid: int
    ledger_url: str
    names: dict = field(default_factory=dict)

    @classmethod
    def load(cls, path):
        return cls(**json.loads(Path(path).read_text()))
