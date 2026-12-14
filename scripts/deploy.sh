#!/bin/bash
# Update the live site (https://shpargalochka.org.ua, launched 2026-12-14).
#
#   deploy.sh check   build the committed code aside and test it on 127.0.0.1:3004; the live site is not touched
#   deploy.sh         the same, then push to master and swap the build in (about 2 seconds), back to the old one if a page fails
set -euo pipefail
SRC=/var/www/shpargalochka-site-preview; LIVE=/var/www/shpargalochka-site-v2; UNIT=shpargalochka-site-v2; B=/var/www/.shpargalochka-build
export PATH=/root/.nvm/versions/node/v20.20.1/bin:$PATH

health() {
  local bad=0
  for p in / /ru /services /services/course-works /services/course-works/economics /ru/services/diploma-works /prices /helpers /helpers/hlavnyy-11 /reviews /blog /order /ru/order /login /authors /sitemap.xml /robots.txt; do
    local code; code=$(curl -sL -o /dev/null -w '%{http_code}' "$1$p"); [ "$code" = 200 ] || { echo "  $code $p"; bad=1; }
  done
  return $bad
}

[ -z "$(git -C $SRC status --porcelain)" ] || { echo "Commit the changes in $SRC first"; exit 1; }
git -C $SRC fetch -q origin
git -C $SRC merge-base --is-ancestor origin/master HEAD || { echo 'master has commits this branch lacks: merge them first'; exit 1; }
mkdir -p $B && rsync -a --delete --exclude .git --exclude .next $SRC/ $B/
rm -rf $B/.next && cd $B && NODE_ENV=production node node_modules/.bin/next build > $B.log 2>&1 || { tail -30 $B.log; exit 1; }
set -a; . $B/.env.local; set +a
NODE_ENV=production node node_modules/.bin/next start -p 3004 -H 127.0.0.1 > $B-run.log 2>&1 & P=$!
trap 'kill $P 2>/dev/null || true' EXIT
sleep 5; health http://127.0.0.1:3004 || { echo 'The new build fails, the live site is untouched'; exit 1; }
kill $P; trap - EXIT; echo 'Build is healthy.'
[ "${1:-}" = check ] && exit 0

git -C $SRC push -q origin HEAD:master
BEFORE=$(git -C $LIVE rev-parse HEAD)
rm -rf $LIVE/.next.old; cp -a $B/.next $LIVE/.next.new
git -C $LIVE fetch -q && git -C $LIVE reset -q --hard origin/master && rsync -a --delete $B/node_modules/ $LIVE/node_modules/
mv $LIVE/.next $LIVE/.next.old && mv $LIVE/.next.new $LIVE/.next && systemctl restart $UNIT; sleep 4
if ! health https://shpargalochka.org.ua; then
  echo 'Live check failed: going back'
  git -C $LIVE reset -q --hard $BEFORE; rm -rf $LIVE/.next; mv $LIVE/.next.old $LIVE/.next; systemctl restart $UNIT; exit 1
fi
echo "Deployed $(git -C $LIVE log --oneline -1)"
