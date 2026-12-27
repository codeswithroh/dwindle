# Dwindle in one page

**The work.** A compiler crash is reported as a long program. Someone has to cut it to a few lines before it can be fixed. On 27 December 2026 Rust had 177 open issues waiting for this and LLVM had 135.

**Why a subnet.** The smallest program is hard to find, and no single tool always finds it. In our test of 20 crashes, a miner beat the best free tools on 14 and lost or tied on 6. That is a contest worth running. The answer is checked by running the compiler, so validators agree without trusting each other.

**Who pays, and for what.** Teams that ship compilers, databases, solvers and graphics drivers run fuzzers that find crashes faster than people can read them. They would pay for each crash that arrives small, checked and stable across versions. We have no paying customer yet.

**How we reach them.**

1. Start with public Rust crashes. A maintainer sees a small program in an issue, with the compiler output that proves it. We post only with a person reviewing, and we say how it was made.
2. Offer the queue to people who run fuzzers in the open, who already file these reports. They send crashes and get small ones back.
3. Add LLVM, then databases and solvers. The checker changes; the contest does not.
4. Charge teams for private queues with a deadline. Fees buy the subnet's token, which funds the miners.

**How it grows.** Checking an entry takes seconds on one machine and splits across jobs. More crashes mean more parallel contests, not longer ones.

**What would prove us wrong.** If maintainers do not find the smaller programs useful, or if one tool wins every time, the contest has no reason to exist. We publish every round so that anyone can see which way it goes.
