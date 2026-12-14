#!/bin/bash
# Run deals crawler then push to Huawei (cron entry)
cd /opt/deals
# Guard (2026-11-28): if the crawler fails / returns empty it exits non-zero
# and the push must NOT run, so a stale-but-good file stays live.
python3 /opt/deals/fetch_deals.py >> /opt/deals/fetch_deals.log 2>&1 || exit 1
/opt/deals/push_deals.sh >> /opt/deals/fetch_deals.log 2>&1
