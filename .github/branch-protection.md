# Branch Protection Configuration for `main`
#
# Apply this in GitHub → Settings → Branches → Add rule for `main`.
# This file documents the required settings; it is not automatically applied.
# A future task (0.5) will automate this via the GitHub API or terraform-github.
#
# Required status checks (must all pass before merge):
#   - Lint Python (ruff)            [ci.yml / lint-python]
#   - Lint Go (golangci-lint)       [ci.yml / lint-go]
#   - Lint Frontend (ESLint + tsc)  [ci.yml / lint-frontend]
#   - Python Unit Tests             [ci.yml / test-python]
#   - Go Unit Tests                 [ci.yml / test-go]
#   - Frontend Unit Tests           [ci.yml / test-frontend]
#   - Integration Tests (docker-compose) [integration.yml / integration]
#
# Additional settings:
#   - Require branches to be up to date before merging: true
#   - Require pull request reviews: 1 approval
#   - Dismiss stale reviews when new commits are pushed: true
#   - Restrict who can push to matching branches: enforced
#   - Allow force pushes: false
#   - Allow deletions: false

# ── Automated enforcement via GitHub CLI ──────────────────────────────────────
# Run this once as a repo admin after the repo is pushed to GitHub:
#
# gh api repos/{owner}/{repo}/branches/main/protection \
#   --method PUT \
#   --header "Accept: application/vnd.github+json" \
#   --field required_status_checks='{"strict":true,"contexts":["Lint Python (ruff)","Lint Go (golangci-lint)","Lint Frontend (ESLint + tsc)","Python Unit Tests","Go Unit Tests","Frontend Unit Tests","Integration Tests (docker-compose)"]}' \
#   --field enforce_admins=true \
#   --field required_pull_request_reviews='{"dismiss_stale_reviews":true,"required_approving_review_count":1}' \
#   --field restrictions=null \
#   --field allow_force_pushes=false \
#   --field allow_deletions=false
