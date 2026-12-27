from pathlib import Path
from urllib.request import urlopen
import json

from .models import Job

FETCH_SECONDS = 20


class Ledger:
    def __init__(self, path, data=None):
        self.path = Path(path)
        self.data = data or (json.loads(self.path.read_text()) if self.path.exists() else {"best": {}, "rounds": []})

    @classmethod
    def fetch(cls, url, path):
        with urlopen(url, timeout=FETCH_SECONDS) as response:
            return cls(path, json.loads(response.read()))

    @classmethod
    def before(cls, public, index):
        history = cls(public.path, {"best": {}, "rounds": []})
        for entry in public.data["rounds"]:
            if entry["index"] < index:
                history._raise_bar(entry["awards"])
        return history

    def _raise_bar(self, awards):
        for award in awards:
            self.data["best"][award["job_id"]] = {
                "tokens": award["after"], "miner": award["miner"], "source": award["source"],
            }

    def describe(self, **facts):
        self.data.update(facts)

    def best_tokens(self, job):
        best = self.data["best"].get(job.id)
        return best["tokens"] if best else job.baseline_tokens

    def best_source(self, job):
        best = self.data["best"].get(job.id)
        return best["source"] if best else job.baseline_source

    def record(self, round_, awards, refused, results):
        entries = [award.__dict__ for award in awards]
        self._raise_bar(entries)
        self.data["rounds"].append({
            "index": round_.index,
            "closes": round_.closes,
            "awards": entries,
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


def append_job(path, job):
    path = Path(path)
    path.write_text(json.dumps([*json.loads(path.read_text()), job.to_dict()], indent=1) + "\n")
