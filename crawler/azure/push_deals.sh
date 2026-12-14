#!/bin/bash
# Push deals.json + today's archive from Azure to Huawei, rebuild index on Huawei
set -e
TODAY=$(date -u +%F)
KEY="-i /home/azureuser/.ssh/id_huawei"
SCP="scp $KEY -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null"
SSH="ssh $KEY -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null"
$SCP /home/azureuser/deals.json root@YOUR_SERVER_IP:/var/www/html/deals.json
$SCP /var/www/html/deals/$TODAY.html root@YOUR_SERVER_IP:/var/www/html/deals/$TODAY.html
$SSH root@YOUR_SERVER_IP "chmod 644 /var/www/html/deals.json /var/www/html/deals/$TODAY.html && python3 /opt/rebuild_deals_index.py"
echo "deals pushed from Azure for $TODAY"
