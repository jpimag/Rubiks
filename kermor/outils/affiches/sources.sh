#!/bin/sh
# Récupère, dans le dossier courant, les gravures (domaine public), les papiers (CC0) et les polices libres.
set -e
mkdir -p src mat pol
ia() { curl -sL -o "src/$3.jpg" "https://archive.org/download/$1/page/n$2.jpg"; }
H=kunstformenderna00haec                       # Ernst Haeckel, Kunstformen der Natur, 1904
ia $H 46 meduse; ia $H 266 poulpe; ia $H 202 coffres; ia $H 190 etoiles
ia 11532723bsb 296 baudroie               # Goode et Bean, Oceanic Ichthyology, 1896
ia Illustrateddesc00Sieb 54 casque        # catalogue A. Siebe, vers 1870
ia Illustrateddesc00Sieb 34 plongeurs
for a in Paper003 Paper005; do curl -sL -o $a.zip "https://ambientcg.com/get?file=${a}_1K-JPG.zip"; unzip -oq $a.zip "${a}_1K-JPG_*.jpg" -d mat; rm $a.zip; done
for f in rye federo abril-fatface ultra oswald limelight; do npm pack @fontsource/$f --silent; mkdir -p pol/$f; tar xzf fontsource-$f-*.tgz -C pol/$f; rm fontsource-$f-*.tgz; done
# puis : python3 -I decouper.py ; node composer.js ; RANGER=../../assets python3 -I vieillir.py
