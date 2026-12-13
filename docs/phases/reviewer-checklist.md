# Reviewer Checklist

Used by the Reviewer role for every phase. Each item is either pass, fail, or not applicable.

## Correctness

- [ ] All phase tests pass (`npm test` in the relevant package).
- [ ] Lint and typecheck clean (`npm run lint` in both packages).
- [ ] Error paths are tested (not only the happy path).
- [ ] Business rules from the PDF are enforced, not just the happy path.
- [ ] No unintended behaviour was added in a `refactor:` commit.

## Security

- [ ] No secrets, `.env` files, or credentials committed.
- [ ] Passwords are hashed (bcrypt), never stored in plain text.
- [ ] Refresh tokens are hashed in the database (not plaintext).
- [ ] Login errors do not leak whether the email exists or only the password is wrong.
- [ ] Admin-only endpoints return 403, not 404 or 401.

## Code quality

- [ ] Code follows SOLID principles (SRP, OCP, LSP, ISP, DIP).
- [ ] No unnecessary comments in code.
- [ ] No dead code, console.logs, or debug artifacts.
- [ ] No dependency changes that were not discussed.

## Schema & migrations

- [ ] Migration matches the ERD (`docs/diagrams/erd.puml`).
- [ ] No existing migrations were edited or rewritten.
- [ ] New tables/columns have the correct constraints (unique, not null, defaults).

## Handoff

- [ ] The previous role's handoff was read and its questions answered.
- [ ] This role's handoff has been written to `docs/phases/phase-1-handoff.md`.

## Verdict

- [ ] **Approve** — no changes requested, ready for user merge.
- [ ] **Request changes** — list specific items to fix below.

### Changes requested (if any)

1. ...
2. ...