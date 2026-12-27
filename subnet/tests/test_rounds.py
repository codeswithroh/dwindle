from bittensor import timelock
import pytest

from dwindle.chain import Reveal, Sealed, unlock
from dwindle.codec import pack
from dwindle.rounds import Schedule, open_reveals
from dwindle.validator import next_round

ROUND = Schedule(start=1_000, length=100, reveal_gap=15).at(1_050)
JOB = "ab" * 8


def reveal(block, payload):
    return Reveal("miner", block, payload)


def test_entry_sealed_in_the_round_is_opened():
    opened, refused = open_reveals(ROUND, [reveal(1_020, pack(JOB, "miner", "fn main ( ) { }"))])
    assert [entry.source for entry in opened] == ["fn main ( ) { }"] and not refused


@pytest.mark.parametrize("block", [999, ROUND.closes + 1])
def test_entry_from_another_round_is_refused(block):
    opened, refused = open_reveals(ROUND, [reveal(block, pack(JOB, "miner", "x"))])
    assert not opened and refused == [("miner", "committed outside the round")]


def test_entry_that_never_opens_is_refused():
    assert open_reveals(ROUND, [reveal(1_020, None)])[1] == [("miner", "still locked when the round was settled")]


def test_wrong_beacon_signature_opens_nothing():
    sealed = timelock.encrypt(b"secret", reveal_in=60)
    entry = Sealed("miner", 1_020, sealed.encrypted, sealed.reveal_round)
    assert unlock(entry, bytes(48)) is None


class Settled(set):
    def settled(self, index):
        return index in self


@pytest.mark.parametrize("block, settled, expected", [
    (1_050, [], 0),
    (1_110, [0], 1),
    (1_110, [], 0),
    (1_190, [0, 1], 2),
])
def test_a_late_validator_settles_the_round_it_missed(block, settled, expected):
    assert next_round(Schedule(start=1_000, length=100, reveal_gap=15), block, Settled(settled)).index == expected


def test_a_round_whose_state_is_gone_is_left_alone():
    assert next_round(Schedule(start=0, length=900, reveal_gap=15), 1_300, Settled()).index == 1
