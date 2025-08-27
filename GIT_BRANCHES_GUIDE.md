# Руководство по работе с Git ветками

## Созданные ветки в проекте:

- `main` (или `master`) - основная ветка проекта
- `asterisk_crm` - ветка для разработки функционала Asterisk CRM

## Основные команды для работы с ветками:

### 1. Просмотр веток и текущей ветки

```bash
# Показать все ветки (текущая отмечена звездочкой)
git branch

# Показать текущую ветку
git branch --show-current

# Показать все ветки (включая удаленные)
git branch -a
```

### 2. Переключение между ветками

```bash
# Переключиться на ветку main
git checkout main

# Переключиться на ветку asterisk_crm
git checkout asterisk_crm

# Современный способ переключения (Git 2.23+)
git switch main
git switch asterisk_crm
```

### 3. Пуш изменений в определенную ветку

```bash
# Убедитесь, что вы находитесь в нужной ветке
git checkout asterisk_crm

# Добавить изменения
git add .

# Сделать коммит
git commit -m "Описание изменений"

# Отправить изменения в удаленную ветку asterisk_crm
git push origin asterisk_crm

# Если ветка еще не существует на сервере, создайте ее
git push -u origin asterisk_crm
```

### 4. Пулл изменений с определенной ветки

```bash
# Переключиться на нужную ветку
git checkout asterisk_crm

# Получить последние изменения с сервера
git pull origin asterisk_crm

# Или просто (если ветка уже отслеживается)
git pull
```

### 5. Создание новой ветки

```bash
# Создать и переключиться на новую ветку
git checkout -b название_новой_ветки

# Создать ветку без переключения
git branch название_новой_ветки
```

### 6. Слияние веток

```bash
# Переключиться на основную ветку
git checkout main

# Слить изменения из asterisk_crm в main
git merge asterisk_crm

# Отправить обновленную main на сервер
git push origin main
```

### 7. Удаление ветки

```bash
# Удалить локальную ветку (после слияния)
git branch -d asterisk_crm

# Принудительно удалить ветку
git branch -D asterisk_crm

# Удалить удаленную ветку на сервере
git push origin --delete asterisk_crm
```

### 8. Просмотр истории коммитов

```bash
# Показать историю текущей ветки
git log --oneline

# Показать историю всех веток
git log --all --graph --oneline

# Показать различия между ветками
git diff main..asterisk_crm
```

## Рекомендуемый рабочий процесс:

1. **Разработка**: Работайте в ветке `asterisk_crm`
2. **Тестирование**: Тестируйте изменения в этой ветке
3. **Слияние**: После проверки слейте в `main`
4. **Обновление**: Обновите `main` на сервере

## Полезные алиасы (добавьте в ~/.gitconfig):

```bash
[alias]
    st = status
    co = checkout
    br = branch
    ci = commit
    unstage = reset HEAD --
    last = log -1 HEAD
    visual = !gitk
```
