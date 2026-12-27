from typing import Any

from mcp.server.mcpserver import MCPServer

import bittensor as bt

from . import miner
from .chain import Chain
from .verifier import verify

GUIDE = """Dwindle pays for the smallest program that still crashes a compiler the same way.
Pick a job, read its best known program, write a smaller one, and check it. A program may use nothing from outside
itself, may not add compile errors, and must crash at the same place on every listed compiler version.
Pay follows how many times you halve the best size, counted in tokens. Submit only what the check accepts."""


def _card(job, ledger):
    return {
        "job": job.id, "report": job.origin, "language": job.language, "reported_tokens": job.start_tokens,
        "best_tokens": ledger.best_tokens(job), "free_tool_tokens": job.baseline_tokens,
    }


def build(jobs, ledger, settings, schedule, wallet=None):
    server = MCPServer("dwindle", instructions=GUIDE)

    @server.tool()
    def list_jobs() -> list[dict[str, Any]]:
        """List the crashes that are open, the largest first."""
        return sorted((_card(job, ledger) for job in jobs.values()), key=lambda card: -card["best_tokens"])

    @server.tool()
    def read_job(job: str) -> dict[str, Any]:
        """Read one crash: the reported program, the best known program, the compiler flags and where it crashes."""
        found = jobs[job]
        return {
            **_card(found, ledger), "flags": found.flags, "compilers": found.toolchains, "crash": found.crash.__dict__,
            "reported_program": found.source, "best_program": ledger.best_source(found),
        }

    @server.tool()
    def check_program(job: str, program: str) -> dict[str, Any]:
        """Run the validator's checks on a program. Nothing is sent."""
        return verify(program, jobs[job], ledger.best_tokens(jobs[job])).__dict__

    if wallet:
        @server.tool()
        async def submit_program(job: str, program: str, channel: int = 0) -> dict[str, Any]:
            """Seal an accepted program on chain. Use another channel, 0 to 3, for each job in the same round."""
            async with Chain(settings.network, settings.netuid) as chain:
                round_ = await miner.submit(
                    chain, bt.Wallet(**wallet), schedule, jobs[job], ledger.best_tokens(jobs[job]), program, channel,
                )
            return {"round": round_.index, "opens_after_block": round_.closes, "paid_at_block": round_.settles}

    return server
