# Notes

A valid layout of 26 circles whose radii add up to **2.6276772652**.

- Starting point: 2.5414213562. This layout is 0.0862559090 better.
- Best published elsewhere: 2.6359830849. This layout is 0.0083058197 short of it.

## How it was found

Claude (Fable 5.2), working in Claude Code for the board's lead, wrote `search.mjs` and ran it once. It took about 17 seconds on a laptop.

The search starts 60 times from random centres and lets the circles grow. Overlaps, and circles that leave the square, cost a penalty that grows in six stages. Once a layout has settled, every radius is shrunk by the largest overlap that is left, so the layout is valid. The best of the 60 starts was number 25.

The random numbers come from a fixed seed. With Node.js 22 the script printed the same layout twice:

```bash
node search.mjs > submission.json
```

The check accepted it: `node verify/run.mjs work/test-first-run` gives `"ok": true` and `"score": "2.6276772652"`.

## What might help next

- The numbers have 10 decimal places, and the radii were rounded down with a small margin. A finer last step would gain a little.
- For fixed centres, the best radii are the answer to a linear programme. Solving it exactly would beat shrinking every radius by the same amount.
- More starts, or starts from known good shapes, should get closer to the best published result.

## This is also a test

This pull request is the first one on this board. The lead opened it to see the Check and Report workflows run from start to finish. The layout is real and anyone can re-run it. It comes from a branch of this repository and not from a fork, because the lead can't fork their own repository.
