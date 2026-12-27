from pathlib import Path
import argparse
import asyncio
import logging

from . import miner, validator
from .chain import Chain
from .ledger import Ledger, load_jobs
from .rounds import Schedule

import bittensor as bt


def _schedule(options):
    return Schedule(options.start_block, options.round_blocks, options.reveal_gap)


def _wallet(options):
    return bt.Wallet(name=options.wallet, hotkey=options.hotkey)


async def _mine(options):
    async with Chain(options.network, options.netuid) as chain:
        await miner.submit(
            chain, _wallet(options), _schedule(options), options.jobs, options.ledger,
            options.job, options.program.read_text(), options.channel,
        )


async def _validate(options):
    async with Chain(options.network, options.netuid) as chain:
        await validator.run(
            chain, _wallet(options), _schedule(options), options.jobs, options.ledger, options.burn_uid, options.rounds,
        )


async def _jobs(options):
    ledger = Ledger(options.ledger)
    for job in load_jobs(options.jobs).values():
        print(f"{job.id}  start {job.start_tokens:4}  free tools {job.baseline_tokens:4}  best {ledger.best_tokens(job):4}  {job.origin}")


def _parser():
    parser = argparse.ArgumentParser(prog="dwindle", description="Shrink crashing programs for pay on Bittensor")
    parser.add_argument("--jobs", type=Path, default=Path("data/jobs.json"))
    parser.add_argument("--ledger", type=Path, default=Path("data/ledger.json"))
    commands = parser.add_subparsers(required=True)

    commands.add_parser("jobs", help="list open jobs").set_defaults(run=_jobs)

    network = argparse.ArgumentParser(add_help=False)
    network.add_argument("--network", default="test")
    network.add_argument("--netuid", type=int, required=True)
    network.add_argument("--wallet", required=True)
    network.add_argument("--hotkey", default="default")
    network.add_argument("--start-block", type=int, required=True)
    network.add_argument("--round-blocks", type=int, default=100)
    network.add_argument("--reveal-gap", type=int, default=15)

    mine = commands.add_parser("mine", parents=[network], help="check a smaller program and seal it on chain")
    mine.add_argument("job")
    mine.add_argument("program", type=Path)
    mine.add_argument("--channel", type=int, default=0)
    mine.set_defaults(run=_mine)

    validate = commands.add_parser("validate", parents=[network], help="settle rounds and set weights")
    validate.add_argument("--burn-uid", type=int, default=0)
    validate.add_argument("--rounds", type=int)
    validate.set_defaults(run=_validate)
    return parser


def main():
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(message)s")
    options = _parser().parse_args()
    asyncio.run(options.run(options))
