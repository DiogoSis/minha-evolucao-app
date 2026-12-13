#!/usr/bin/env bash
# Gera os ícones do app a partir do glifo "scale-bathroom" (U+F0473) de MaterialCommunityIcons,
# que já vem com @expo/vector-icons. Rode da raiz do projeto: bash scripts/make-icons.sh
set -euo pipefail
FONT=node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/MaterialCommunityIcons.ttf
GLYPH=$'\U000F0473'
BG='#205e4b' # colors.primary (src/theme.ts)
glyph() { # $1 = fundo, $2 = tamanho do glifo, $3 = saída
  magick -size 1024x1024 "xc:$1" -font "$FONT" -pointsize "$2" -fill white \
    -gravity center -annotate +0+0 "$GLYPH" -strip "$3"
}
glyph "$BG" 680 assets/icon.png
glyph none 500 assets/android-icon-foreground.png
glyph none 500 assets/android-icon-monochrome.png
echo "Ícones gerados em assets/."
