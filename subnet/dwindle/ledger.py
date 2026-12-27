from pathlib import Path
import json

from .models import Job


class Ledger:
    def __init__(self, path):
        self.path = Path(path)
        self.data = json.loads(self.path.read_text()) if self.path.exists() else {"best": {}, "rounds": []}

    def best_tokens(self, job):
        best = self.data["best"].get(job.id)
        return best["tokens"] if best else job.baseline_tokens

    def record(self, round_, awards, refused, results):
        for award in awards:
            self.data["best"][award.job_id] = {"tokens": award.after, "miner": award.miner, "source": award.source}
        self.data["rounds"].append({
            "index": round_.index,
            "closes": round_.closes,
            "awards": [award.__dict__ for award in awards],
            "refused": [{"miner": miner, "reason": reason} for miner, reason in refused],
            "results": results,
        })
        self._save()

    def settled(self, index):
        return any(entry["index"] == index for entry in self.data["rounds"])

    def _save(self):
        draft = self.path.with_suffix(".tmp")
        draft.write_text(json.dumps(self.data, indent=1))
        draft.replace(self.path)


def load_jobs(path):
    jobs = [Job.from_dict(entry) for entry in json.loads(Path(path).read_text())]
    return {job.id: job for job in jobs}
