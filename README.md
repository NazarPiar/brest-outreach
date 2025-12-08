# Отправщик писем

Локальная автоматизация B2B-аутрича на Node.js без внешних зависимостей: очередь адресов, персональные профили предложений, отправка через SMTP, копия в «Отправленные» через IMAP и защита от повторных писем.

Система рассчитана на ручной запуск или Windows Task Scheduler: за один запуск уходит ровно одно письмо, десять запусков в день дают десять писем.

---

## Как устроен процесс

```
leads-brest.json ──build-campaign.js──> queue.csv + profiles.json
                                            │
                              send-one.js ──┴──> SMTP ──> получатель
                                     │
                                     └──> sent.log, state.json, PAUSE
```

1. `build-campaign.js` собирает из базы лидов очередь и профили: кому, с какой темой и какие предложения показать.
2. `send-one.js` выбирает следующий адрес по приоритету, собирает письмо из шаблона и профиля, отправляет через SMTP.
3. Результат пишется в `sent.log`; состояние очереди — в `state.json`.
4. При ошибке авторизации или подозрительной серии сбоев создаётся файл `PAUSE` — отправка останавливается до ручной проверки.

## Возможности

- Очередь с приоритетами A/B/C и лимитом попыток на адрес.
- Персональные предложения: тема и текст собираются из профиля компании.
- Обращение по имени, если оно известно; иначе — нейтральное «коллеги из …».
- Дневной лимит и случайная задержка внутри получаса (`JITTER_MIN`) — без ровного ритма.
- Тестовый режим и отправка на свой адрес без расхода лимита.
- Копия письма в «Отправленные» через IMAP.
- Планировщик Windows: задачи `Mail-01…10` на разные минуты.

## Очередь и защита от повторов

```javascript
const state = loadState();
const dailyLimit = Number(process.env.DAILY_LIMIT || 10);
if (!isTest && !manualTo) {
    const todayCount = sentToday();
    if (todayCount >= dailyLimit) {
        console.log(`Дневной лимит исчерпан: сегодня отправлено ${todayCount} из ${dailyLimit}.`);
        return;
    }
    const guard = spamGuard();
    if (guard) {
        fs.writeFileSync(PAUSE, `Автопауза: ${guard}, ${(new Date).toISOString()}\r\n`, "utf8");
        process.exit(5);
    }
}

const rank = { A: 0, B: 1, C: 2 };
const sorted = rows.slice().sort((a, b) =>
    (rank[a["Приоритет"]] ?? 9) - (rank[b["Приоритет"]] ?? 9) ||
    Number(a["№"]) - Number(b["№"])
);
const row = sorted.find(r =>
    !state.sent[r["E-mail"]] && (state.attempts[r["E-mail"]] || 0) < 3
);
```

## Запуск

```bash
copy .env.example .env      # Windows
npm run --silent dry        # или: node send-one.js --dry-run
node send-one.js --no-jitter
```

Обязательные переменные: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `FROM_EMAIL`, `DAILY_LIMIT`, `JITTER_MIN`.

Планировщик создаётся скриптом `install-schedule.cmd`, удаляется `stop-schedule.cmd`.

## Данные

В репозитории демонстрационные данные: десять вымышленных компаний с доменами `example.com`. Реальные адреса и результаты отправок в репозиторий не входят — `sent.log`, `state.json`, `research/` и `.env` исключены через `.gitignore`.
