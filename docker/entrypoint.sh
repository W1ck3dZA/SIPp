#!/bin/sh
# Makes a self-signed certificate for TLS calls on first start, unless one is configured,
# then runs the API. The pair lives in the data volume so it survives image updates.
set -eu
dir="${SIPP_API_DATA_DIR}/tls"
if [ -z "${SIPP_API_TLS_CERT:-}" ]; then
  if [ ! -f "$dir/cert.pem" ]; then
    mkdir -p "$dir"
    openssl req -x509 -newkey rsa:2048 -nodes -days 3650 -subj "/CN=sipp-harness" \
      -keyout "$dir/key.pem" -out "$dir/cert.pem" 2>/dev/null
    chmod 600 "$dir/key.pem"
  fi
  export SIPP_API_TLS_CERT="$dir/cert.pem" SIPP_API_TLS_KEY="$dir/key.pem"
fi
exec "$@"
