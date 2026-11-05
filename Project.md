# a-sharapov.com

Сайт работает на [Eile](https://github.com/a-sharapov/eile): один бинарник `cms` (Bun, SQLite, Svelte 5) — сайт, менеджер `/manager`, формы, уведомления в Telegram и HTTPS. В репозитории — пакет сайта для Eile и клиент со сценой, который Vite собирает в скрипты сайта. Подробности и решения — в [AGENTS.md](AGENTS.md).

| Что         | Где           | Зачем                                                                                       |
| ----------- | ------------- | ------------------------------------------------------------------------------------------- |
| пакет сайта | `site/`       | шаблоны, компоненты, форма заявки, начальные тексты, переводы и переадресации (`cms new`)   |
| клиент      | `web/`        | Svelte 5 + Threlte: шапка, роутер, 3D-сцена и видеоверсия → скрипты сайта (`site/scripts`) |
| медиатека   | `web/static/` | шрифты, иконки, текстуры, звуки, картинки и клипы видеоверсии                               |
| скрипты     | `scripts/`    | сборка пакета, dev-база, проверка сайта, деплой, подготовка сервера, запись клипов          |

Тексты страниц, переводы и контакты живут в базе Eile и правятся в менеджере или через MCP. В git — код и медиатека; деплой кладёт их в базу службы и тексты не трогает.

## Быстрый старт

```bash
make db    # Eile нужной версии в .eile/bin, сборка, dev-база .eile/dev.db из пакета и клипы
make run   # сайт и менеджер на http://localhost:5704; ссылка для администратора — в выводе
make dev   # во втором терминале: http://localhost:5701 — то же с горячей перезагрузкой скриптов
```

## Команды

| Команда       | Что делает                                                                                 |
| ------------- | ------------------------------------------------------------------------------------------ |
| `make cms`    | Eile `EILE_VERSION` в `.eile/bin` (установщик релиза сверяет SHA256); свой — `EILE_CMS=…`  |
| `make build`  | скрипты сайта из `web/src` и сгенерированные части пакета `site/`                          |
| `make db`     | новая dev-база из пакета и клипы видеоверсии (прежняя удаляется)                           |
| `make push`   | элементы и медиатека в dev-базу — сервер на ней подхватит сам                              |
| `make run`    | сайт и менеджер на `:5704`                                                                 |
| `make dev`    | Vite на `:5701` поверх сайта на `:5704`: скрипты из исходников с горячей перезагрузкой      |
| `make check`  | biome, тесты и `svelte-check`, пакет в чистой базе со страницами, shellcheck — как CI      |
| `make video`  | клипы видеоверсии из сцены (нужны `make run`, `make dev`, Chrome и GPU)                    |

## Сервер

Служба Eile с HTTPS от Let's Encrypt, без Docker и прокси. Подготовка — `scripts/setup/server.sh` (Ubuntu и Fedora, один файл, репозиторий на сервере не нужен): Eile, пользователь `deploy` с ключом GitHub Actions и правом на `sudo cms`, файл подкачки, порты 80/443; в конце — таблица для окружения `production` в GitHub. Затем:

```bash
make db EILE_DB=.eile/site.db && scp .eile/site.db root@host:/root/site.db                      # рабочая машина
sudo cms service install --domain a-sharapov.com,www.a-sharapov.com --email mail@a-sharapov.com --from /root/site.db   # сервер
```

- **CI** (`.github/workflows/ci.yml`) — на push и PR в `master`: biome, тесты и `svelte-check`, пакет в чистой базе Eile со страницами, shellcheck. Локально то же — `make check`.
- **Деплой** (`.github/workflows/deploy.yml`) — вручную из Actions, только для коммита `master` с зелёным CI: сборка на раннере, rsync на сервер, `scripts/deploy/receive.sh` кладёт элементы и медиатеку в базу службы, проверка живого сайта, при сбое — откат на последний проверенный выпуск.
- **Окружение GitHub `production`**: секрет `DEPLOY_SSH_KEY`, переменные `DEPLOY_HOST`, `DEPLOY_HOST_KEY`, `DEPLOY_USER`, `DEPLOY_PATH`, `DEPLOY_URL`, при нестандартном порте — `DEPLOY_PORT`.
- **Обновление Eile** — `sudo cms update` на сервере: снимок базы, перезапуск, при сбое откат. Состояние — `cms service status`, журнал — `cms service logs -f`, монитор — `https://a-sharapov.com/_cms/health`.
