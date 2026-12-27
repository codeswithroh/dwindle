from math import isclose, log2

import pytest

from dwindle.codec import BadPayload, pack, unpack
from dwindle.ledger import Ledger
from dwindle.models import Submission, Verdict
from dwindle.scoring import WEIGHT_SCALE, settle_job, weights
from dwindle.lexer import count

BURN = 0


class FakeJob:
    id = "00" * 8
    language = "rust"


def accept_all(source, job, best):
    tokens = count(source)
    return Verdict(tokens < best and "bug" in source, "test", tokens)


def entry(miner, block, size, body="bug"):
    return Submission(FakeJob.id, miner, (block, 0), " ".join([body] + ["x"] * (size - 1)))


def settle(*entries, best=64):
    return settle_job(FakeJob, entries, best, accept_all)[0]


def test_smallest_wins():
    assert settle(entry("a", 1, 32), entry("b", 2, 16)).miner == "b"


def test_earliest_wins_a_tie():
    assert settle(entry("copycat", 5, 16), entry("author", 4, 16)).miner == "author"


def test_wrong_bug_loses_to_honest_work():
    assert settle(entry("swapper", 1, 4, "nope"), entry("honest", 2, 32)).miner == "honest"


def test_splitting_an_improvement_pays_the_same():
    whole = settle(entry("a", 1, 16)).halvings
    parts = settle(entry("a", 1, 32)).halvings + settle(entry("a", 2, 16), best=32).halvings
    assert isclose(whole, parts) and isclose(whole, log2(4))


def test_second_identity_adds_nothing():
    alone = settle(entry("a", 1, 16)).halvings
    assert settle(entry("a", 1, 16), entry("a2", 1, 16)).halvings == alone


def test_unearned_share_is_burned():
    row = weights([settle(entry("a", 1, 32))], {"a": 7}, BURN)
    assert row[7] < WEIGHT_SCALE and sum(row.values()) == WEIGHT_SCALE and row[BURN] > 0


def test_no_work_burns_everything():
    assert weights([], {}, BURN) == {BURN: WEIGHT_SCALE}


def test_payload_round_trip():
    assert unpack(pack(FakeJob.id, "alice", "fn f() {}"), "alice") == (FakeJob.id, "fn f() {}")


@pytest.mark.parametrize("payload", [b"", b"\x02" * 20, b"\x01" + b"\0" * 14 + b"junk"])
def test_junk_payload_is_rejected(payload):
    with pytest.raises(BadPayload):
        unpack(payload, "alice")


def test_copied_ciphertext_is_rejected():
    with pytest.raises(BadPayload, match="another miner"):
        unpack(pack(FakeJob.id, "alice", "fn f() {}"), "mallory")


def test_history_before_a_round_ignores_later_awards(tmp_path):
    award = {"job_id": "a", "miner": "m", "source": "", "before": 9}
    rounds = [{"index": index, "awards": [{**award, "after": after}]} for index, after in ((0, 8), (1, 5))]
    public = Ledger(tmp_path / "ledger.json", {"best": {}, "rounds": rounds})
    assert Ledger.before(public, 1).data["best"]["a"]["tokens"] == 8
    assert Ledger.before(public, 0).data["best"] == {}
