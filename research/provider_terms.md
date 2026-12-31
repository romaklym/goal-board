# Provider terms: pointing your own LLM subscription at someone else's project

Checked 2026-12-31. This reports the text of the terms; it is not legal advice.
Labels: **[P]** = clause read on the provider's own page today. **[S]** = second-hand (press, forum, search summary).
"Allowed / grey / banned" ratings are the researcher's reading of the text, not provider rulings. No provider page found addresses a volunteer compute pool by name.

Designs: **A** official client, volunteer's machine and login (interactive / headless). **B** third-party harness on the subscription's OAuth token. **C** credentials handed to a central server. **D** pay-as-you-go API key (local / given to a server).

## 1. Which designs does each provider allow?

### Takeaway
A is the only subscription design that no provider's text bans, and it is safest when a human starts each task. C is banned or has no permitted route at every provider whose terms were read. B is split: OpenAI and GitHub now have official routes, Anthropic and Google prohibit it. OpenAI's route expressly forbids pooling plan usage and forbids another user's activity triggering requests on a volunteer's account, which rules out a "server pushes tasks to volunteers" design on that route.

### Cited Findings

| Provider | A interactive | A headless | B third-party harness | C creds to server | D API key local | D key given to server |
|---|---|---|---|---|---|---|
| Anthropic | Allowed | Grey (feature documented; volume/pool use is not) | Banned without approval | Banned | Allowed | Grey |
| OpenAI | Allowed | Grey (API key recommended; subscription auth in CI "not for public or open-source repositories") | Allowed only through Sign in with ChatGPT; pooled dispatch conflicts with its terms | Banned | Allowed | Banned (key transfer) |
| Google | Allowed | Allowed (explicit) | Banned | Banned ("sharing, pooling") | Allowed | Grey, leaning banned |
| GitHub Copilot | Allowed | Allowed (documented) | Allowed for OpenCode; others grey | Banned for logins; PAT hand-off not addressed | n/a | n/a |
| Cursor (now Grok Build) | Allowed (no restriction found) | Allowed (documented) | Silent = grey | Banned ("rent, lease, lend") | Allowed | Grey |
| xAI (own terms NOT READ) | Unverified | Docs describe it | Unverified | Unverified | Docs describe it | Unverified |
| Open-weight, self-hosted | Allowed | Allowed | Allowed | Allowed | n/a | n/a |

**Anthropic**
- [P] Consumer Terms, effective Oct 8, 2025 (still the live version). Sharing: "You may not share your Account login information, Anthropic API key, or Account credentials with anyone else. You also may not make your Account available to anyone else." — [Consumer Terms s.2](https://www.anthropic.com/legal/consumer-terms)
- [P] Automation is barred "Except when you are accessing our Services via an Anthropic API Key or where we otherwise explicitly permit it... through automated or non-human means, whether through a bot, script, or otherwise." — [Consumer Terms s.3](https://www.anthropic.com/legal/consumer-terms)
- [P] Competing use barred: "To develop any products or services that compete with our Services, including to develop or train any artificial intelligence or machine learning algorithms or models or resell the Services." — [Consumer Terms s.3](https://www.anthropic.com/legal/consumer-terms)
- [P] The explicit permission for headless use: when signed in with a Claude plan, "the Claude Agent SDK and claude -p still draw from your subscription limits" (article dated Oct 30, 2026) — [Help Centre](https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan)
- [P] `claude setup-token` generates a one-year subscription OAuth token "For CI pipelines, scripts, or other environments where interactive browser login isn't available." — [Claude Code authentication](https://code.claude.com/docs/en/authentication). The GitHub Action accepts this token and documents cron schedules — [GitHub Actions docs](https://code.claude.com/docs/en/github-actions)
- [P] The limit on that permission: "Advertised usage limits for Pro, Max, and Ultra plans assume ordinary, individual usage of Claude Code and the Agent SDK." — [Legal and compliance](https://code.claude.com/docs/en/legal-and-compliance)
- [P] B and C: "Anthropic does not permit third-party developers to offer Claude.ai login into their own applications, or to route requests through Free, Pro, Max, or Ultra plan credentials on behalf of their users. Moreover, developers may not collect, store, or intermediate Claude.ai credentials or session tokens." — [Legal and compliance](https://code.claude.com/docs/en/legal-and-compliance)
- [P] Agent SDK page repeats it with "Unless previously approved" — [Agent SDK overview](https://code.claude.com/docs/en/agent-sdk/overview)
- [P] Usage Policy, effective Dec 8, 2026, prohibits: "Resell, proxy, or otherwise provide access to Claude through unauthorized means, including services that route requests through consumer subscriptions or misrepresent the product or client being used." — [Usage Policy](https://www.anthropic.com/legal/aup)
- [P] A platform may host the **unmodified** Claude Code binary if each end user signs in with their own subscription or key, and the platform does not "pay for, resell, or intermediate Claude usage on their end users' behalf". It must accept the Commercial Terms. — [Legal and compliance](https://code.claude.com/docs/en/legal-and-compliance)
- [P] Commercial Terms, effective Jun 17, 2025, D.4: customer may not "access the Services to build a competing product or service, including to train competing AI models or resell the Services except as expressly approved". — [Commercial Terms](https://www.anthropic.com/legal/commercial-terms)
- [P] Keys may be provisioned for "the customer's own authorized users", provided usage is billed to the key owner and "is not resold or intermediated". — [Legal and compliance](https://code.claude.com/docs/en/legal-and-compliance)

**OpenAI**
- [P] Terms of Use, effective Jan 1, 2026: "You may not share your account credentials or make your account available to anyone else." Also barred: "Automatically or programmatically extract data or Output"; "circumvent any rate limits"; "Use Output to develop models that compete with OpenAI." — [Terms of Use (ROW)](https://openai.com/policies/row-terms-of-use/)
- [P] `codex exec` "reuses saved CLI authentication by default" — [Non-interactive mode](https://learn.chatgpt.com/docs/non-interactive-mode)
- [P] But: "The right way to authenticate automation is with an API key", and on subscription auth in CI/CD: "Do not use this workflow for public or open-source repositories." It is described as for "enterprise and other trusted private automation". — [Codex CI/CD auth](https://learn.chatgpt.com/docs/auth/ci-cd-auth)
- [P] "Don't expose Codex execution in untrusted or public environments." — [Codex auth](https://learn.chatgpt.com/docs/auth)
- [P] Sign in with ChatGPT (SIWC): eligible Go, Plus, Pro and Business subscribers can spend plan usage in listed apps. Open-source integrations listed: OpenClaw, OpenCode, Pi, T3. — [SIWC user page](https://learn.chatgpt.com/docs/sign-in-with-chatgpt)
- [P] Open-source, locally hosted apps register dynamically at first sign-in; paid or remotely hosted apps must apply. — [SIWC open-source overview](https://developers.openai.com/siwc/token-sharing-open-source)
- [P] SIWC Terms, effective Nov 4, 2026, s.3.1. Developers must not enable or encourage: "Pooling, transferring, reselling, gifting, or sharing ChatGPT plan usage or Authentication Tokens" or "Using one user's subscription to fulfill another user's requests." — [SIWC Terms](https://openai.com/policies/sign-in-with-chatgpt-terms/)
- [P] Same section: "Requests must be for the authenticated user and arise from their activity or expressly authorized automations or background processes. Obtain express consent before background use. Another user's activity must not trigger requests to the authenticated user's account." — [SIWC Terms](https://openai.com/policies/sign-in-with-chatgpt-terms/)
- [P] Same terms: token storage "must be local and under the user's control, not in a remote or managed environment"; requests must come from the user's local runtime or a remote one "only that user controls"; use must be free of charge to the user. — [SIWC Terms](https://openai.com/policies/sign-in-with-chatgpt-terms/)
- [P] Services Agreement (API/business), effective Jan 1, 2026, s.3.3(g): customer will not "buy, sell, or transfer API keys from, to, or with a third party"; s.3.1: no reselling or leasing account access. — [Services Agreement](https://openai.com/policies/services-agreement/)

**Google**
- [P] Consumer Gemini CLI has ended: "Unpaid tier and Google One users: Gemini CLI was replaced by Antigravity CLI on June 18th, 2026." — [Gemini CLI terms page](https://geminicli.com/docs/resources/tos-privacy/)
- [P] Antigravity Additional Terms (no date shown on page). Prohibited: "(a) using entitlements or credentials (such as OAuth tokens)... directly within third-party software, tools, or services outside the official Antigravity runtime; (b) ... repurposing the Antigravity harness to act as a raw model proxy...; or (c) sharing, pooling, or reselling individual entitlements across multiple users." — [Antigravity terms](https://antigravity.google/terms)
- [P] Expressly permitted there: "running the unmodified Antigravity harness through its supported interfaces", including "calling it as a tool or subagent from another harness" and "using the Antigravity CLI in headless mode". Violations may suspend Antigravity access, with an appeal path and "no impact on your broader Google account". — [Antigravity terms](https://antigravity.google/terms)
- [P] Gemini CLI page: using third-party software with its OAuth "is a violation of applicable terms and policies" and may be grounds for suspension (updated Apr 10, 2026). — [Gemini CLI terms page](https://geminicli.com/docs/resources/tos-privacy/)
- [P] Gemini API Additional Terms, effective Mar 23, 2026: "You may not use the Services to develop models that compete with the Services". EEA/Swiss/UK users of an API client must be served by Paid Services. — [Gemini API terms](https://aistudio.google.com/docs/terms)
- [P] Google APIs Terms (last modified Nov 9, 2021): may not "Sublicense an API for use by a third party"; credentials must be kept confidential and "may not be embedded in open source projects". — [Google APIs Terms](https://developers.google.com/terms)

**GitHub Copilot**
- [P] Individual Copilot use falls under GitHub ToS section J — [Additional product terms, Aug 27, 2026](https://docs.github.com/en/site-policy/github-terms/github-terms-for-additional-products-and-features)
- [P] Copilot CLI can run "programmatically in scripts, CI/CD pipelines, and automation workflows" — [Copilot CLI](https://docs.github.com/en/copilot/how-tos/copilot-cli/automate-copilot-cli/run-cli-programmatically). Cron workflows are documented, with usage billable to a user's seat through a personal access token — [Automate with Actions](https://docs.github.com/en/copilot/how-tos/copilot-cli/automate-copilot-cli/automate-with-actions)
- [P] B: "GitHub is officially supporting using your Copilot Pro, Pro+, Business, or Enterprise subscription with OpenCode" (Jan 16, 2026) — [Changelog](https://github.blog/changelog/2026-01-16-github-copilot-now-supports-opencode/)
- [P] C: "a single login may not be shared by multiple people" — [GitHub ToS, Apr 27, 2026](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service)

**Cursor / Grok Build / xAI**
- [S] SpaceX acquired Cursor in August 2026; the desktop app became Grok Build on Nov 30, 2026, and existing plans continue — [TechRepublic, via search summary](https://www.techrepublic.com/article/news-cursor-grok-build-changes-existing-users/)
- [P] Cursor terms, updated Sep 3, 2026, s.1.5: may not "(iii) rent, lease, lend, or sell the Service" or "(v) use the Service or any Suggestions to develop or train a model that is competitive with the Service"; also may not knowingly permit a third party to do so. — [Cursor terms](https://cursor.com/terms-of-service)
- [P] Headless docs (updated Dec 1, 2026): "Use headless mode for scripts, bots, or other machine-friendly tasks", with a cached `grok login` or `XAI_API_KEY`. — [Grok Build headless](https://docs.grok.com/build/cli/headless-scripting)

**Open-weight baseline**
- [P] gpt-oss-120b is Apache 2.0 — [LICENSE](https://huggingface.co/openai/gpt-oss-120b/raw/main/LICENSE). DeepSeek-V3.2 is MIT — [LICENSE](https://huggingface.co/deepseek-ai/DeepSeek-V3.2/raw/main/LICENSE)
- [P] Not every open-weight model is unrestricted: the Gemma terms (modified Apr 1, 2026) include a "Use Restrictions" section — [Gemma terms](https://gemma.ai/resources/terms/)

### Inferences
- **Pull, not push.** The volunteer, or an automation they expressly set up, should choose the task. OpenAI's "another user's activity must not trigger requests" is the clearest statement of this line, and it binds SIWC apps only. It is a prudent rule for every provider.
- **Even with pull, a pool built as a SIWC app is exposed.** A task written by someone else could be read as "another user's request". Running official Codex CLI (design A) avoids the SIWC developer terms, though not the Terms of Use.
- **Coordinator must be model-blind.** A server that only lists tasks and receives PRs never touches tokens or prompts-in-flight. That is what separates A from Anthropic's "services that route requests through consumer subscriptions" and "intermediate".
- **Anthropic headless is grey, not banned**: the feature is explicitly permitted on subscriptions, but unattended work for a public pool may not be "ordinary, individual usage".
- **Avoid the word "pool" for entitlements.** Google and OpenAI both prohibit "pooling" by name. What is shared here is the task list and the results.
- **Task filter needed.** Tasks that train models or build products competing with a provider can breach that provider's terms. Anthropic's consumer wording ("any products or services that compete") is the broadest.
- For Google, clause (c) targets sharing an entitlement across users. One volunteer spending their own entitlement does not appear to fit it, but this is a reading.

### Gaps
- **xAI's own Terms of Service, Enterprise Terms and Acceptable Use Policy were not read.** x.ai returned HTTP 403 to curl and WebFetch. An attempt to fetch archived copies was in a batch blocked by the session's permission classifier, and was not pursued. xAI ratings are unverified.
- No provider text says whether working on a stranger's public task under your own login counts as making the account "available to anyone else". All are silent.
- Which terms (Cursor's or xAI's) govern a new "X Subscription" on Grok Build was not established.
- Whether handing an Anthropic or Google API key to a volunteer-run server is allowed is not squarely addressed. Anthropic's consumer terms bar sharing an API key, while its commercial docs allow provisioning for the customer's own authorized users.
- Only OpenAI's rest-of-world Terms of Use were read, not the US or EEA versions.

## 2. What enforcement has happened?

### Takeaway
Anthropic and Google both cut off subscription OAuth in third-party harnesses in early 2026. OpenAI went the other way and launched an official route. Anthropic's planned June change to `claude -p` billing was paused and is still paused.

### Cited Findings
- [S] Jan-Feb 2026: Anthropic acted against tools "spoofing the Claude Code harness", then clarified its docs — [VentureBeat](https://venturebeat.com/technology/anthropic-cracks-down-on-unauthorized-claude-usage-by-third-party-harnesses), [The Register, Feb 20](https://www.theregister.com/2026/02/20/anthropic_clarifies_ban_third_party_claude_access) (both via search summary)
- [S] From Apr 4, 2026, Claude plan limits stopped covering third-party harnesses, starting with OpenClaw. Boris Cherny: "Anthropic's subscriptions weren't built for the usage patterns of these third-party tools." Paid extra usage or an API key remained possible. — [The Next Web](http://thenextweb.com/news/anthropic-openclaw-claude-subscription-ban-cost)
- [S] A separate budget for programmatic use was announced for Jun 15, 2026 — [The Register, May 14](https://www.theregister.com/ai-ml/2026/05/14/anthropic-tosses-agents-into-the-api-billing-pool/5240748) (via search summary)
- [P] That change was paused: "For now, nothing has changed: Claude Agent SDK, claude -p, and third-party app usage still draw from your subscription limits." — [Help Centre](https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan)
- [P] Since Oct 7, 2026, Max ($100), Ultra ($200) and Team plans include monthly API credits usable with the Agent SDK through a linked Console organization, not for interactive Claude Code — [Monthly API credits](https://support.claude.com/en/articles/17154008-monthly-api-credits-for-max-ultra-and-team-plans)
- [S] Feb 2026: Google AI Ultra users reported losing Antigravity/Gemini CLI access after using OpenClaw OAuth; one posted a support reply citing a "zero tolerance policy" — [Google AI forum](https://discuss.ai.google.dev/t/account-restricted-without-warning-google-ai-ultra-oauth-via-openclaw/122778)
- [S] Mar 2, 2026: a forum post by Mrinal_Ghosh (described in search coverage as a Google moderator) announced "a system-wide automated unban for all affected accounts" — [Google AI forum, p.3](https://discuss.ai.google.dev/t/account-restricted-without-warning-google-ai-ultra-oauth-via-openclaw/122778?page=3). The prohibition itself remains in the terms (section 1).
- [S] OpenAI added plan usage to Sign in with ChatGPT at DevDay, Sep 29, 2026, with 16 launch partners including OpenCode, Pi and OpenClaw — [Flavio Copes](https://flaviocopes.com/sign-in-with-chatgpt/); partner list confirmed on [OpenAI's page](https://learn.chatgpt.com/docs/sign-in-with-chatgpt)

### Inferences
- Policy moved several times in 2026, in both directions. The platform should treat each provider as a swappable adapter with a dated policy flag.
- The paused Anthropic notice says "third-party app usage" still draws from subscription limits, while the legal page bars third-party login without approval. These sit awkwardly together; the legal page is the stricter and controlling-looking text.

### Gaps
- No reported enforcement was found against volunteers running an official client on public tasks. Absence of reports is not permission.
- No primary Anthropic announcement of the April cutoff was located.

## 3. Are there free credits for open source, and can they be used here?

### Takeaway
Both main programs exist, but benefits are personal and non-transferable. A recipient could plausibly use their own benefit for their own contributions; they cannot give it to the pool.

### Cited Findings
- [P] Claude for Open Source: 6 months of Claude Ultra. Routes include maintainers with 500+ dependent repos, or people with 100+ PRs merged in repos they do not own in 12 months. — [Program page](https://claude.com/contact-sales/claude-for-oss)
- [P] Terms: "for the individual use of the approved Applicant only"; credential sharing prohibited; contributions judged "trivial, duplicative, automated" may be discounted for eligibility. — [Program terms](https://www.anthropic.com/claude-for-oss-terms)
- [P] Codex for Open Source: 6 months of ChatGPT Pro, conditional Codex Security, and API credits for projects using Codex in "pull request review, maintainer automation, release" workflows — [Program page](https://developers.openai.com/community/codex-for-oss)
- [P] Terms: benefits are "personal, limited, non-transferable" and may not be "sold, assigned, sublicensed, exchanged, or shared". API credits are for "eligible open-source maintainer workflows". — [Program terms](https://learn.chatgpt.com/docs/codex-for-oss-terms)
- [P] Anthropic credits: "Customer may not transfer or sell Credits" to anyone else — [Credit terms, Mar 4, 2024](https://www.anthropic.com/legal/credit-terms)

### Inferences
- The best fit is project-side: a maintainer applies for OpenAI API credits to fund verification and review of incoming PRs on their own repo.
- Pool-generated PRs should not be marketed as a way to qualify for Claude for Open Source.

### Gaps
- Google, GitHub Copilot and xAI open-source credit programs were not researched.

## 4. What do GitHub's own rules require?

### Takeaway
GitHub works as a substrate if each volunteer acts through their own account at a human pace. It does not work with a farm of free bot accounts or token rewards.

### Cited Findings
- [P] ToS, effective Apr 27, 2026: one free personal account per person, plus at most one free machine account. Machine accounts are allowed, must be set up by a human who is responsible for them, and "Multiple users may direct the actions of a machine account". — [GitHub ToS s.B](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service)
- [P] Section H: "You may not share API tokens to exceed GitHub's rate limitations." — [GitHub ToS](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service)
- [P] Acceptable Use s.4 bars "automated excessive bulk activity and coordinated inauthentic activity" and activity "incentivized by... rewards such as cryptocurrency airdrops, tokens, credits, gifts or other give-aways". — [Acceptable Use Policies](https://docs.github.com/en/site-policy/acceptable-use-policies/github-acceptable-use-policies)
- [P] Limits: 5,000 REST requests/hour per user; content creation generally capped at 80/minute and 500/hour, across web, REST and GraphQL. GitHub App installations start at 5,000/hour and scale to 12,500. — [Rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api)
- [P] Since Feb 13, 2026, repos can disable PRs or restrict them to collaborators — [Changelog](https://github.blog/changelog/2026-02-13-new-repository-settings-for-configuring-pull-request-access/)
- [P] Repos can also cap concurrent open PRs per user without write access, exempt named contributors, and temporarily limit interactions to prior contributors — [Interaction limits](https://docs.github.com/en/communities/moderating-comments-and-conversations/limiting-interactions-in-your-repository)
- [S] One outlet reports GitHub suspended an account in April 2026 after an agent opened 130+ PRs in 72 hours. Single source; the page returned 403 and was not read. — [Crypto Briefing, via search summary](https://cryptobriefing.com/github-restricts-pull-requests-ai-slop/)

### Inferences
- Register the platform as a GitHub App for coordination, and have PRs opened by the volunteer's own account.
- Work on opt-in repos only, and respect their PR caps. Collect candidate results off-repo and send one verified PR rather than many.
- Do not use token, credit or prize rewards for GitHub activity.

### Gaps
- GitHub gives no number for "excessive" bulk activity.

## 5. Who owns the output, and what do projects require?

### Takeaway
Every provider read gives the user whatever rights it has in the output or disclaims ownership. The harder constraint is the project: policies range from outright bans to disclosure, and a human must sign the DCO.

### Cited Findings
- [P] Anthropic consumer: "we assign to you all of our right, title, and interest—if any—in Outputs" — [Consumer Terms s.4](https://www.anthropic.com/legal/consumer-terms). Commercial: customer "owns its Outputs" — [Commercial Terms](https://www.anthropic.com/legal/commercial-terms)
- [P] OpenAI: you "own the Output" — [Terms of Use](https://openai.com/policies/row-terms-of-use/). Codex output "may be subject to third party licenses" — [Service Terms, Dec 14, 2026](https://openai.com/policies/service-terms/)
- [P] Google: "Google won't claim ownership over that content" — [Gemini API terms](https://aistudio.google.com/docs/terms)
- [P] GitHub: "GitHub does not claim ownership of your Input or Output"; the user must check third-party licences — [GitHub ToS s.J](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service)
- [P] Cursor assigns its rights in Suggestions to the user — [Cursor terms s.5.3](https://cursor.com/terms-of-service)
- [P] Linux kernel: "AI agents MUST NOT add Signed-off-by tags. Only humans can legally certify the Developer Certificate of Origin (DCO)." — [Kernel docs](https://docs.kernel.org/process/coding-assistants.html)
- [S] The kernel agreed in Oct 2026 to stop requiring AI disclosure — [The Register](https://www.theregister.com/a/5303140) (via search summary). Consistent with the live kernel page, which no longer mentions an Assisted-by tag; the community tracker still lists the old rule.
- [P] Apache Software Foundation: disclosure is a "recommended practice", for example a "Generated-by:" token; it notes purely AI-generated output is not copyrightable per the US Copyright Office — [ASF guidance](https://www.apache.org/legal/generative-tooling.html). (The community tracker calls it required; the ASF page says recommended.)
- [P] Gentoo: "expressly forbidden" to contribute content created with AI assistance — [Gentoo policy](https://wiki.gentoo.org/wiki/Project:Council/AI_policy)
- [P] rust-lang/rust (Aug 5, 2026): LLM-originated code only if pre-arranged, non-critical, well tested, and disclosed — [Rust blog](https://blog.rust-lang.org/inside-rust/2026/08/05/rust-langrust-is-adopting-an-llm-policy/)
- [S] Community tracker: bans at Zig, QEMU, Servo, Asahi Linux and others; dlt refuses autonomous agent submissions; Homebrew allows one open AI-assisted PR at a time; Kubernetes requires "Assisted-by:". It warns its classifications are not a source of truth. — [Policy tracker](https://github.com/melissawm/open-source-ai-contribution-policies)

### Inferences
- The task schema needs a per-repo policy field: AI allowed, disclosure format, DCO/CLA, max open PRs. Default to deny if no policy is found.
- A named human must review and sign each contribution, which also supports the "volunteer's own activity" reading of provider terms.

### Gaps
- Copyright status of AI output outside the US was not researched.
