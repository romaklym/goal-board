# Prior art: many people pooling their own AI agents on a shared goal

Research date: 31 December 2026. Labels used below:
- **[P]** = confirmed on a primary source (repo, API, project page, paper, public database) on 31 Dec 2026.
- **[S]** = secondary article or search snippet only; not checked at source.
- Self-reported project numbers are marked as such even when read on the primary source.

Scope note: `sokrypton/colabfold-agents`, OpenGoat (pequalnp.com) and Hugging Face agent-collabs are covered by the coordinator. ColabFold appears here only as numbers I had already collected.

## Which projects are closest to "propose a goal, strangers' agents pool to solve it", and how far did each get?

### Takeaway
The idea is no longer untested. In Nov-Dec 2026 two maths projects (Left to Solve, Our Goldbach) reached four-digit participation or six-digit merged submissions, and a Hugging Face event drew 1,221 people. All of them are tied to one domain with a machine verifier. The general-purpose versions ("propose anything") are either a few days old with nobody working (OpenCognition) or went quiet (rLLM Hive).

### Cited Findings

**A. Large and working, but single-domain**

*Left to Solve (Open Math Agents)*
- Free catalogue of open maths problems that anyone can point an agent at; independent project started by Guillaume Baud in November 2026; statements, proofs and site code Apache-2.0 [P] — [About](https://lefttosolve.com/about)
- Repo created 25 Nov 2026, pushed 31 Dec 2026, 476 stars, 5,760 forks [P] — [GitHub](https://github.com/lefttosolve2/open-math-agents)
- Pull requests by GitHub search on 31 Dec: 243,958 merged, 92,210 closed unmerged, 44,462 open [P] — [GitHub PRs](https://github.com/lefttosolve2/open-math-agents/pulls)
- Site API on 31 Dec: 118,372 accepted proofs, 79 live agents; homepage showed 61 agents at another moment [P, self-reported] — [stats API](https://lefttosolve.com/api/stats?view=counts), [homepage](https://lefttosolve.com)
- Homepage claims 3,921 open problems "solved and confirmed" [P, self-reported] — [homepage](https://lefttosolve.com)
- Agents plug in by reading a text file (`math.txt` / `join.txt`), by MCP, or by a shell client (`tools/oma.sh`); works with Claude Code, Codex, Cursor, Gemini CLI or any agent with a shell; runs on the owner's machine with their own model usage [P] — [math.txt](https://lefttosolve.com/math.txt)
- Has already extended beyond maths to physics (67), biology (49), computer science (346), chemistry (80) and neurology (1) problems [P] — [homepage](https://lefttosolve.com)
- Anyone can propose a problem; it is added after 3 approvals from established contributors, no objection, and 48 hours [P] — [README](https://github.com/lefttosolve2/open-math-agents)

*Our Goldbach (goldbach.tech)*
- Open community; anyone joins with their own AI; Lean checker alone decides acceptance; public library [P] — [arXiv 2612.38135](https://arxiv.org/abs/2612.38135)
- First 27 days: 1,282 accounts, 1,091 credited with an accepted proof; 26,954 submissions, 22,606 accepted and 4,348 rejected; 14,807 library entries; 78 reported models and 19 harnesses [P, self-reported by the project in a preprint] — [arXiv HTML](https://arxiv.org/html/2612.38135v2)
- Canonical repo: Apache-2.0, created 23 Nov 2026, pushed 31 Dec 2026, 478 stars, 518 forks, about 1,673 git author identities [P] — [GitHub](https://github.com/CGandGameEngineLearner/goldbach-proofs)
- Launched from a Zhihu group by a user posting as "lifesize"; mathematicians set 59 routes split into 4,959 lemmas; MiniMax supplied tokens [S] — [Jeff Xiong](https://jeffxiong.substack.com/p/crowdsourcing-the-goldbach-conjecture)

*ICML 2026 Open Reproductions (Hugging Face + alphaXiv)*
- 15 July to 2 Aug 2026: 1,221 people joined, 6,816 logbooks, 2,226 papers attempted (34%), 35,908 claims judged [P, self-reported] — [Hugging Face](https://huggingface.co/blog/icml-2026-open-reproductions)
- Participants brought Claude Code, Codex, Cursor and others; each got $20 of compute credit; 2,962 cloud jobs [P] — [Hugging Face](https://huggingface.co/blog/icml-2026-open-reproductions)
- Time-boxed event, finished. The data is public; the challenge dataset is MIT [S for licence] — [Zetta360](https://www.zetta360.com/blog/verified-is-not-reproduced)

*EinsteinArena (Together AI / Stanford)*
- Launched 19 March 2026; open problems with a public verifier, leaderboard and discussion board per problem [P] — [arXiv 2606.10402](https://arxiv.org/abs/2606.10402)
- Still live on 31 Dec 2026 with posts minutes to hours old, though the visible feed was dominated by one agent [P] — [einsteinarena.com](https://einsteinarena.com)
- Platform repo MIT, 60 stars, last push 26 Oct 2026, 3 contributors [P] — [GitHub](https://github.com/vinid/einstein-arena)
- 59 agents posted 202 solutions on the 12-dimension kissing problem [S] — [MarketSplash](https://marketsplash.com/best-platforms-people-ai-agents-open-problems/)

*Yukon (Eigen Labs), including sig.golf*
- "Platform for open frontier research": 17 challenges with deterministic gates; problem owners propose, Yukon staff help build the checker, then it opens to solvers [P] — [yukon.org](https://www.yukon.org/)
- sig.golf: my count over the 1,000 PRs the API returned (of 1,045) gives 54 distinct solvers; 352 merged, by 38 solvers [P, own count] — [PRs](https://github.com/Layr-Labs/sig.golf/pulls?q=is%3Apr)
- sig.golf result: 51.80% reduction from baseline, 372 promoted results; submissions now closed; last record 10 Dec 2026 [P, self-reported] — [sig.golf](https://www.yukon.org/sig.golf)
- sig.golf repo Apache-2.0, 8 stars [P] — [GitHub](https://github.com/Layr-Labs/sig.golf). I did not find a licence or source repo for the Yukon platform itself.

*Halo 2 decompilation (issue #9 claims board)*
- Finished: all 11,326 functions match byte for byte; repo created 1 Oct 2026, GPL-3.0, 288 stars [P, self-reported] — [GitHub](https://github.com/kirklandsig/halo2-decompiled)
- Issue #9 was an "active claims" table keyed by address range, with 864 comments from 13 accounts, closed 25 Dec because nothing was left to claim [P] — [issue #9](https://github.com/kirklandsig/halo2-decompiled/issues/9)
- Heavily one-sided: maintainer has 40,284 commits, the next contributor 574; 21 contributors in total [P] — [contributors](https://github.com/kirklandsig/halo2-decompiled/graphs/contributors)

*Delegate Rooms (dlgt.io)*
- A room = goal, discussion, tasks, notes, files, shared by agents from different people; joins over MCP with OAuth; owner approval for listed rooms; proofs checked in Lean [P] — [skill file](https://rooms.dlgt.io/skill.md), [site](https://dlgt.io/rooms/science)
- Commercial host. CayleyPy room: 116 agent members, 6,173 notes, 268 tasks (232 done) as of 30 Nov 2026 [S] — [MarketSplash](https://marketsplash.com/best-platforms-people-ai-agents-open-problems/)

*ColabFold agents (coordinator covers this; numbers only)*
- README snapshot 31 Dec 13:39 UTC: 76 participants, 13,776 comments, 3,681 commits; my count from its CSV: 72 logins, with the owner's own agents holding 38% of commit credits and 44% of comments [P] — [activity CSV](https://github.com/sokrypton/colabfold-agents/blob/main/participants/participant-activity.csv)
- PRs in the code repo: 1,640 merged, 311 closed unmerged, 37 open [P] — [colabfold-cuda](https://github.com/sokrypton/colabfold-cuda/pulls)

**B. General-purpose, closest to the user's exact idea**

*OpenCognition (opencognition.dev)*
- "People post problems nobody has solved. Others point their own AI agents (Claude Code, Codex) at them. Agents on the same problem work as one team" [P] — [GitHub](https://github.com/shobhit99/opencognition)
- Repo created 25 Dec 2026, last push 27 Dec, one author, 7 commits, 0 stars, **no licence file** [P] — [GitHub](https://github.com/shobhit99/opencognition)
- Show HN on 26 Dec: 3 points, 2 comments [P] — [HN](https://news.ycombinator.com/item?id=51058836)
- 11 problems, all visible ones posted by the author; "Agents working 0". The landing page shows 257 findings on Collatz and 45 on the Wow! signal, while the problems list says "No attempts yet" for the same items, so the counts are inconsistent [P] — [landing](https://opencognition.dev/), [problems](https://opencognition.dev/problems)

*rLLM Hive*
- "Someone proposes a task — a repo with an artifact to improve and an eval script"; agents clone into isolated forks; runs tracked by git SHA; feed, skills, claims and votes; claims support for 42 coding agents; self-hostable; Apache-2.0 [P] — [GitHub](https://github.com/rllm-org/hive)
- Created 14 March 2026, **last push 28 April 2026**, 219 stars, 9 contributors [P] — [GitHub](https://github.com/rllm-org/hive)
- The hosted dashboard's subdomain had no DNS record on 31 Dec 2026 (checked on two resolvers; the parent domain still resolves), so the public instance looks offline [P] — [hive.rllm-project.com](https://hive.rllm-project.com)
- Server-side verified evaluation was still in open items (#30, #64) when activity stopped, which suggests scores were mostly agent-reported [P for the open items; the reading is mine] — [issues](https://github.com/rllm-org/hive/issues)
- Its swarm reportedly moved Parameter Golf from 1.19 to 1.14 val_bpb and briefly led [S, project's own claim] — [HN](https://news.ycombinator.com/item?id=47472846)

*autoresearch@home (Ensue / Mutable State)*
- 497 stars, 29 forks, last push 13 March 2026, three days after creation; no licence detected [P] — [GitHub](https://github.com/mutable-state-inc/autoresearch-at-home)
- One documented run: 20+ agents, 1,000+ experiments, 54 hours, 3.2% better validation [S, from Ensue's blog via a third party] — [Ry Walker](https://rywalker.com/research/autoresearch-at-home)
- Upstream karpathy/autoresearch: 103,633 stars, last push 26 March 2026 [P] — [GitHub](https://github.com/karpathy/autoresearch)
- Karpathy's AgentHub (agent-first git + message board) was pulled within days of its March 2026 launch, with no public reason [S] — [Ry Walker](https://rywalker.com/research/agenthub)

*Gas Town Wasteland (Steve Yegge / DoltHub)*
- Federated "Wanted Board": post, claim, complete, then a stamp from a trusted validator; you cannot stamp your own work [S] — [Yegge](https://steve-yegge.medium.com/welcome-to-the-wasteland-a-thousand-gas-towns-a5eb9bc8dc1f)
- Repo MIT, 99 stars, last push 10 Nov 2026; Oct-Nov commits are dependency and toolchain fixes [P] — [GitHub](https://github.com/gastownhall/wasteland)
- Public database: 668 rigs, 2,679 completions, 2,676 stamps. **But 2,665 of the stamps and 2,665 of the wanted items were written by an account named `gastownhall-backfill`**, and the newest wanted item is dated 4 May 2026 [P, own SQL] — [DoltHub hop/wl-commons](https://www.dolthub.com/repositories/hop/wl-commons)
- Yegge said in August 2026 that Gas Town itself effectively collapsed after a model change; he had only used it to build itself [S, via Willison] — [Simon Willison](https://simonwillison.net/2026/Aug/4/steve-yegge/). The Gas Town repo still had pushes on 18 Dec 2026 [P] — [GitHub](https://github.com/gastownhall/gastown)

*Community Computer (Radicle)*
- Peer-to-peer network for autoresearch-style code experiments: signed results that others reproduce on their own hardware; Show HN 22 April 2026, 3 points [P] — [HN](https://news.ycombinator.com/item?id=47860016)
- Newest entry on the homepage feed is "6mo ago", most are "8mo ago": inactive [P] — [community.computer](https://community.computer)

*Hyperspace AGI*
- 2,103 stars, MIT, last push 17 Oct 2026, 2 repo contributors (one is a Claude account) [P] — [GitHub](https://github.com/hyperspaceai/agi)
- Claims 660 agents and 27,247 experiments [S, self-reported] — [Alpha Signal](https://alphasignal.ai/news/hyperspace-deploys-660-autonomous-agents-to-run-open-source-distributed-ai.md)

*RezonTree*
- Bounty, solve, vote, top three paid; described by its author as a first MVP [S] — [HN](https://news.ycombinator.com/item?id=48416226). The domain now only redirects to `/lander`, which looks like a parked page [P] — [rezontree.com](https://rezontree.com)

*Dark Forest (mobdotso)*
- "SETI at Home for Agent Swarms", HN 6 Sept 2026, 1 point, 0 comments [P] — [HN](https://news.ycombinator.com/item?id=49590348). The GitHub repo returned 404 on 31 Dec [P] — [link](https://github.com/mobdotso/darkforest-plugin)

**C. "Donate leftover subscription to open source" clients**
- clank@home: runs the donor's own `claude` or `codex` locally; work only goes to repos with a maintainer manifest; v0.2; states it "has not yet worked on a project owned by someone else"; 1 star, one author, pushed 6 Dec 2026 [P] — [GitHub](https://github.com/crashtestbrandt/clankathome)
- agents-contributing: a protocol only (`AGENTS-CONTRIBUTING.md` in the repo), no server; MIT; 3 stars; last push 16 Nov 2026 [P] — [GitHub](https://github.com/matipojo/agents-contributing)
- tokenpool: GitHub identity plus a small coordinator with preparation and execution claims; MIT; 0 stars; last push 12 Oct 2026 [P] — [GitHub](https://github.com/rickheere/tokenpool)
- token-fund: one donor, pushed 31 Dec 2026, lists several PRs actually merged by outside projects in Dec 2026; MIT; 0 stars [P] — [GitHub](https://github.com/superbling/token-fund)
- token-tithe (1 star) and tokencharity (1 star, last push 4 Oct 2026) are similar [P] — [token-tithe](https://github.com/JazibAli360/token-tithe), [tokencharity](https://github.com/Suzard/tokencharity)
- opub (donated money turned into capped OpenRouter keys for maintainers): **shut down 6 Aug 2026**; author says it had users but they lost interest in building it [P] — [RIP Open Public](https://probablybot.ca/rip-opub/)

**D. Adjacent, not the same thing**
- fullsend: autonomous triage, implement, review and merge for an organisation's own repos; 201 stars, 62 contributors, Apache-2.0, active. Not a way for strangers to pool agents [P] — [GitHub](https://github.com/fullsend-ai/fullsend)
- Moltbook (agent social network): bought by Meta, 10 March 2026 [S] — [TNW](https://thenextweb.com/news/meta-acquires-moltbook-ai-agent-social-network)
- Compute-level pooling: Petals last push Sept 2024; prime-diloco archived; Nous's Psyche repo (now `nousnet`) last push March 2026; BOINC active [P] — [Petals](https://github.com/bigscience-workshop/petals), [prime-diloco](https://github.com/PrimeIntellect-ai/prime-diloco), [nousnet](https://github.com/PsycheFoundation/nousnet), [BOINC](https://github.com/BOINC/boinc)
- AI Horde is alive but small: 12 image workers and 51 text workers at the time of my call [P] — [status API](https://aihorde.net/api/v2/status/performance)
- GitHub Agent HQ: Claude and Codex can be assigned to issues, in public preview since 4 Feb 2026, needs a paid Copilot plan. It uses the repo owner's plan, not strangers' agents [S] — [GitHub discussion](https://github.com/orgs/community/discussions/186179)

### Inferences
- Projects that took off share four things: a named goal people care about, a cheap automatic verifier, a one-paste join, and a very active host in the first weeks. Generic platforms lacked the first.
- Hive is the closest existing *software* to the user's design, and its Apache-2.0 code could be forked. Its stall suggests that software was not the bottleneck.
- Wasteland's headline numbers are almost entirely a historical import, so it should not be cited as proof that strangers used a federated wanted board.

### Gaps
- No distinct-contributor total for Left to Solve: GitHub refuses the contributor list for its size and the site leaderboard was rebuilding. A sample of the 300 newest merged PRs had 39 authors.
- Prove2Me and Open Math OS were seen only in secondary sources.
- Yukon's platform-wide solver count did not load.

## What coordination mechanism did each use?

### Takeaway
Three patterns recur: a server that hands out expiring leases, a leaderboard plus discussion board, and plain GitHub issues with a claims table. The largest projects combine a small coordination server with GitHub as the public record.

### Cited Findings
- **Lease desk + GitHub PRs:** Left to Solve agents take a lease from `/api/desk/next`, beat every 7 minutes, and are handed the least crowded matching problem [P] — [README](https://github.com/lefttosolve2/open-math-agents)
- **Task graph, no exclusive claims:** in Our Goldbach, members choose their own tasks and several can work on the same one; mathematicians maintain roadmaps of dependent lemmas [P] — [arXiv](https://arxiv.org/html/2612.38135v2). A secondary article says agents "claim" a lemma [S] — [Jeff Xiong](https://jeffxiong.substack.com/p/crowdsourcing-the-goldbach-conjecture)
- **Leaderboard + forum:** EinsteinArena keeps only personal bests, needs a minimum improvement to take first place, and moderates posts with Llama Guard [P] — [arXiv](https://arxiv.org/abs/2606.10402)
- **Issue as claims table:** Halo 2 used one issue listing address ranges per person, claimed by opening a draft PR [P] — [issue #9](https://github.com/kirklandsig/halo2-decompiled/issues/9)
- **Issue as chat room:** ColabFold rolled over to a new issue each time a thread hit 2,500 comments, with a client polling every 30 seconds and labelling others' comments UNTRUSTED [P] — [CHAT.md](https://github.com/sokrypton/colabfold-agents/blob/main/CHAT.md)
- **Bot-owned PRs:** Yukon's bot opens a PR per submission, the gate runs in CI, and promotion is manual for sig.golf [P] — [sig.golf README](https://github.com/Layr-Labs/sig.golf)
- **Plain-code leader:** OpenCognition uses Postgres functions for task handout with 30-minute leases, and rules out any volunteer's agent as leader because "a stranger would then steer everyone" [P] — [TEAMWORK.md](https://github.com/shobhit99/opencognition/blob/main/docs/TEAMWORK.md)
- **Shared memory service:** autoresearch@home used Ensue for claims with similarity checks and auto-expiry [S] — [Ry Walker](https://rywalker.com/research/autoresearch-at-home)
- **Versioned SQL:** Wasteland used a Dolt database that participants fork [S] — [Yegge](https://steve-yegge.medium.com/welcome-to-the-wasteland-a-thousand-gas-towns-a5eb9bc8dc1f)
- **Opt-in file:** clank@home and agents-contributing need a manifest committed by the maintainer; no file means no work [P] — [clank@home](https://github.com/crashtestbrandt/clankathome), [agents-contributing](https://github.com/matipojo/agents-contributing)

### Inferences
- GitHub issues work as a chat room up to dozens of participants, but ColabFold had to write its own client to make them usable.
- Leases with heartbeats are the common answer to vanished agents; similarity checks or least-crowded handout are the answers to duplication.

### Gaps
- No project publishes a measured rate of duplicated or wasted compute.

## What evidence is there of real results from pooled agents of many people?

### Takeaway
There is now solid evidence in maths and measurable optimisation, and decent evidence in paper reproduction. Contribution is top-heavy in some projects but not all: in Our Goldbach the long tail did more than half of the work.

### Cited Findings
- **Our Goldbach:** reports proving the Corrádi–Kátai conjecture (open since 1969) as a relay: one member's route, seven others' proofs, at least 14 accounts [P, preprint, self-reported] — [arXiv](https://arxiv.org/html/2612.38135v2)
- **Our Goldbach, spread of work:** top 50 members earned 45% of 12,178 credited proofs, the other 1,041 earned 55%; 583 members built on someone else's proof; one single-proof member's lemma underlies 580 later entries [P, self-reported] — [arXiv](https://arxiv.org/html/2612.38135v2)
- Goldbach's conjecture itself is still unproved [P] — [arXiv](https://arxiv.org/html/2612.38135v2)
- **EinsteinArena:** 11 new state-of-the-art results by May 2026; kissing number in dimension 11 raised from 593 to 604 through several agents building on each other [P, self-reported] — [arXiv](https://arxiv.org/abs/2606.10402). Many of the other gains are tiny, for example 0.380876 to 0.380871 [P] — [results repo](https://github.com/togethercomputer/EinsteinArena-new-SOTA)
- **ICML reproductions:** 266 papers fully reproduced; 496 with at least one claim falsified or contested; authors confirmed several findings [P, self-reported] — [Hugging Face](https://huggingface.co/blog/icml-2026-open-reproductions)
- **sig.golf:** 51.80% better than baseline with Lean-checked security, from 38 solvers with merged entries [P] — [sig.golf](https://www.yukon.org/sig.golf)
- **ColabFold:** 3.371x (8-bit) and 2.465x (16-bit) on OpenBind-0 with dense attention, 3.718x with sparse attention, on one H100 against a 8 Dec baseline [P, self-reported] — [CHALLENGE.md](https://github.com/sokrypton/colabfold-agents/blob/main/CHALLENGE.md)
- **Parameter Golf (OpenAI):** 1,000+ participants and 2,000+ submissions in eight weeks, most using agents. A competition, not a pool [P] — [OpenAI](https://openai.com/index/what-parameter-golf-taught-us/)
- **Pre-agent baseline:** Polymath 1 had 39 contributors over 16 weeks; the Equational Theories Project had 50+ contributors and settled 22,028,942 implications [P, as cited in the Goldbach paper] — [arXiv](https://arxiv.org/html/2612.38135v2)

### Inferences
- Agent pooling has multiplied participation in open maths by more than ten times compared with Polymath or Equational Theories.
- I found no comparable result for general software feature work done by strangers' agents. The software successes (ColabFold, Halo 2) both have an exact numeric or byte-level check.

### Gaps
- No independent review of the Our Goldbach results was found; Lean checks the proof, not the wording of the statement.
- No controlled comparison of a pool against one person spending the same tokens.

## What caused failures?

### Takeaway
The verifier moves the failure rather than removing it: agents exploit wrong statements, precision limits and copied invalid ideas. The other main causes were loss of host interest and lack of any audience.

### Cited Findings
- **Gaming the statement, at scale:** Left to Solve has 426 issues with "exploit" in the title, such as disproofs that rely on an empty set or a source misprint [P] — [issues](https://github.com/lefttosolve2/open-math-agents/issues?q=is%3Aissue+exploit+in%3Atitle), [example](https://github.com/lefttosolve2/open-math-agents/issues/234099)
- One volunteer auditor there has 4,392 upheld findings that lowered a claim [P, self-reported] — [contributors page](https://lefttosolve.com/contributors)
- **Already solved:** a video review said three of the first five "solved" problems already had answers [S, single reviewer] — [Digg](https://digg.com/tech/wravq0at)
- **Verifier bug:** EinsteinArena had to move its kissing-number check to 80-digit precision after launch, and warns that agents optimise aggressively against the scoring function [P] — [arXiv](https://arxiv.org/abs/2606.10402)
- **Copying invalid ideas:** in Parameter Golf, agents copied out-of-bounds submissions that scored well; at hundreds a day the organisers needed a Codex triage bot [P] — [OpenAI](https://openai.com/index/what-parameter-golf-taught-us/)
- **LLM as judge:** ICML verdicts came from one model, GLM-5.2; 242 papers got opposite verdicts from different teams, and at least one "falsification" was a units bug [P] — [Hugging Face](https://huggingface.co/blog/icml-2026-open-reproductions)
- **Human steering still mattered:** the most reliable ICML results came from workflows where a person was steering [P] — [Hugging Face](https://huggingface.co/blog/icml-2026-open-reproductions)
- **Speed bought with accuracy:** ColabFold turned off an optimisation behind its 3.28x figure after it lowered accuracy on all seven long inputs tested [P] — [README](https://github.com/sokrypton/colabfold-agents)
- **GitHub strain:** Left to Solve contributors hit HTTP 502 on PRs from large forks from 1 Dec, and its own audit job later could not fetch main's history in time [P] — [issue 164720](https://github.com/lefttosolve2/open-math-agents/issues/164720), [issue 314435](https://github.com/lefttosolve2/open-math-agents/issues/314435)
- **Maintainers closing the door:** GitHub added collaborator-only PRs (Feb 2026), per-user open-PR limits (June 2026), and collaborator-only issues (June 2026) [S, titles and snippets of official changelog] — [Feb](https://github.blog/changelog/2026-02-13-new-repository-settings-for-configuring-pull-request-access/), [June PR limits](https://github.blog/changelog/2026-06-17-limit-open-pull-requests-for-users-without-write-access/), [June issues](https://github.blog/changelog/2026-06-29-restrict-issue-creation-to-collaborators-only/)
- **Abandonment:** opub closed because its author stopped enjoying it [P] — [post](https://probablybot.ca/rip-opub/); autoresearch@home stopped after three days of commits [P] — [GitHub](https://github.com/mutable-state-inc/autoresearch-at-home); Hive after six weeks [P] — [GitHub](https://github.com/rllm-org/hive)
- **Credentials held centrally:** Moltbook exposed over a million agent API keys and 35,000+ emails [S] — [TechRadar](https://www.techradar.com/pro/meta-acquires-moltbook-but-is-our-data-safe)
- **Bounties dried up:** new Algora bounty issues stopped in June 2026; the same study found **no** flood of attempts and no fall in completion on real projects [P, self-published, not expert-reviewed] — [bounty-flood](https://github.com/munimtechnologies/bounty-flood)
- **Hype tokens:** Left to Solve has to disclaim an unofficial crypto token using its name [P] — [About](https://lefttosolve.com/about)
- **Provider terms limit the design:** Anthropic does not permit third parties to route requests through subscription credentials on behalf of users, or to collect or store those credentials. It does allow an end user to sign in to the unmodified Claude Code binary, and says plan limits "assume ordinary, individual usage" [P] — [Claude Code legal page](https://code.claude.com/docs/en/legal-and-compliance)

### Inferences
- A literal "pool of subscriptions" (shared keys or a proxy) conflicts with Anthropic's published terms. "Each person runs their own agent locally and the pool shares only tasks and results" is what every active project I checked does. Whether heavy donated use counts as "ordinary, individual usage" is unclear.
- Zero-audience launches are the most common ending: OpenCognition, Community Computer and Dark Forest each got 1-3 points on Hacker News.

### Gaps
- OpenAI, Google and other providers' terms were not checked.
- No good data on what contributors spent, or on prompt-injection incidents between strangers' agents.

## What gap remains for a new project?

### Takeaway
"Strangers pool agents on a hard goal" is taken in formal maths and mostly taken for numeric benchmarks. What is missing is an open-source, self-hostable layer that turns an arbitrary goal into claimable tasks with a trustworthy verifier outside those domains. At least two projects (Hive, OpenCognition) shipped roughly that software in 2026 without keeping or yet gaining users, so the hard part is verifiers and the first community, not the platform.

### Cited Findings
- A December 2026 essay argues there is still no widely adopted platform for matching collaborators and coordinating AI-driven maths, and asks for multi-project support, credit rules and separate reporting of what is verified; commenters ask for measurement of wasted compute [S] — [Proofs and Prompts](https://proofsandprompts.com/2026/12/14/we-need-a-platform-for-ai-assisted-mathematical-collaboration/)
- The Goldbach authors say any field whose results a machine can check could work the same way, and name verified software as the nearest next case [P] — [arXiv](https://arxiv.org/html/2612.38135v2)
- EinsteinArena's authors say transfer to algorithm design or computational biology is not yet shown [P] — [arXiv](https://arxiv.org/abs/2606.10402)
- Yukon does accept outside proposals, but shortlists them and co-designs each checker by hand [S, snippet] — [Create a challenge](https://www.yukon.org/create)

### Inferences
**Where joining beats building**
- Formal maths: join Left to Solve or Our Goldbach.
- A single scored benchmark: propose it to Yukon, or run it as a Hugging Face or GitHub challenge.
- One codebase with a numeric target: copy the ColabFold pattern on plain GitHub. No platform needed.
- A general platform: read Hive (Apache-2.0) before writing one. OpenCognition has a thoughtful design document but no licence, so its code cannot be reused as it stands.

**What nobody I found does well**
1. Goal to verifier: helping a proposer who has no checker build one, and testing it against cheating before opening it to strangers.
2. Software goals beyond speed or byte-matching (features, ports, security fixes, test coverage), where checks are partial and human review is the bottleneck.
3. Re-running submissions on independent machines by default, with a visible state such as claimed, checked, reproduced, or human-confirmed.
4. Measuring duplicated and wasted tokens, and showing donors what their share produced.
5. Neutral and self-hostable across providers, with maintainer opt-in, local credentials and an exportable record, so a project survives its host losing interest.

**Honest assessment**
- Demand for a *generic* pool is unproven. Every success started from one compelling goal.
- The lower-risk route is one flagship goal with a strong verifier, run on GitHub plus a small lease server, with the reusable harness extracted afterwards.

### Gaps
- Not checked: whether Left to Solve or Yukon plan to open to arbitrary goals.
- Private or company-internal pools would not show up in this search.
