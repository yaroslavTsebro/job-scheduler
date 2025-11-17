#!/bin/sh
set -e

export VAULT_ADDR='http://vault:8200'

echo "Installing jq..."
apk add --no-cache jq

sleep 5

echo "Checking Vault status..."
vault status || true

if vault status 2>&1 | grep -q "Sealed.*true\|not yet initialized"; then
  echo "Initializing Vault..."

  vault operator init -key-shares=1 -key-threshold=1 -format=json > /vault/file/init.json

  UNSEAL_KEY=$(cat /vault/file/init.json | jq -r '.unseal_keys_b64[0]')
  ROOT_TOKEN=$(cat /vault/file/init.json | jq -r '.root_token')

  echo "Unsealing Vault..."
  vault operator unseal $UNSEAL_KEY

  echo "Logging in..."
  vault login $ROOT_TOKEN

  echo "Enabling KV secrets engine..."
  vault secrets enable -path=secret kv-v2

  echo "Enabling userpass auth method..."
  vault auth enable userpass

  echo "Enabling approle auth method..."
  vault auth enable approle

  echo "Creating policies..."
  vault policy write app-policy /vault/policies/app-policy.hcl
  vault policy write user-policy /vault/policies/user-policy.hcl
  vault policy write service-policy /vault/policies/service-policy.hcl
  vault policy write admin-policy /vault/policies/admin-policy.hcl

  echo "Creating userpass users..."
  vault write auth/userpass/users/admin \
    password=admin_password \
    policies=admin-policy

  vault write auth/userpass/users/manager \
    password=manager_password \
    policies=user-policy

  vault write auth/userpass/users/user \
    password=user_password \
    policies=user-policy

  echo "Creating AppRole for main app..."
  vault write auth/approle/role/main-app \
    token_policies=app-policy \
    token_ttl=1h \
    token_max_ttl=4h \
    secret_id_ttl=10m \
    secret_id_num_uses=40

  echo "Creating AppRole for notification service..."
  vault write auth/approle/role/notification-service \
    token_policies=service-policy \
    token_ttl=1h \
    token_max_ttl=4h \
    secret_id_ttl=10m \
    secret_id_num_uses=40

  echo "Creating AppRole for analytics service..."
  vault write auth/approle/role/analytics-service \
    token_policies=service-policy \
    token_ttl=1h \
    token_max_ttl=4h \
    secret_id_ttl=10m \
    secret_id_num_uses=40

  echo "Getting AppRole credentials..."
  MAIN_APP_ROLE_ID=$(vault read -format=json auth/approle/role/main-app/role-id | jq -r '.data.role_id')
  MAIN_APP_SECRET_ID=$(vault write -format=json -f auth/approle/role/main-app/secret-id | jq -r '.data.secret_id')

  NOTIFICATION_ROLE_ID=$(vault read -format=json auth/approle/role/notification-service/role-id | jq -r '.data.role_id')
  NOTIFICATION_SECRET_ID=$(vault write -format=json -f auth/approle/role/notification-service/secret-id | jq -r '.data.secret_id')

  ANALYTICS_ROLE_ID=$(vault read -format=json auth/approle/role/analytics-service/role-id | jq -r '.data.role_id')
  ANALYTICS_SECRET_ID=$(vault write -format=json -f auth/approle/role/analytics-service/secret-id | jq -r '.data.secret_id')

  echo "Saving AppRole credentials..."
  cat > /vault/file/main-app-approle.json << EOF
{
  "role_id": "$MAIN_APP_ROLE_ID",
  "secret_id": "$MAIN_APP_SECRET_ID"
}
EOF

  cat > /vault/file/notification-service-approle.json << EOF
{
  "role_id": "$NOTIFICATION_ROLE_ID",
  "secret_id": "$NOTIFICATION_SECRET_ID"
}
EOF

  cat > /vault/file/analytics-service-approle.json << EOF
{
  "role_id": "$ANALYTICS_ROLE_ID",
  "secret_id": "$ANALYTICS_SECRET_ID"
}
EOF

  echo "Saving root token for app..."
  echo "$ROOT_TOKEN" > /vault/file/app-token.txt

  echo "Adding initial secrets..."
  vault kv put secret/pdp/database \
    host=postgres \
    port=5432 \
    username=app_user \
    password=super_secret_password

  vault kv put secret/pdp/email \
    smtp_host=smtp.example.com \
    smtp_port=587 \
    smtp_user=mailer@example.com \
    smtp_password=email_secret_password

  vault kv put secret/pdp/sms \
    provider=twilio \
    api_key=twilio_api_key_here \
    api_secret=twilio_api_secret_here

  vault kv put secret/pdp/push \
    provider=firebase \
    api_key=firebase_api_key_here

  vault kv put secret/services/notification \
    queue_url=redis://redis:6379 \
    batch_size=100

  vault kv put secret/services/analytics \
    warehouse_url=postgres://postgres:5432/analytics \
    api_key=analytics_api_key

  echo "Vault initialization complete!"
  echo "Root Token: $ROOT_TOKEN"
  echo "Unseal Key: $UNSEAL_KEY"
  echo "Main App Role ID: $MAIN_APP_ROLE_ID"
  echo "Notification Service Role ID: $NOTIFICATION_ROLE_ID"
  echo "Analytics Service Role ID: $ANALYTICS_ROLE_ID"
else
  echo "Vault already initialized, checking seal status..."

  if vault status 2>&1 | grep -q "Sealed.*true"; then
    echo "Vault is sealed, unsealing..."
    UNSEAL_KEY=$(cat /vault/file/init.json | jq -r '.unseal_keys_b64[0]')
    vault operator unseal $UNSEAL_KEY
  fi
fi

echo "Vault is ready!"
