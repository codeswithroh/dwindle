import asyncio
import logging

from .ledger import load_jobs
from .rounds import open_reveals
from .scoring import settle_job, weights

log = logging.getLogger("dwindle.validator")
STATE_BLOCKS = 250


def settle(jobs, ledger, submissions):
    awards, results = [], []
    for job_id, job in jobs.items():
        entries = [entry for entry in submissions if entry.job_id == job_id]
        award, verdicts = settle_job(job, entries, ledger.best_tokens(job))
        if award:
            awards.append(award)
        results += [
            {"job": job_id, "miner": miner, "tokens": verdict.tokens, "reason": verdict.reason}
            for miner, verdict in verdicts.items()
        ]
    return awards, results


async def settle_round(chain, wallet, round_, jobs, ledger, burn_uid):
    await chain.wait(round_.closes)
    uids = await chain.uids()
    sealed = await chain.sealed(uids, round_.closes)
    await chain.wait(round_.settles)
    submissions, refused = open_reveals(round_, await chain.reveals(sealed))
    awards, results = await asyncio.to_thread(settle, jobs, ledger, submissions)
    ledger.record(round_, awards, refused, results)
    await chain.set_weights(wallet, weights(awards, uids, burn_uid))
    log.info("round %s settled: %s awards, %s refused", round_.index, len(awards), len(refused))


def next_round(schedule, block, ledger):
    current = schedule.at(block)
    missed = schedule.number(current.index - 1)
    if missed.index >= 0 and block - missed.closes < STATE_BLOCKS and not ledger.settled(missed.index):
        return missed
    return schedule.number(current.index + 1) if ledger.settled(current.index) else current


async def run(chain, wallet, schedule, jobs_file, ledger, burn_uid, rounds=None):
    done = 0
    while rounds is None or done < rounds:
        round_ = next_round(schedule, await chain.block(), ledger)
        await settle_round(chain, wallet, round_, load_jobs(jobs_file), ledger, burn_uid)
        done += 1
