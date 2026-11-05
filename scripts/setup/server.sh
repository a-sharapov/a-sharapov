#!/usr/bin/env bash
set -euo pipefail

EILE_VERSION=v0.1.3
EILE_INSTALLER="https://github.com/a-sharapov/eile/releases/download/$EILE_VERSION/install.sh"
CMS=/usr/local/bin/cms
KEY_MARK=a-sharapov-deploy
USER_NAME=deploy
PUBLIC_KEY=""
HOST=""
DOMAIN=a-sharapov.com
APP_PATH=""
SWAP=1G
SECRET=""
PRIVATE=""

usage() {
  cat <<'EOF'
Подготовка сервера Ubuntu или Fedora для a-sharapov.com на Eile: curl и rsync, Eile
(cms) в /usr/local/bin, пользователь деплоя с ключом GitHub Actions и правом запускать
cms через sudo, файл подкачки, порты 80/443. В конце — таблица для окружения production
в GitHub и следующие шаги. Файл самодостаточен: репозиторий на сервере не нужен.

  scp server.sh root@host: && ssh root@host bash server.sh
  ssh root@host 'bash -s' < server.sh
  ssh -t admin@host 'sudo bash server.sh --key "ssh-ed25519 AAAA… github-actions"'

  --user NAME     пользователь деплоя (deploy); создаётся, если его нет
  --key KEY       открытый ключ GitHub Actions; без него пара создаётся здесь,
                  закрытый ключ печатается один раз и на сервере не остаётся
  --host ADDR     DEPLOY_HOST — адрес, по которому GitHub ходит по SSH (по умолчанию IP сервера)
  --domain NAME   домен сайта для DEPLOY_URL (a-sharapov.com)
  --path DIR      DEPLOY_PATH — куда приезжают выпуски (~NAME/a-sharapov)
  --swap SIZE     файл подкачки /swapfile, если swap в системе нет (1G; 0 — не создавать)

Службу сайта ставит не он, а cms service install — см. «Дальше» в конце.
Повторный запуск безопасен: готовое пропускается.
EOF
}

log() { printf '[setup] %s\n' "$*"; }
warn() { printf '[setup] внимание: %s\n' "$*" >&2; }
die() {
  printf '[setup] ошибка: %s\n' "$*" >&2
  exit 1
}
quiet() {
  local out
  out="$("$@" 2>&1)" || {
    printf '%s\n' "$out" >&2
    die "не удалось: $*"
  }
}

while (($#)); do
  case "$1" in
    --user) USER_NAME="${2:?--user: нужно имя}" && shift 2 ;;
    --key) PUBLIC_KEY="${2:?--key: нужен открытый ключ}" && shift 2 ;;
    --host) HOST="${2:?--host: нужен адрес}" && shift 2 ;;
    --domain) DOMAIN="${2:?--domain: нужен домен}" && shift 2 ;;
    --path) APP_PATH="${2:?--path: нужен каталог}" && shift 2 ;;
    --swap) SWAP="${2:?--swap: нужен размер}" && SWAP="${SWAP^^}" && shift 2 ;;
    -h | --help) usage && exit 0 ;;
    *) usage >&2 && die "неизвестный аргумент: $1" ;;
  esac
done

[[ "$SWAP" =~ ^[0-9]+[KMG]?$ ]] || die "--swap: размер вида 1G, 512M или 0"
((EUID == 0)) || die "нужен root: sudo bash server.sh"
# shellcheck source=/dev/null
. /etc/os-release
case "${ID:-}" in
  ubuntu | debian) FAMILY=apt ;;
  fedora | rhel | centos | rocky | almalinux) FAMILY=dnf ;;
  *) die "скрипт для Ubuntu и Fedora, а здесь ${PRETTY_NAME:-неизвестная система}" ;;
esac

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

packages() {
  log "пакеты: curl, rsync, sudo, gzip, iproute"
  if [[ "$FAMILY" == apt ]]; then
    export DEBIAN_FRONTEND=noninteractive
    quiet apt-get update
    quiet apt-get install -y ca-certificates curl gzip iproute2 rsync sudo
  else
    quiet dnf install -y ca-certificates curl gzip iproute rsync sudo
  fi
}

eile_setup() {
  [[ "$("$CMS" version 2>/dev/null)" == "Eile ${EILE_VERSION#v}" ]] && log "eile ${EILE_VERSION#v}: уже есть" && return 0
  log "eile ${EILE_VERSION#v}: установщик релиза → /usr/local/bin"
  curl -fsSL --retry 3 -o "$TMP/install.sh" "$EILE_INSTALLER"
  CMS_INSTALL_DIR=/usr/local/bin CMS_NO_MODIFY_PATH=1 bash "$TMP/install.sh" "$EILE_VERSION" >"$TMP/install.log" 2>&1 || {
    cat "$TMP/install.log" >&2
    die "установщик Eile не справился"
  }
  [[ "$("$CMS" version 2>/dev/null)" == "Eile ${EILE_VERSION#v}" ]] || die "после установки $CMS — не Eile ${EILE_VERSION#v}"
}

user_setup() {
  local user="$1"
  id "$user" >/dev/null 2>&1 && log "пользователь $user: уже есть" && return 0
  useradd -m -s /bin/bash -p '*' "$user"
  log "пользователь $user создан (вход только по ключу)"
}

path_setup() {
  local user="$1" path="$2"
  install -d -m 755 -o "$user" -g "$(id -gn "$user")" "$path"
  log "$user: выпуски — в $path"
}

sudo_setup() {
  local user="$1" file="/etc/sudoers.d/$KEY_MARK"
  printf '%s ALL=(root) NOPASSWD: %s\n' "$user" "$CMS" >"$TMP/sudoers"
  visudo -cqf "$TMP/sudoers" || die "правило sudo не прошло visudo"
  install -m 440 "$TMP/sudoers" "$file"
  log "$user: sudo без пароля только для $CMS ($file)"
}

key_add() {
  local user="$1" key="$2" home group file
  ssh-keygen -l -f <(printf '%s\n' "$key") >/dev/null 2>&1 || die "--key: это не открытый ключ SSH"
  home="$(getent passwd "$user" | cut -d: -f6)"
  group="$(id -gn "$user")"
  file="$home/.ssh/authorized_keys"
  install -d -m 700 -o "$user" -g "$group" "$home/.ssh"
  [[ ! -L "$file" ]] || die "$file — символическая ссылка, не трогаю"
  touch "$file"
  grep -qxF "$key" "$file" || printf '%s\n' "$key" >>"$file"
  chown "$user:$group" "$file"
  chmod 600 "$file"
  if command -v restorecon >/dev/null; then
    restorecon -R "$home/.ssh"
  fi
  log "$user: ключ в ~/.ssh/authorized_keys"
}

key_setup() {
  local user="$1" home
  home="$(getent passwd "$user" | cut -d: -f6)"
  if [[ -n "$PUBLIC_KEY" ]]; then
    key_add "$user" "$PUBLIC_KEY"
    SECRET="закрытый ключ пары, открытый передан в --key"
  elif grep -qs " $KEY_MARK@" "$home/.ssh/authorized_keys"; then
    log "$user: ключ GitHub Actions выдан при прошлом запуске"
    SECRET="выдан при прошлом запуске; новый — удалить строку $KEY_MARK@… из ~$user/.ssh/authorized_keys и запустить снова"
  else
    ssh-keygen -q -t ed25519 -N '' -C "$KEY_MARK@$(uname -n)" -f "$TMP/deploy"
    key_add "$user" "$(cat "$TMP/deploy.pub")"
    SECRET="закрытый ключ ниже, весь блок от BEGIN до END"
    PRIVATE="$TMP/deploy"
  fi
}

firewall_setup() {
  if command -v ufw >/dev/null && [[ "$(ufw status 2>/dev/null)" == "Status: active"* ]]; then
    ufw allow 80/tcp >/dev/null && ufw allow 443/tcp >/dev/null
    log "ufw: открыты 80/tcp и 443/tcp"
  elif command -v firewall-cmd >/dev/null && firewall-cmd --state >/dev/null 2>&1; then
    firewall-cmd -q --permanent --add-service=http --add-service=https
    firewall-cmd -q --reload
    log "firewalld: открыты http и https"
  else
    log "ufw и firewalld не включены — порты не трогаю"
  fi
}

ports_check() {
  local busy
  busy="$(ss -Hltnp 'sport = :80 or sport = :443' 2>/dev/null || true)"
  [[ -z "$busy" || "$busy" == *'"cms"'* ]] ||
    warn "порты 80/443 заняты — до cms service install остановите то, что их держит (старый стек):"$'\n'"$busy"
}

swap_create() {
  local size="$1"
  log "swap: /swapfile $SWAP"
  if [[ "$(stat -f -c %T /)" != btrfs ]] || ! btrfs filesystem mkswapfile --size "$SWAP" /swapfile >/dev/null 2>&1; then
    rm -f /swapfile
    install -m 600 /dev/null /swapfile
    chattr +C /swapfile 2>/dev/null || true
    fallocate -l "$size" /swapfile 2>/dev/null || dd if=/dev/zero of=/swapfile bs=1M count="$((size / 1048576))" status=none
    mkswap /swapfile >/dev/null
  fi
  chmod 600 /swapfile
  if command -v restorecon >/dev/null; then
    restorecon /swapfile
  fi
  if ! swapon /swapfile 2>"$TMP/swapon"; then
    warn "swap не включился ($(cat "$TMP/swapon")) — /swapfile удалён, fstab не тронут"
    rm -f /swapfile
    return 0
  fi
  grep -q '^/swapfile ' /etc/fstab 2>/dev/null || printf '/swapfile none swap sw 0 0\n' >>/etc/fstab
  printf 'vm.swappiness=10\n' >/etc/sysctl.d/99-swap.conf
  sysctl -q -p /etc/sysctl.d/99-swap.conf 2>/dev/null || true
  [[ "$(cat /proc/sys/vm/swappiness 2>/dev/null)" == 10 ]] || warn "vm.swappiness применится после перезагрузки"
  log "swap: /swapfile $SWAP включён, в fstab, swappiness 10"
}

swap_setup() {
  local active size avail
  active="$(swapon --show=NAME --noheadings 2>/dev/null | tr '\n' ' ')"
  if [[ "$SWAP" == 0 ]]; then
    log "swap: не создаю (--swap 0)"
  elif [[ -n "${active// /}" ]]; then
    log "swap: уже есть (${active% })"
  elif [[ -e /swapfile ]]; then
    warn "swap выключен, а /swapfile уже есть — не трогаю: swapon /swapfile или удалите его и запустите снова"
  else
    size="$(numfmt --from=iec "$SWAP")"
    avail="$(df --output=avail -B1 / | sed -n 2p | tr -d ' ')"
    if ((avail < size + 1073741824)); then
      warn "swap: на / свободно $((avail / 1048576)) МБ — /swapfile $SWAP не помещается с запасом 1 ГБ"
    else
      swap_create "$size"
    fi
  fi
}

server_address() {
  local address
  address="$(ip -4 route get 1.1.1.1 2>/dev/null | awk '{ for (i = 1; i < NF; i++) if ($i == "src" && !found) { print $(i + 1); found = 1 } }')"
  printf '%s' "${address:-$(uname -n)}"
}

ssh_port() {
  local port
  port="$(sshd -T 2>/dev/null | awk '$1 == "port" && !found { print $2; found = 1 }')"
  printf '%s' "${port:-22}"
}

row() { printf '  │ %-16s │ %s │ %s\n' "$1" "$2" "$3"; }

table() {
  local user="$1" path="$2" host pub=/etc/ssh/ssh_host_ed25519_key.pub
  local hostkey="нет $pub — взять из ssh-keyscan -t ed25519 <host>"
  host="${HOST:-$(server_address)}"
  [[ ! -r "$pub" ]] || hostkey="$(cut -d' ' -f1-2 "$pub")"
  printf '\nGitHub → Settings → Environments → production\n\n'
  printf '  ┌──────────────────┬────────────┬──────────────────────────────────────────\n'
  printf '  │ Имя              │ Вид        │ Значение\n'
  printf '  ├──────────────────┼────────────┼──────────────────────────────────────────\n'
  row DEPLOY_HOST "переменная" "$host"
  row DEPLOY_PORT "переменная" "$(ssh_port)"
  row DEPLOY_USER "переменная" "$user"
  row DEPLOY_PATH "переменная" "$path"
  row DEPLOY_URL "переменная" "https://$DOMAIN"
  row DEPLOY_HOST_KEY "переменная" "$hostkey"
  row DEPLOY_SSH_KEY "секрет    " "$SECRET"
  printf '  └──────────────────┴────────────┴──────────────────────────────────────────\n'
  [[ ! -r "$pub" ]] || printf '\n  отпечаток ключа хоста: %s\n' "$(ssh-keygen -lf "$pub" | awk '{ print $2 }')"
  if [[ -z "$HOST" && "$host" =~ ^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.|100\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\.) ]]; then
    printf '  %s — частный адрес: укажите публичный IP или имя сервера (--host)\n' "$host"
  fi
  if [[ -n "$PRIVATE" ]]; then
    printf '\nDEPLOY_SSH_KEY — скопировать целиком, на сервере его не останется:\n\n'
    cat "$PRIVATE"
  fi
  printf '\nДальше:\n'
  printf '  на рабочей машине: make db EILE_DB=.eile/site.db && scp .eile/site.db root@%s:/root/site.db\n' "$host"
  printf '  здесь: sudo cms service install --domain %s,www.%s --email mail@%s --from /root/site.db\n' "$DOMAIN" "$DOMAIN" "$DOMAIN"
  printf '  затем Actions → Deploy: элементы и медиатека из git приедут в базу службы\n'
}

packages
eile_setup
user_setup "$USER_NAME"
path="${APP_PATH:-$(getent passwd "$USER_NAME" | cut -d: -f6)/a-sharapov}"
path_setup "$USER_NAME" "$path"
sudo_setup "$USER_NAME"
key_setup "$USER_NAME"
swap_setup
firewall_setup
ports_check
log "готово: $("$CMS" version), $(rsync --version | awk 'NR == 1 { print $1, $3 }')"
table "$USER_NAME" "$path"
