import logging

from .codec import pack
from .lexer import normalize
from .verifier import verify

log = logging.getLogger("dwindle.miner")
SAFETY_BLOCKS = 5


class NotWorthSending(ValueError):
    pass


async def submit(chain, wallet, schedule, job, best_tokens, source, channel=0, check=True):
    body = normalize(source, job.language)
    if check:
        verdict = verify(body, job, best_tokens)
        if not verdict.accepted:
            raise NotWorthSending(verdict.reason)
    round_ = schedule.at(await chain.block())
    if await chain.block() > round_.closes - SAFETY_BLOCKS:
        round_ = schedule.number(round_.index + 1)
        await chain.wait(round_.opens)
    hotkey = wallet.hotkey.ss58_address
    await chain.seal(wallet, channel, pack(job.id, hotkey, body), round_.closes + 1)
    log.info("sealed %s for round %s", job.id, round_.index)
    return round_
