from dataclasses import dataclass


@dataclass(frozen=True)
class Crash:
    site: str
    queries: tuple[str, ...]
    errors: int
