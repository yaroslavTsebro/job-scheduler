path "secret/data/pdp/email" {
  capabilities = ["read"]
}

path "secret/data/pdp/sms" {
  capabilities = ["read"]
}

path "secret/data/pdp/push" {
  capabilities = ["read"]
}

path "secret/metadata/pdp/*" {
  capabilities = ["list"]
}

path "auth/token/lookup-self" {
  capabilities = ["read"]
}

path "auth/token/renew-self" {
  capabilities = ["update"]
}
