PROJECT_DIR := $(shell dirname $(realpath $(firstword $(MAKEFILE_LIST))))
BIOME := @biomejs/biome@2.4.10
SHELLCHECK := docker run --rm -v $(PROJECT_DIR)/scripts:/mnt:ro,z -w /mnt koalaman/shellcheck:v0.10.0
EILE_VERSION ?= v0.1.2
EILE_BIN := $(PROJECT_DIR)/.eile/bin/cms
EILE_CMS ?= $(EILE_BIN)
EILE_DB ?= $(PROJECT_DIR)/.eile/dev.db
EILE_PORT ?= 5704
NEEDS_CMS := $(if $(filter $(EILE_BIN),$(EILE_CMS)),cms)
SITE := bun $(PROJECT_DIR)/scripts/eile/dev.ts --cms $(EILE_CMS) --db $(EILE_DB)

.PHONY: help cms build db push run dev video check check-lint check-web check-site check-deploy

help: ## Список команд
	@grep -E '^[a-z-]+:.*## ' $(PROJECT_DIR)/Makefile | sed 's/:.*## /\t/' | expand -t 16

cms: ## Eile $(EILE_VERSION) в .eile/bin (установщик релиза сверяет SHA256); свой бинарник — EILE_CMS=путь
	@[ "$$($(EILE_BIN) version 2>/dev/null)" = "Eile $(EILE_VERSION:v%=%)" ] || \
	    curl -fsSL https://github.com/a-sharapov/eile/releases/download/$(EILE_VERSION)/install.sh | \
	    CMS_INSTALL_DIR=$(dir $(EILE_BIN)) CMS_NO_MODIFY_PATH=1 bash -s -- $(EILE_VERSION)

build: ## Скрипты сайта (site/scripts) и сгенерированные части пакета site/
	@cd $(PROJECT_DIR)/web && bun install --frozen-lockfile --silent
	@bun $(PROJECT_DIR)/scripts/eile/client.ts && bun $(PROJECT_DIR)/scripts/eile/package.ts

db: $(NEEDS_CMS) build ## Новая dev-база из пакета site/ и клипы видеоверсии (прежняя удаляется)
	@$(SITE) db

push: $(NEEDS_CMS) build ## Элементы и медиатека в dev-базу — сервер на ней подхватит сам
	@$(SITE) push

run: $(NEEDS_CMS) ## Сайт и менеджер на :5704 (EILE_PORT)
	@$(EILE_CMS) --db $(EILE_DB) --port $(EILE_PORT)

dev: ## Vite на :5701 с горячей перезагрузкой поверх сайта на :5704 (нужен make run)
	@cd $(PROJECT_DIR)/web && bun install --frozen-lockfile --silent && \
	    EILE_URL=http://127.0.0.1:$(EILE_PORT) bun --bun vite

video: ## Клипы видеоверсии из сцены (make run, make dev, Chrome и GPU); ONLY=intro,intro-resume THEME=light
	@cd $(PROJECT_DIR)/scripts/video && bun install --frozen-lockfile --silent && \
	    bun record.ts $(if $(ONLY),--only $(ONLY)) $(if $(THEME),--theme $(THEME))

check: check-lint check-web check-site check-deploy ## Все проверки, как в CI

check-lint: ## Biome: формат и линт всего репозитория
	@cd $(PROJECT_DIR) && bunx $(BIOME) ci .

check-web: ## Клиент: install, тесты, svelte-check
	@cd $(PROJECT_DIR)/web && bun install --frozen-lockfile && bun run test && bun run check

check-site: $(NEEDS_CMS) build ## Пакет: установка в чистую базу, проверка элементов, страницы на запущенном сервере
	@bun $(PROJECT_DIR)/scripts/eile/smoke.ts --cms $(EILE_CMS)

check-deploy: ## Скрипты деплоя и подготовки сервера: shellcheck
	@$(SHELLCHECK) -x deploy/receive.sh setup/server.sh
