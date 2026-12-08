#!/bin/sh
# Recrea bucket y colas al arrancar LocalStack y restaura los objetos respaldados.
set -eu

bucket="${DRIVE_BUCKET:?}"
queue="${DRIVE_QUEUE:?}"
dlq="${DRIVE_DLQ:?}"
backup="${DRIVE_BACKUP_DIR:?}"
marker="$backup/.restored"

rm -f "$marker"
mkdir -p "$backup/objects"

awslocal s3api head-bucket --bucket "$bucket" 2>/dev/null || awslocal s3 mb "s3://$bucket"

dlq_url=$(awslocal sqs create-queue --queue-name "$dlq" --query QueueUrl --output text)
dlq_arn=$(awslocal sqs get-queue-attributes --queue-url "$dlq_url" \
  --attribute-names QueueArn --query Attributes.QueueArn --output text)
queue_url=$(awslocal sqs create-queue --queue-name "$queue" --query QueueUrl --output text)

attributes=$(mktemp)
printf '{"VisibilityTimeout":"60","ReceiveMessageWaitTimeSeconds":"20","RedrivePolicy":"{\\"deadLetterTargetArn\\":\\"%s\\",\\"maxReceiveCount\\":20}"}' \
  "$dlq_arn" > "$attributes"
awslocal sqs set-queue-attributes --queue-url "$queue_url" --attributes "file://$attributes"
rm -f "$attributes"

awslocal s3 sync "$backup/objects" "s3://$bucket" --only-show-errors
restored=$(find "$backup/objects" -type f | wc -l | tr -d ' ')
touch "$marker"
echo "Recursos S3/SQS listos; objetos restaurados: $restored"
