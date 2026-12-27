from pathlib import Path
import json
import sys

from .models import Job
from .verifier import same_crash


def main():
    job = Job.from_dict(json.loads(Path(sys.argv[1]).read_text()))
    source = Path(sys.argv[2]).read_text(errors="replace")
    sys.exit(0 if same_crash(source, job) else 1)


if __name__ == "__main__":
    main()
