import asyncio

import pytest

pytest.importorskip("mcp")

from dwindle.agent import build
from dwindle.cli import DATA
from dwindle.ledger import Ledger, load_jobs


@pytest.fixture
def jobs():
    return load_jobs(DATA / "jobs.json")


@pytest.fixture
def ledger(tmp_path):
    return Ledger(tmp_path / "ledger.json")


def names(server):
    return {tool.name for tool in asyncio.run(server.list_tools())}


def test_an_assistant_can_only_send_when_it_has_a_wallet(jobs, ledger):
    reading = {"list_jobs", "read_job", "check_program"}
    assert names(build(jobs, ledger, None, None)) == reading
    assert names(build(jobs, ledger, None, None, {"name": "x", "hotkey": "y"})) == reading | {"submit_program"}
