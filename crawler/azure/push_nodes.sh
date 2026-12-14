#!/bin/bash
# Push nodes files from Azure to Huawei (Azure outdir is /var/www/html)
set -e
KEY="-i /home/azureuser/.ssh/id_huawei"
SCP="scp $KEY -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null"
SSH="ssh $KEY -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null"
$SCP /var/www/html/nodes.txt /var/www/html/nodes-list.txt /var/www/html/nodes-meta.json root@YOUR_SERVER_IP:/var/www/html/
$SSH root@YOUR_SERVER_IP "chmod 644 /var/www/html/nodes.txt /var/www/html/nodes-list.txt /var/www/html/nodes-meta.json"
echo "nodes pushed from Azure"
