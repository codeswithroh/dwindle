# Incentive design

## What is paid

A miner who takes the best known program for a crash from `before` tokens to `after` tokens earns `log2(before / after)` halvings.

Two properties follow.

- **Splitting an improvement earns nothing extra.** Going from 128 to 64 and then to 32 earns one halving and one halving. Going straight to 32 earns two.
- **Small programs still pay.** Going from 40 to 20 earns as much as going from 400 to 200, because the last cuts are the hard ones.

Two halvings in a round fill the miners' share. If a round earns less, the rest goes to the owner's identity, which the chain burns. A quiet round costs almost nothing.

Size is counted in tokens after comments and spaces are removed.

## Ways to cheat

| Attempt | What stops it |
| --- | --- |
| Send any tiny program that crashes the compiler | The crash must be in the same place: line and query in rustc, function and caller in Clang |
| Find another bug that hits the same line | The original crashes on some compiler versions and not on others. The entry must follow the same pattern on all four |
| Type a fake crash report into the program, so the compiler prints it back | The checker asks the compiler for structured output, where program text stays quoted. Only the compiler's own panic line counts. Clang is told not to print source at all, and only its last stack dump is read |
| Use a pragma that crashes Clang on demand | C++ entries may not touch the preprocessor, in any of its spellings |
| Break the program until it crashes on the way down | An entry may not add compile errors |
| Send a program that crashes only some of the time | The winning crash has to repeat sixteen times in a row, so everyone who replays the round sees the same thing |
| Copy another miner's entry from the chain | Entries are locked with a timelock until the round closes, and each one carries a hash of its owner's key |
| Reserve a place early, then swap in a copied entry once the others open | The validator opens the exact bytes that were on chain when the round closed. Anything written later is ignored |
| Copy an entry after it opens | It is no longer smaller than the best known program |
| Send one answer from many identities | One entry is paid for each crash. The smallest wins, then the earliest, then a tie break that changes every round |
| Hold back a good entry and release it in steps | The halvings add up to the same number. It helps only if the round is already full, and someone else can take the crash while you wait |
| Attack the validator with the program itself | Compilers run in a sandbox with no network, no files, and limits on memory, time and output |
| Guess the validator's opinion | There is none. Two honest validators that run the same compilers reach the same weights |

## Why the chain matters

The timelock is built into the chain. A miner commits an encrypted entry, and the key that opens it is published by the drand network and stored on chain just after the round closes. Nobody, including the subnet owner, can read an entry early, and a miner cannot refuse to reveal. Without this the first person to see a good entry could send it as their own, and a contest with no trusted host would not work.

Weights are set with exact values, because the split is a measurement and not a vote.

## What is still open

- A crash that nobody can shrink further pays nothing. The queue has to keep moving.
- The three rules on location, errors and versions make a different bug unlikely, not impossible. A maintainer still reads the result.
- There is one validator, because the test chain gives the subnet one seat. `dwindle audit <round>` lets anyone replay a round from the chain and compare the weights. Rounds 0 to 5 match exactly.
