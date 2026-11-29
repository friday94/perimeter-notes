# Как вносить изменения

Ветка `main` защищена: **прямой push запрещён**, слияние только через Pull Request с **approve владельца** (`@friday94`, см. `.github/CODEOWNERS`).

## Шаги

```bash
git checkout -b feature/my-change
# правки…
git add -A && git commit -m "Описание"
git push -u origin feature/my-change
gh pr create --base main
```

На GitHub: **Files changed** → **Review** → **Approve** → **Merge pull request**.

После merge локально:

```bash
git checkout main
git pull
```