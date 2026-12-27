from dataclasses import dataclass
import asyncio

from .ledger import Ledger
from .rounds import open_reveals
from .scoring import weights
from .validator import settle


@dataclass(frozen=True)
class Audit:
    index: int
    entries: int
    awards: list
    refused: list
    results: list
    recomputed: dict
    on_chain: dict

    @property
    def agrees(self):
        return self.recomputed == self.on_chain


async def audit(chain, schedule, index, jobs, public, burn_uid):
    round_ = schedule.number(index)
    head = await chain.block()
    if round_.settles > head:
        raise ValueError(f"round {index} settles at block {round_.settles}, the chain is at {head}")
    uids = await chain.uids(round_.closes)
    sealed = await chain.sealed(uids, round_.closes)
    submissions, refused = open_reveals(round_, await chain.reveals(sealed, round_.settles))
    awards, results = await asyncio.to_thread(settle, jobs, Ledger.before(public, index), submissions)
    row = {uid: weight for uid, weight in weights(awards, uids, burn_uid).items() if weight}
    stored = await chain.weights_of(burn_uid, min(head, schedule.number(index + 1).closes))
    return Audit(index, len(sealed), awards, refused, results, row, stored)
