# InclusiveInc

Demo pentru proiectul **„Platformă comunitară de AI lingvistic pentru accesibilitate digitală în România”** (master IITD, FII UAIC).

O aplicație web care face documentele, videoclipurile și conversațiile accesibile persoanelor cu deficiențe de vedere și de auz, în limba română.

**Demo live:** https://mariaistrate06.github.io/InclusiveInc/

## Ce face

| Funcție | În demo | Cum |
|---|---|---|
| OCR documente | real | Tesseract.js cu modelul `ron`, rulat în browser |
| Citire cu voce (TTS) | real | Web Speech API, voce română, evidențiere propoziție, viteză |
| Transcriere live (STT) | real | Recunoaștere vocală din browser (Chrome/Edge), vorbitori, fragmente nesigure marcate |
| Subtitrări | real | Sincronizare cu video, editare, export SRT / VTT / TXT |
| Simplificare text | simulat | Reguli pentru limbajul administrativ (în platforma reală: model de limbaj) |
| Validare comunitate | simulat | Flux complet acceptă / respinge / a doua opinie, salvat local |
| Accesibilitate | real | Mărime text, contrast ridicat, spațiere, fără animații, RO/EN, navigare din tastatură |

Recomandat: Chrome sau Edge pe desktop.

## Rulare locală

```bash
npm install
npm start
```

Apoi deschide http://localhost:4200.

## Deploy

La fiecare push pe `main`, GitHub Actions construiește aplicația și o publică pe GitHub Pages (`.github/workflows/deploy.yml`).

## Structură

```
src/app/
  core/      servicii: OCR, voce, i18n, accesibilitate, date demo, simplificare
  pages/     Acasă, Document, Transcriere live, Video/subtitrări, Comunitate, Despre
  shared/    iconițe, player de citire, statusuri
public/demo/ fișierele exemplu (adeverință scanată, video curs)
```

Angular 22 · fără backend · datele rămân în browser.
