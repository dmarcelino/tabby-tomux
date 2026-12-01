#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-only
# A pretend build for the demo: a quick first screenful of numbered compile steps (so there
# is history to scroll back through), then slow steps that outlive a Tabby restart.
total=400
mods=(api auth billing cache config db events http jobs mail metrics queue search storage users web)
for i in $(seq 1 "$total"); do
    m=${mods[$((i % ${#mods[@]}))]}
    printf '\e[2m[%3d/%d]\e[0m Compiling \e[1m%s\e[0m src/%s/part_%03d.rs\n' "$i" "$total" "$m" "$m" "$i"
    if [ "$i" -le 40 ]; then sleep 0.04; else sleep 0.6; fi
done
printf '\e[1;32m    Finished\e[0m release build in 3m 38s\n'
