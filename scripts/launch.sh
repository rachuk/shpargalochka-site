#!/bin/bash
# Put the new site (branch feat/cabinet-v2) on https://shpargalochka.org.ua without downtime.
#
#   launch.sh prepare    build it in /var/www/shpargalochka-site-v2 and run it on 127.0.0.1:3003 (nothing public changes)
#   launch.sh switch     point nginx and the backend's links at it, merge into master. NEEDS THE OWNER'S OK
#   launch.sh rollback   back to the previous site in a second
#
# The old site keeps running on port 3000 until someone removes it by hand.
set -euo pipefail
OLD=/var/www/shpargalochka-site; SRC=/var/www/shpargalochka-site-preview; NEW=/var/www/shpargalochka-site-v2
SAVE=/root/launch-backup; ENVF=/var/www/astudy/.env; PORT=3003; UNIT=shpargalochka-site-v2
NGINX=${NGINX_DIR:-/etc/nginx}
export PATH=/root/.nvm/versions/node/v20.20.1/bin:$PATH

health() {  # every kind of page must answer before and after the switch
  local base=$1 bad=0
  for p in / /ru /services /services/course-works /services/course-works/economics /ru/services/diploma-works /prices /helpers /helpers/hlavnyy-11 /reviews '/reviews?page=2' /blog /order /ru/order /login /authors /sitemap.xml /robots.txt /opengraph-image; do
    local code; code=$(curl -sL -o /dev/null -w '%{http_code}' "$base$p")
    [ "$p" = /opengraph-image ] && [ "$code" = 404 ] && continue
    [ "$code" = 200 ] || { echo "  $code $p"; bad=1; }
  done
  return $bad
}

nginx_edit() {  # writes the launch config into $1 (a copy or the real directory)
  python3 - "$1" <<'PY'
import re, sys
d = sys.argv[1] + '/sites-enabled/'
p = d + 'astudy.conf'; s = open(p).read()
assert 'proxy_pass http://127.0.0.1:3000;' in s and 'location ^~ /preview {' in s, 'astudy.conf is not what this script expects'
s = s.replace('proxy_pass http://127.0.0.1:3000;', 'proxy_pass http://127.0.0.1:3003;')
# Old preview links (emails, push, Telegram buttons) keep working.
s = re.sub(r'    location \^~ /preview \{.*?\n    \}\n', '    location ^~ /preview {\n        rewrite ^/preview/?(.*)$ /$1 permanent;\n    }\n', s, flags=re.S)
# Students' files are not for search results.
s = s.replace('    location /media/ {\n        root /var/www/astudy;\n', '    location /media/ {\n        root /var/www/astudy;\n        add_header X-Robots-Tag "noindex, nofollow" always;\n')
open(p, 'w').write(s)
# www served the nginx welcome page (its block is in `default`): send it to the site.
# Inside `location /`, so certificate renewal keeps its own /.well-known location.
p = d + 'default'; s = open(p).read()
s, n = re.subn(r'(server_name www\.shpargalochka\.org\.ua; # managed by Certbot.*?location / \{).*?\n\t\}',
               r'\1\n\t\treturn 301 https://shpargalochka.org.ua$request_uri;\n\t}', s, count=1, flags=re.S)
assert n == 1 or 'return 301 https://shpargalochka.org.ua$request_uri' in s, 'www block not found'
open(p, 'w').write(s)
for f, name in (('admin-panel.conf', 'admin.shpargalochka.org.ua'), ('site.conf', 'stat.shpargalochka.org.ua')):
    s = open(d + f).read()
    if 'X-Robots-Tag' not in s:
        s = s.replace(f'    server_name {name};\n', f'    server_name {name};\n    add_header X-Robots-Tag "noindex, nofollow" always;\n', 1)
        open(d + f, 'w').write(s)
PY
}

case "${1:-}" in
prepare)
  [ -e $SAVE ] && { echo "The new site is live: $NEW serves the public. Use scripts/deploy.sh"; exit 1; }
  [ -z "$(git -C $SRC status --porcelain)" ] || { echo "Uncommitted changes in $SRC"; exit 1; }
  [ -d $NEW/.git ] || git clone -q "$(git -C $OLD remote get-url origin)" $NEW
  cd $NEW && git fetch -q origin
  # master has one commit the branch does not: the analytics tag, which the branch has as its own
  # commit. The tree is the branch's; master's history is kept as the second parent.
  git checkout -q -B master origin/feat/cabinet-v2
  git merge -q -s ours origin/master -m "Launch the new site: feat/cabinet-v2 becomes master"
  git diff --quiet origin/feat/cabinet-v2 || { echo 'Tree differs from the branch'; exit 1; }
  cp $SRC/.env.local .env.local
  rsync -a --delete $SRC/node_modules/ node_modules/
  NODE_ENV=production node node_modules/.bin/next build > build.log 2>&1 || { tail -30 build.log; exit 1; }
  cat > /etc/systemd/system/$UNIT.service <<UNITFILE
[Unit]
Description=Shpargalochka Next.js Site (v2)
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=$NEW
ExecStart=/root/.nvm/versions/node/v20.20.1/bin/node $NEW/node_modules/.bin/next start -p $PORT -H 127.0.0.1
Restart=on-failure
RestartSec=5
Environment=NODE_ENV=production
EnvironmentFile=$NEW/.env.local

[Install]
WantedBy=multi-user.target
UNITFILE
  systemctl daemon-reload && systemctl restart $UNIT && sleep 5
  health http://127.0.0.1:$PORT && echo "Ready on 127.0.0.1:$PORT. Next: $0 switch"
  ;;
check-nginx)
  T=$(mktemp -d); cp -rL $NGINX/. $T/; nginx_edit $T; sed -i "s#/etc/nginx/#$T/#g" $T/nginx.conf
  nginx -t -c $T/nginx.conf; diff -r $NGINX/sites-enabled $T/sites-enabled || true; rm -rf $T
  ;;
switch)
  health http://127.0.0.1:$PORT || { echo 'New site is not healthy, nothing changed'; exit 1; }
  [ -e $SAVE ] && { echo "$SAVE exists: already switched?"; exit 1; }
  mkdir -p $SAVE && cp -rL $NGINX/sites-enabled $SAVE/ && cp -p $ENVF $SAVE/env
  nginx_edit $NGINX
  if ! nginx -t 2>$SAVE/nginx-test.log; then cat $SAVE/nginx-test.log; "$0" rollback; exit 1; fi
  systemctl enable -q $UNIT && systemctl reload nginx
  sed -i 's#^SITE_URL=.*#SITE_URL=https://shpargalochka.org.ua#' $ENVF
  systemctl kill -s HUP gunicorn.service; systemctl restart celery-worker celery-beat; sleep 2
  health https://shpargalochka.org.ua || { echo 'Public check failed'; "$0" rollback; exit 1; }
  git -C $NEW push -q origin master
  echo 'Live. Search Console: submit the sitemap only with a separate OK.'
  ;;
rollback)
  for f in $SAVE/sites-enabled/*; do cat "$f" > "$NGINX/sites-enabled/$(basename "$f")"; done
  nginx -t && systemctl reload nginx
  cat $SAVE/env > $ENVF; systemctl kill -s HUP gunicorn.service; systemctl restart celery-worker celery-beat
  mv $SAVE $SAVE-$(date +%s); echo 'Back on the previous site (port 3000).'
  ;;
*) sed -n 2,9p "$0"; exit 1;;
esac
