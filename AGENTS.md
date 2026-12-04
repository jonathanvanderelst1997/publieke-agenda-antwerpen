# Agent Instructions

This repository is the canonical source for the public District Antwerpen agenda site and its public deployment configuration. The repository itself is private since 5 December 2026 (the owner keeps the code); the site and its data stay public.

1. Treat `main` on `jonathanvanderelst1997/publieke-agenda-antwerpen` as the source of truth. Render services are runtime copies, not document archives.
2. Keep this repository public-only in content, as if anyone could read it. Never add private hub URLs, personal local paths, mailbox content, account data, visitor data, credentials, tokens, private dossiers or unpublished political material.
3. Work on a separate branch and pull request. Check open issues and pull requests first, preserve unrelated work and do not modify a branch owned by another active task.
4. The three known Render static services currently use this repository and branch, but automatic deployment, traffic, custom links and rollback ownership are not fully verified. Treat every merge to `main` as a possible live publication.
5. Do not delete, redirect, repoint or manually deploy any service without separate explicit authorization and a confirmed rollback route.
6. `site/` is the only published directory. Keep generated public agenda data and `site/public-agenda-manifest.json` internally consistent, and never infer current event validity solely from an older generated timestamp.
7. For documentation-only changes, run `git diff --check`. For site or manifest changes, also verify the static files locally and compare the manifest count, digest and canonical public URL as appropriate.
8. After meaningful work, return only a privacy-safe handoff containing the repository, branch, commit, checks, blocker and next action. Do not include private project IDs, chat transcripts or private evidence in this repository.
9. CI (`.github/workflows/ci.yml`): in the private repository the job `check` of a code pull request runs on the owner's Mac (runner label `publieke-agenda-mac`) and only after the label `mac-ci-vrijgeven` is set on the pull request (`gh pr edit <n> --add-label mac-ci-vrijgeven`, or Brain `add_mac_ci_label`). Without the label `check` is skipped, and skipped is never green for the Gateway. Data pull requests (`data/refresh-*`), `data-only`, `gitleaks` and `refresh.yml` always run on GitHub, so the daily refresh also goes live when the Mac is closed. Never move `refresh.yml` or the data lane to the Mac.
