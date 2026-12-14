#!/bin/bash
# Run deals crawler on Azure then push to Huawei (cron entry, 02:00 UTC)
# Guard: only push if deals.json date is today and non-empty, so a bad run
# never overwrites the good live file.
cd /home/azureuser
/usr/bin/python3 /home/azureuser/fetch_deals.py >> /home/azureuser/deals.log 2>&1 || exit 1
TODAY=$(date -u +%F)
if [ ! -s /home/azureuser/deals.json ]; then echo "deals.json empty, not pushing"; exit 1; fi
if ! grep -q "$TODAY" /home/azureuser/deals.json; then echo "deals.json date not today, not pushing"; exit 1; fi
/home/azureuser/push_deals.sh >> /home/azureuser/deals.log 2>&1
