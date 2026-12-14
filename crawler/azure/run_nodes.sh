#!/bin/bash
# Run nodes crawler on Azure then push to Huawei (cron entry, 00:30 UTC)
# Guard: only push if output is fresh (today) and non-empty, so a bad run
# never overwrites the good live file.
cd /home/azureuser
/usr/bin/python3 /home/azureuser/fetch_nodes.py >> /home/azureuser/nodes/cron.log 2>&1 || exit 1
TODAY=$(date -u +%F)
META=/var/www/html/nodes-meta.json
if [ ! -s /var/www/html/nodes.txt ] || [ ! -s "$META" ]; then echo "nodes output empty, not pushing"; exit 1; fi
if ! grep -q "$TODAY" "$META"; then echo "nodes meta not from today, not pushing"; exit 1; fi
/home/azureuser/push_nodes.sh >> /home/azureuser/nodes/cron.log 2>&1
