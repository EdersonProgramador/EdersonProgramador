# VSL — IA no Trabalho (assets binários em base64)

Vídeo e capa da página `/ia-no-trabalho`, servidos pelo próprio site em
`/ia-no-trabalho/vsl.mp4` e `/ia-no-trabalho/vsl-poster.jpg` (CSP da rota é
`media-src 'self'`, sem afrouxar).

## Por que base64

O push pelo conector GitHub (snapshot) só aceita arquivos UTF-8, sem binário.
Por isso os arquivos ficam aqui como texto `.b64`, fora de `public/` (o `.b64`
não vai para o dist público), e `scripts/vercel-postbuild.mjs` decodifica para
`dist/ia-no-trabalho/` após copiar o dist. Falha de decode quebra o build.

## Conteúdo

- `vsl.mp4.b64.part01` + `part02` — vídeo web otimizado: 720×1280,
  H.264 + AAC, 88,2s, faststart (moov no início), ~3,9 MB. Em duas partes
  porque o request do conector GitHub recusou o arquivo único (HTTP 413);
  o postbuild concatena as partes em ordem e quebra se faltar alguma.
- `vsl-poster.jpg.b64` — capa 720×1280, ~65 KB.

## Como regenerar

A partir do vídeo original 1080×1920:

```bash
ffmpeg -i vsl-ia-no-trabalho-vertical.mp4 \
  -vf scale=720:1280:flags=lanczos \
  -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 24 -preset medium \
  -maxrate 900k -bufsize 1800k -c:a aac -b:a 96k -ac 2 \
  -movflags +faststart vsl.mp4
ffmpeg -i preview-12s.jpg -vf scale=720:1280 -q:v 4 vsl-poster.jpg
base64 -w 120 vsl.mp4 > vsl.mp4.b64
# dividir em duas metades por linhas e renomear para part01/part02:
split -n l/2 -d vsl.mp4.b64 vsl.mp4.b64.part
base64 -w 120 vsl-poster.jpg > vsl-poster.jpg.b64
```
