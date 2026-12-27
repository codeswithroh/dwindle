from itertools import islice
from pathlib import Path
import argparse
import asyncio
import logging
import shlex

from . import miner, validator
from .audit import audit
from .chain import CHANNELS, Chain
from .hunt import hunt
from .baseline import NotReproducible, with_baseline
from .ledger import Ledger, append_job, load_jobs
from .report import first_job, read
from .rounds import Schedule
from .settings import Settings

import bittensor as bt

DATA = Path(__file__).parent.parent / "data"


def _schedule(settings):
    return Schedule(settings.start_block, settings.round_blocks, settings.reveal_gap)


def _wallet(options):
    return bt.Wallet(name=options.wallet, hotkey=options.hotkey)


def _known_ledger(options, settings):
    return Ledger(options.ledger) if options.ledger.exists() else Ledger.fetch(settings.ledger_url, options.ledger)


async def _register(options, settings):
    async with Chain(settings.network, settings.netuid) as chain:
        await chain.register(_wallet(options))
    print(f"registered on subnet {settings.netuid}")


async def _mine(options, settings):
    job = load_jobs(options.jobs)[options.job]
    best = _known_ledger(options, settings).best_tokens(job)
    async with Chain(settings.network, settings.netuid) as chain:
        round_ = await miner.submit(
            chain, _wallet(options), _schedule(settings), job, best, options.program.read_text(), options.channel,
        )
    print(f"sealed for round {round_.index}; it opens after block {round_.closes} and is paid at block {round_.settles}")


def _seal_all(found, options, settings, best_tokens):
    async def send():
        async with Chain(settings.network, settings.netuid) as chain:
            for channel, (job, program) in enumerate(found):
                round_ = await miner.submit(
                    chain, _wallet(options), _schedule(settings), job, best_tokens(job), program, channel,
                )
                print(f"sealed {job.id} for round {round_.index}")
    return send()


async def _hunt(options, settings):
    ledger = _known_ledger(options, settings)
    jobs = load_jobs(options.jobs)
    wanted = {job: jobs[job] for job in options.job} if options.job else jobs
    solver = shlex.split(options.solver) if options.solver else None
    found = list(islice(hunt(wanted, ledger, solver), CHANNELS))
    if not found:
        print("nothing smaller this time")
    elif options.wallet:
        await _seal_all(found, options, settings, ledger.best_tokens)
    else:
        for job, program in found:
            print(f"{job.id}\n{program}")


async def _validate(options, settings):
    ledger = Ledger(options.ledger)
    ledger.describe(netuid=settings.netuid, names=settings.names)
    async with Chain(settings.network, settings.netuid) as chain:
        await validator.run(
            chain, _wallet(options), _schedule(settings), options.jobs, ledger, settings.burn_uid, options.rounds,
        )


async def _audit(options, settings):
    public = _known_ledger(options, settings)
    async with Chain(settings.network, settings.netuid) as chain:
        report = await audit(chain, _schedule(settings), options.round, load_jobs(options.jobs), public, settings.burn_uid)
    for award in report.awards:
        print(f"paid     {award.miner}  {award.before} to {award.after} tokens")
    for hotkey, reason in [*report.refused, *((r["miner"], r["reason"]) for r in report.results if r["reason"] != "accepted")]:
        print(f"refused  {hotkey}  {reason}")
    print(f"weights recomputed here  {report.recomputed}")
    print(f"weights on the chain     {report.on_chain}")
    if not report.agrees:
        raise SystemExit(f"round {report.index} does NOT match the chain")
    print(f"round {report.index} matches the chain")


async def _agent(options, settings):
    from .agent import build

    wallet = {"name": options.wallet, "hotkey": options.hotkey} if options.wallet else None
    server = build(load_jobs(options.jobs), _known_ledger(options, settings), settings, _schedule(settings), wallet)
    await server.run_stdio_async()


async def _jobs(options, settings):
    ledger = _known_ledger(options, settings)
    for job in load_jobs(options.jobs).values():
        print(f"{job.id}  start {job.start_tokens:4}  free tools {job.baseline_tokens:4}  best {ledger.best_tokens(job):4}  {job.origin}")


async def _add(options, settings):
    job = first_job(read(options.report))
    if job.id in load_jobs(options.jobs):
        raise SystemExit(f"{job.origin} is already job {job.id}")
    print(f"{job.origin} crashes in {job.crash.site}, {job.start_tokens} tokens; running the free tools")
    job = with_baseline(job)
    append_job(options.jobs, job)
    print(f"added job {job.id}: {job.start_tokens} tokens reported, {job.baseline_tokens} with free tools")


async def _show(options, settings):
    print(load_jobs(options.jobs)[options.job].source, end="")


def _parser():
    parser = argparse.ArgumentParser(prog="dwindle", description="Shrink crashing programs for pay on Bittensor")
    parser.add_argument("--settings", type=Path, default=DATA / "subnet.json")
    parser.add_argument("--jobs", type=Path, default=DATA / "jobs.json")
    parser.add_argument("--ledger", type=Path, default=DATA / "ledger.json")
    commands = parser.add_subparsers(required=True)

    commands.add_parser("jobs", help="list open jobs").set_defaults(run=_jobs)

    add = commands.add_parser("add", help="turn a bug report or a program file into a job")
    add.add_argument("report", help="a GitHub issue link, owner/repo#number, or a .rs or .cpp file")
    add.set_defaults(run=_add)

    show = commands.add_parser("show", help="print the crashing program of a job")
    show.add_argument("job")
    show.set_defaults(run=_show)

    wallet = argparse.ArgumentParser(add_help=False)
    wallet.add_argument("--wallet", required=True)
    wallet.add_argument("--hotkey", default="default")

    commands.add_parser("register", parents=[wallet], help="join the subnet as a miner").set_defaults(run=_register)

    mine = commands.add_parser("mine", parents=[wallet], help="check a smaller program and seal it on chain")
    mine.add_argument("job")
    mine.add_argument("program", type=Path)
    mine.add_argument("--channel", type=int, default=0)
    mine.set_defaults(run=_mine)

    seek = commands.add_parser("hunt", help="shrink jobs automatically and seal what is found")
    seek.add_argument("job", nargs="*")
    seek.add_argument("--solver", help="a command that rewrites the program file it is given")
    seek.add_argument("--wallet")
    seek.add_argument("--hotkey", default="default")
    seek.set_defaults(run=_hunt)

    agent = commands.add_parser("agent", help="serve the jobs to an AI assistant over MCP")
    agent.add_argument("--wallet")
    agent.add_argument("--hotkey", default="default")
    agent.set_defaults(run=_agent)

    check = commands.add_parser("audit", help="replay a settled round and compare it with the chain")
    check.add_argument("round", type=int)
    check.set_defaults(run=_audit)

    validate = commands.add_parser("validate", parents=[wallet], help="settle rounds and set weights")
    validate.add_argument("--rounds", type=int)
    validate.set_defaults(run=_validate)
    return parser


def main():
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(message)s")
    options = _parser().parse_args()
    try:
        asyncio.run(options.run(options, Settings.load(options.settings)))
    except miner.NotWorthSending as refusal:
        raise SystemExit(f"not sent: {refusal}") from None
    except NotReproducible as refusal:
        raise SystemExit(f"not a job: {refusal}") from None
