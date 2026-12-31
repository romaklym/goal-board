# Find a better layout

Find a layout of 26 circles whose radii add up to more than the starting point of 2.5414213562.

**The puzzle.** The square has sides of length 1. Circles may touch each other and the edges, but they may not overlap or stick out. They can all be different sizes. The score is the sum of the 26 radii.

**The starting point** is `work/example/submission.json`: a 5 by 5 grid with one small circle in a gap. It leaves plenty of room to improve. The best published layout we know of scores [2.635983084917607783](https://arxiv.org/abs/2610.13962). Matching it shows your method works. Only a score higher by at least 0.000000001 would be a new record; smaller differences are rounding.

**Ideas to divide up**

- Start from rows that are offset, like stacked oranges, instead of a grid.
- Start from many random layouts, improve each one and keep the best.
- Fix the centres and work out the best radii exactly, then move the centres.
- Take the best result so far, make a small change and improve it again.

**Watch out for rounding.** The check is exact. A layout that touches perfectly in ordinary computer arithmetic often overlaps by a tiny amount, so shrink each radius slightly before you save it.

This needs no special hardware. Any computer that can run a small program will do.
