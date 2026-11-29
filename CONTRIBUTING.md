# Как вносить изменения

Ветка `main` защищена: **прямой push запрещён**, в `main` попадает только через **Pull Request**.

Файл `.github/CODEOWNERS` помечает `@friday94` владельцем всех путей — на чужие PR GitHub будет просить ревью от владельца. Если появятся постоянные соавторы, в настройках ветки `main` можно включить **минимум 1 approving review** (тогда merge посторонних PR только после вашего Approve на GitHub).

Свои изменения (вы единственный мейнтейнер): откройте PR, проверьте diff и нажмите **Merge** — формальный Approve от себя GitHub не требует при текущих правилах.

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