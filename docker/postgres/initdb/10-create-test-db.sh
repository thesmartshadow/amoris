#!/bin/sh
# Runs once, on an empty data volume. Creates the database Pest uses.
set -e
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
    -c "CREATE DATABASE amoris_test OWNER \"$POSTGRES_USER\";"
