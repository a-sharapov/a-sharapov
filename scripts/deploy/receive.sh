#!/usr/bin/env bash
set -euo pipefail

CMS=/usr/local/bin/cms
DB="${CMS_DB:-/var/lib/cms/site.db}"
KEEP=3

log() { printf '[deploy] %s\n' "$*"; }
die() {
  printf '[deploy] ошибка: %s\n' "$*" >&2
  exit 1
}

usage() {
  cat <<'EOF'
receive.sh release <DEPLOY_PATH> <sha>   снимок incoming → releases/<sha> и в базу службы
receive.sh promote <DEPLOY_PATH> <sha>   сайт проверен снаружи: выпуск <sha> — текущий
receive.sh rollback <DEPLOY_PATH>        текущий (последний проверенный) выпуск снова в базу службы
EOF
}

cms() { sudo -n "$CMS" "$@" --db "$DB"; }

push() {
  local release="$1" folder
  [[ -f "$release/site/manifest.json" && -d "$release/site/scripts" && -d "$release/video" ]] ||
    die "$release — неполный выпуск (нужны site/ со scripts/ и video/)"
  log "проверка элементов: $release/site"
  cms elements check "$release/site"
  for folder in "$release"/site/media/*/; do
    folder="${folder%/}"
    log "медиатека: ${folder##*/}/"
    cms media push "$folder" --into "${folder##*/}" --prune
  done
  log "медиатека: video/"
  cms media push "$release/video" --into video --prune
  log "элементы"
  cms elements push "$release/site" --prune
}

healthy() {
  local tries=30
  until curl -fsS --max-time 5 -o /dev/null http://127.0.0.1/_cms/health; do
    ((--tries > 0)) || die "служба не отвечает 200 на /_cms/health"
    sleep 1
  done
  log "/_cms/health: 200"
}

prune() {
  local root="$1" keep="$2" current dir
  current="$(readlink -f "$root/current" 2>/dev/null || true)"
  while IFS= read -r dir; do
    [[ "$dir" == "$current" ]] && continue
    ((keep-- > 0)) && continue
    rm -rf -- "$dir"
    log "удалён старый выпуск ${dir##*/}"
  done < <(find "$root/releases" -mindepth 1 -maxdepth 1 -type d -printf '%T@ %p\n' | sort -rn | cut -d' ' -f2-)
}

checked_sha() {
  [[ "$1" =~ ^[0-9a-f]{7,40}$ ]] || die "sha: «$1»"
}

release() {
  local root="$1" sha="$2" target
  checked_sha "$sha"
  [[ -d "$root/incoming" ]] || die "нет $root/incoming — выпуск не доставлен"
  target="$root/releases/$sha"
  mkdir -p "$root/releases"
  rm -rf -- "$target"
  cp -al "$root/incoming" "$target"
  log "выпуск $sha: $target"
  push "$target"
  healthy
}

promote() {
  local root="$1" sha="$2"
  checked_sha "$sha"
  [[ -d "$root/releases/$sha" ]] || die "нет выпуска $sha"
  ln -sfn "$root/releases/$sha" "$root/current"
  prune "$root" "$((KEEP - 1))"
  log "текущий выпуск: $sha"
}

rollback() {
  local root="$1" target
  [[ -L "$root/current" ]] || die "проверенного выпуска ещё нет — откатывать не на что"
  target="$(readlink -f "$root/current")"
  log "откат на ${target##*/}"
  push "$target"
  healthy
  log "откат готов: ${target##*/}"
}

case "${1:-}" in
  release) (($# == 3)) || { usage >&2 && exit 2; } && release "$2" "$3" ;;
  promote) (($# == 3)) || { usage >&2 && exit 2; } && promote "$2" "$3" ;;
  rollback) (($# == 2)) || { usage >&2 && exit 2; } && rollback "$2" ;;
  *) usage >&2 && exit 2 ;;
esac
