# Implementation Checklist: Simulated Banking Starter App

## Constitution Gates
- [x] Checked: no project constitution exists; provisional spec safeguards were followed.

## Agent Setup
- [x] Workspace Design agent created in `.github/agents/banking-ui.agent.md`
- [x] Workspace API agent created in `.github/agents/banking-api.agent.md`
- [x] Workspace Testing agent created in `.github/agents/banking-test.agent.md`
- [x] Recipient suggestions are authenticated, self-excluding, capped, and rate-limited
- [x] Recipient autocomplete is debounced and keyboard accessible

## Per-Story Completion

### Story 1 — Create an account and sign in
- [x] Tests written (failing)
- [x] Implementation complete
- [x] Tests passing
- [x] Code review passed
- [x] Acceptance scenario verified

### Story 2 — View a personal account dashboard
- [x] Tests written (failing)
- [x] Implementation complete
- [x] Tests passing
- [x] Code review passed
- [x] Acceptance scenario verified

### Story 3 — Add simulated funds
- [x] Tests written (failing)
- [x] Implementation complete
- [x] Tests passing
- [x] Code review passed
- [x] Acceptance scenario verified

### Story 4 — Transfer simulated funds to another user
- [x] Tests written (failing)
- [x] Implementation complete
- [x] Tests passing
- [x] Code review passed
- [x] Acceptance scenario verified

## Quality Gates
- [x] Security-sensitive API paths reviewed; no unresolved high/critical issues identified.
- [x] Backend business-logic coverage exceeds 80% (89.24% lines).
- [x] Type-check, production build, API tests, and browser tests pass (no lint task is configured).
- [x] Documentation updated.
- [x] All screens clearly identify simulated-only money.

## Ship Gate
- [ ] PR opened (only if requested)
- [x] All checks green
- [x] Spec marked as Implemented
