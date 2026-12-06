# Safe `git pull` Workflow for agroWish

Plain `git pull` (which runs `git merge`) can silently duplicate imports, state hooks, or JSX blocks when both your local branch and the remote branch edit the same file (for example, duplicating `import PersonalProfile from './components/PersonalProfile';` in `frontend/src/App.jsx`).

Follow these 4 steps every time you pull updates:

---

## Step 1: Save Your Local Work First (`git commit` or `git stash`)

Never pull on top of uncommitted edits. Either commit your work:

```powershell
git add .
git commit -m "Describe your local changes"
```

Or temporarily stash uncommitted changes:

```powershell
git stash push -m "wip before pull"
```

*(If you stashed, run `git stash pop` after Step 3.)*

---

## Step 2: Pull Using Rebase (Not Plain Merge)

```powershell
git pull --rebase origin main
```

*(If your team's integration branch is `master`, run `git pull --rebase origin master` instead.)*

Rebasing replays your local commits cleanly on top of the latest remote commits and makes conflicts much easier to spot and resolve cleanly.

---

## Step 3: Resolve Any Conflicts Manually (Keep One Copy, Never Both)

If Git pauses and reports a conflict:

1. Check which files have conflicts:
   ```powershell
   git status
   ```
2. Open each conflicted file and look for conflict markers:
   ```
   <<<<<<< HEAD
   ... remote version ...
   =======
   ... your local version ...
   >>>>>>> your-commit
   ```
3. **Keep ONE clean copy** — never click "Accept Both Changes" on import lines, component declarations, or JSX tab blocks.
4. Remove all `<<<<<<<`, `=======`, and `>>>>>>>` markers completely, and verify no duplicate `import` lines or duplicate `const`/`function` names remain.
5. Stage the resolved file and continue the rebase:
   ```powershell
   git add path/to/resolved-file
   git rebase --continue
   ```
   *(If you want to cancel a rebase and return to your pre-pull state at any time, run `git rebase --abort`.)*

---

## Step 4: Run `npm run check` in `/frontend` Before Starting Dev Server

Before running `npm run dev`, always run the lint + build verification check:

```powershell
cd frontend
npm run check
```

This runs:
- **ESLint** (`no-dupe-keys`, `no-redeclare`, `import/no-duplicates`) to immediately catch duplicate imports, duplicate keys, or redeclared identifiers.
- **Vite production build** (`vite build`) to verify every JSX file compiles cleanly.

Only start `npm run dev` once `npm run check` passes with zero errors.
