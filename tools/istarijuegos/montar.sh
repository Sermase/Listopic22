#!/usr/bin/env bash
# Añade IstariJuegos a la web ya compilada. Va después del build y solo en Hosting:
# así los juegos no acaban dentro de la app de Android.
set -euo pipefail
raiz="$(cd "$(dirname "$0")/../.." && pwd)"
dist="${1:-$raiz/frontend/dist}"
rm -rf "$dist/istarijuegos"
cp -R "$raiz/juegos" "$dist/istarijuegos"
# El menú se sirve en /istarijuegos sin redirección (ver firebase.json).
mv "$dist/istarijuegos/index.html" "$dist/istarijuegos.html"
