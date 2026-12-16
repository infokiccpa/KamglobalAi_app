# Go-live checklist: backup, staging and server settings

Nothing on this page runs by itself. Each step is done once on the server by a person with SSH access.

## 1. Settings in `backend/.env`

| Name | Why it is needed |
|---|---|
| `DATA_KEY` | Encrypts sensitive HR data and two-step sign-in secrets. Keep a copy outside the server: without it that data cannot be read, even from a backup. |
| `SITE_URL` | Address used in links inside emails, including the "forgot password" link. |
| `TRUST_PROXY=1` | The server is behind nginx. Without it, the office IP check for check-in sees nginx's address instead of the person's. |
| `EMAIL_USER`, `EMAIL_PASS`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` | Sending mail. Without them, password reset and invoice mail do not work. |
| `REQUIRE_2FA` | Set to `true` to require two-step sign-in for admin roles. |

nginx must pass the visitor's address: `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`

## 2. Daily backup

Install `mongodump` (package `mongodb-database-tools`), then run the script once by hand:

```bash
sudo bash /var/www/kamglobalai-com/scripts/backup.sh
```

Then add it to cron (`sudo crontab -e`), every night at 02:30:

```cron
30 2 * * * bash /var/www/kamglobalai-com/scripts/backup.sh >> /var/log/kamglobal-backup.log 2>&1
```

Backups go to `/var/backups/kamglobal` and are kept for 14 days (`BACKUP_DIR` and `KEEP_DAYS` change this).

**Copy them off the server too.** A backup on the same disk is lost with the server. Use `rclone` or `scp` to another machine or cloud drive.

### Restore

Restoring replaces data. Try it on staging first.

```bash
mongorestore --uri="<database address>" --archive=/var/backups/kamglobal/db-YYYYMMDD-HHMM.archive.gz --gzip --drop
tar -xzf /var/backups/kamglobal/uploads-YYYYMMDD-HHMM.tar.gz -C /var/www/kamglobalai-com/backend
pm2 restart kamglobal-backend
```

To restore into the staging database, add `--nsFrom='<live db>.*' --nsTo='kamglobal_staging.*'`.

## 3. Staging site

A second copy where changes are tried before they reach the live site.

1. DNS: point `staging.kamglobalai.com` at the server.
2. Code, in its own folder:
   ```bash
   git clone <repository address> /var/www/kamglobalai-staging
   cd /var/www/kamglobalai-staging && git checkout erp
   npm install --omit=dev --prefix backend && npm install --prefix frontend && npm run build --prefix frontend
   ```
3. `backend/.env` for staging must differ from live:
   - `PORT=5002`
   - `MONGODB_URI` pointing at a separate database, `kamglobal_staging`
   - its own `JWT_SECRET` and `DATA_KEY`
   - `SITE_URL=https://staging.kamglobalai.com` and `CORS_ORIGIN=https://staging.kamglobalai.com`
   - **no `EMAIL_*` values**, so test data never mails a real customer
4. Start it: `cd backend && NODE_ENV=production pm2 start src/index.js --name kamglobal-staging && pm2 save`
5. nginx: a server block for the staging name that serves `frontend/dist`, proxies `/api` and `/uploads` to port 5002, and asks for a password (`auth_basic`) so the public and search engines stay out. Then add HTTPS with `certbot`.

Do not copy live data into staging unless it is needed; it holds salaries and customer details.

## 4. Before the first real use

- Branches: company details, office IP or location if check-in is to be restricted.
- Payroll: salary rules and income-tax slabs from your CA or consultant.
- Finance: invoice settings, then customers, vendors and old unpaid invoices by import.
- HR: employees by import, then logins under Users & access.
- Take a backup, and try restoring it on staging once.
