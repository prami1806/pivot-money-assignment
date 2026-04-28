#!/bin/sh
# Runs Vite with Node 20 regardless of the system Node version.
NODE20=/Users/pramita/.nvm/versions/node/v20.20.2/bin/node
exec "$NODE20" node_modules/.bin/vite --host 0.0.0.0 --port 5173
