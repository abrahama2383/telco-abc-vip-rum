#!/usr/bin/env bash
# Build mini-apps (inject Dynatrace RUM code snippet) and deploy everything to a GCP VM.
# Usage: deploy/deploy.sh   (put the agentless JavaScript tag from Dynatrace in deploy/rum-snippet.html first)
set -euo pipefail
cd "$(dirname "$0")/.."

# Change these four values
VM="<vm-name>" ZONE="<zone>" PROJECT="<gcp-project>"
HOST_SUFFIX=demo.example.com

rm -rf miniapps-dist && cp -r miniapps miniapps-dist
(cd miniapps-spa && npm ci --silent && npm run build --silent)   # React SPA -> miniapps-dist/spa
(cd miniapps-spa && npx vite build --mode vip --logLevel warn)    # same SPA, VIP-only monitoring -> miniapps-dist/vip
# /vip/ gets /vip-gate.js, which loads its own RUM application for VIP only, in place of the common tag below
python3 - <<'EOF'
import pathlib
snip = pathlib.Path("deploy/rum-snippet-vip.html").read_text().strip()
f = pathlib.Path("miniapps-dist/vip/index.html")
f.write_text(f.read_text().replace("<!--DT_RUM_SNIPPET-->", snip))
EOF
if [ -f deploy/rum-snippet.html ]; then
  python3 - <<'EOF'
import pathlib
snip = pathlib.Path("deploy/rum-snippet.html").read_text().strip()
for f in pathlib.Path("miniapps-dist").rglob("*.html"):
    f.write_text(f.read_text().replace("<!--DT_RUM_SNIPPET-->", snip))
EOF
else
  echo "WARN: deploy/rum-snippet.html missing, deploying without RUM" >&2
fi

tar czf /tmp/telco-abc.tgz backend/pom.xml backend/Dockerfile backend/src miniapps-dist deploy/docker-compose.yml deploy/Caddyfile
gcloud compute scp /tmp/telco-abc.tgz "$VM:/tmp/telco-abc.tgz" --zone $ZONE --project $PROJECT
gcloud compute ssh "$VM" --zone $ZONE --project $PROJECT --command "
  sudo mkdir -p /opt/telco-abc && sudo tar xzf /tmp/telco-abc.tgz -C /opt/telco-abc &&
  cd /opt/telco-abc/deploy && echo HOST_SUFFIX=$HOST_SUFFIX | sudo tee .env >/dev/null &&
  sudo docker compose -p telco-abc up -d --build &&
  sudo docker restart telco-abc-caddy >/dev/null &&  # Caddyfile is a single-file bind mount: tar replaces the inode, so restart to load it
  sudo docker compose -p telco-abc ps"
