# TLS certificate for nginx (P10a)

nginx serves HTTPS when this folder holds `fullchain.pem` and `privkey.pem` (readable by uid 101).
`scripts/deploy/certbot-deploy-hook.sh` copies them here from Let's Encrypt after every issue or
renewal and reloads nginx. The `.pem` files are never committed (`.gitignore`). docs/RUNBOOK.md §TLS.
