from math import log2

from .lexer import LexError, count
from .models import Award, Verdict
from .verifier import verify

FULL_BUDGET_HALVINGS = 2.0
WEIGHT_SCALE = 65_535
BEATEN = "beaten by a smaller or earlier entry"


def _ranked(submissions, language):
    sized = []
    for entry in submissions:
        try:
            sized.append((count(entry.source, language), entry.order, entry))
        except LexError:
            continue
    return sorted(sized, key=lambda item: item[:2])


def settle_job(job, submissions, best_tokens, check=verify):
    award, verdicts = None, {}
    for tokens, _, entry in _ranked(submissions, job.language):
        if award:
            verdicts.setdefault(entry.miner, Verdict(False, BEATEN, tokens))
            continue
        verdict = check(entry.source, job, best_tokens)
        verdicts[entry.miner] = verdict
        if verdict.accepted:
            award = Award(job.id, entry.miner, best_tokens, tokens, log2(best_tokens / tokens), entry.source)
    return award, verdicts


def weights(awards, uid_of, burn_uid):
    earned = {}
    for award in awards:
        uid = uid_of.get(award.miner)
        if uid is not None and uid != burn_uid:
            earned[uid] = earned.get(uid, 0.0) + award.halvings
    pool = max(sum(earned.values()), FULL_BUDGET_HALVINGS)
    row = {uid: int(WEIGHT_SCALE * halvings / pool) for uid, halvings in earned.items()}
    row[burn_uid] = WEIGHT_SCALE - sum(row.values())
    return {uid: weight for uid, weight in row.items() if weight > 0}
