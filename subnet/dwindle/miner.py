import logging

from .codec import normalize, pack
from .ledger import Ledger, load_jobs
from .verifier import verify

log = logging.getLogger("dwindle.miner")
SAFETY_BLOCKS = 5


class NotWorthSending(ValueError):
    pass


async def submit(chain, wallet, schedule, jobs_file, ledger_file, job_id, source, channel=0, check=True):
    job = load_jobs(jobs_file)[job_id]
    body = normalize(source)
    if check:
        verdict = verify(body, job, Ledger(ledger_file).best_tokens(job))
        if not verdict.accepted:
            raise NotWorthSending(verdict.reason)
    round_ = schedule.at(await chain.block())
    if await chain.block() > round_.closes - SAFETY_BLOCKS:
        round_ = schedule.number(round_.index + 1)
        await chain.wait(round_.opens)
    hotkey = wallet.hotkey.ss58_address
    await chain.seal(wallet, channel, pack(job_id, hotkey, body), round_.closes + 1)
    log.info("sealed %s for round %s", job_id, round_.index)
    return round_
