from dataclasses import dataclass
import hashlib

from .codec import BadPayload, unpack
from .models import Submission


@dataclass(frozen=True)
class Round:
    index: int
    opens: int
    closes: int
    settles: int


@dataclass(frozen=True)
class Schedule:
    start: int
    length: int
    reveal_gap: int

    def at(self, block):
        return self.number((block - self.start) // self.length)

    def number(self, index):
        opens = self.start + index * self.length
        settles = opens + self.length
        return Round(index, opens, settles - self.reveal_gap, settles)


def tie_break(round_index, hotkey):
    digest = hashlib.blake2b(f"{round_index}:{hotkey}".encode(), digest_size=8).digest()
    return int.from_bytes(digest)


def open_reveals(round_, reveals):
    opened, refused = [], []
    for reveal in reveals:
        if not round_.opens <= reveal.committed_at <= round_.closes:
            refused.append((reveal.hotkey, "committed outside the round"))
            continue
        if reveal.payload is None:
            refused.append((reveal.hotkey, "still locked when the round was settled"))
            continue
        try:
            job_id, source = unpack(reveal.payload, reveal.hotkey)
        except BadPayload as error:
            refused.append((reveal.hotkey, str(error)))
            continue
        order = reveal.committed_at, tie_break(round_.index, reveal.hotkey)
        opened.append(Submission(job_id, reveal.hotkey, order, source))
    return opened, refused
