# Dwindle in one page

**The work.** A compiler crash is reported as a long program. Someone has to cut it to a few lines before it can be fixed. On 27 December 2026 Rust had 177 open issues waiting for this and LLVM had 135.

**Why a subnet.** The smallest program is hard to find, and no single tool always finds it. In our test of 20 crashes, a miner beat the best free tools on 14 and lost or tied on 6. That is a contest worth running.

**On real reports.** Rust issue 135427 has been open since January 2025 with a label asking for a smaller example. It arrived at 398 tokens. A user posted a cut of 187 this September, but it adds 7 compile errors. Our miner reached 115 with none. On issue 126696 the free tools got from 736 to 599, and our miner got to 86. On nine open LLVM reports our miner ended smaller than C-Vise on all nine.

The answer is checked by running the compiler, so validators agree without trusting each other. Anyone can replay a past round from the chain with one command and get the same weights.

**Who pays, and for what.** Teams that ship compilers, databases, solvers and graphics drivers run fuzzers that find crashes faster than people can read them. The money is already there for finding bugs. [OSS-Fuzz](https://github.com/google/oss-fuzz), Google's free fuzzing service, reports over 13,000 vulnerabilities and 50,000 bugs found, and Google raised its reward for adding one project to it to as much as [$30,000](https://security.googleblog.com/2023/02/taking-next-step-oss-fuzz-in-2023.html) in 2023. Shrinking what a fuzzer finds is still left to free tools and spare evenings. We would charge for each crash that arrives small, checked and stable across versions. We have no paying customer yet.

**How we reach them.**

1. Start with public Rust crashes. A maintainer sees a small program in an issue, with the compiler output that proves it. A person writes each comment and says how the program was made, which is what [Rust's policy on AI tools](https://forge.rust-lang.org/policies/llm-usage.html) asks for.
2. Offer the queue to people who run fuzzers in the open, who already file these reports. They send crashes and get small ones back.
3. LLVM is already in, through a second checker. Databases and solvers come next. The checker changes; the contest does not.
4. Charge teams for private queues with a deadline. Fees buy the subnet's token, which funds the miners.

**How it grows.** Checking an entry takes seconds on one machine and splits across jobs. More crashes mean more parallel contests, not longer ones.

**What would prove us wrong.** If maintainers do not find the smaller programs useful, or if one tool wins every time, the contest has no reason to exist. We publish every round so that anyone can see which way it goes.
