# Studio 3D pentru personajul tău (Ninja)

Un studio în browser în care personajul tău de desene animate trăiește într-o lume 3D pe care o controlezi complet. Filmezi direct de aici clipuri pentru YouTube (16:9) sau Shorts (9:16).

## Ce poți controla

| Zonă | Ce face |
|---|---|
| **Personaj** | Două modele pe același schelet: **Ninja** (după desenul tău: glugă gri, mască albastră cu margini galbene, ochi albi, katana pe spate) și **Ursuleț**. Culori separate pentru costum, fașă, pantaloni, încălțări, mască și marginea măștii. 14 mimici (fericit, râde, trist, plânge, furios, surprins, speriat, gânditor, face cu ochiul, îndrăgostit, somnoros, șmecher, dezgustat, neutru), clipit automat, privirea urmărește camera. 19 poziții animate (scoate sabia, în gardă, meditează, stă, face cu mâna, merge, aleargă, dansează, sare, stă jos, arată, se gândește, aplaudă, sărbătorește, ridică din umeri, se înclină, se ferește, mâinile în șold, palma pe față). Culori, pălării, mărime, nume. |
| **Vorbire** | Balon de text deasupra capului, voce sintetizată, **lip-sync** după un fișier audio cu vocea ta (gura se mișcă după volum și timbru) sau după microfon. |
| **Lume** | 10 locații: câmpie, pădure, plajă (cu valuri), oraș (ferestre aprinse noaptea), deșert, iarnă, pe Lună, tabără, studio, green screen. Cu AI, orice loc descris în cuvinte. |
| **Cer** | Ora din zi (soarele se mișcă, umbrele se schimbă), direcția soarelui, ciclu zi/noapte, lună și stele noaptea. |
| **Vreme** | Senin, înnorat, ploaie, ninsoare, furtună cu fulgere și tunete, ceață. Intensitate, nori, vânt. |
| **VFX** | Foc, fum, explozie (cu lumină, tremur de cameră și sunet), sclipici, magie, confetti, artificii, inimioare, praf, baloane de săpun, fulger, bombă de fum (ninja dispare și reapare lângă).  |
| **Obiecte 3D** | 28 de obiecte (copaci, case, mașini, felinare, foc de tabără, panou cu text, rachetă…). Clic pe un obiect îl selectezi, apoi îl tragi, rotești, mărești, recolorezi, duplici sau ștergi. |
| **Sunet** | Ambianță generată care se potrivește singură cu locul, vremea și ora (păsări ziua, greieri noaptea, valuri, oraș, vânt, ploaie, trosnet de foc). 14 efecte sonore. 5 stiluri de muzică generată sau muzica ta. |
| **Cameră** | 8 unghiuri cu tranziție lină (larg, mediu, prim-plan, de jos, de sus, lateral, din spate, peste umăr), rotire automată, zoom, urmărire. |
| **Regie** | O „secvență” pe secunde (`3: ninja e surprins, explozie`) pe care o rulezi și o filmezi dintr-o apăsare. |
| **Export** | Înregistrare video MP4 (sau WebM, după browser) cu tot sunetul inclus, în 540p, 720p sau 1080p. |

## Dialog automat din audio (tab-ul „Istorioară”)

1. Încarci clipul cu vocile reale (video sau audio, două persoane care vorbesc).
2. Sunetul se împarte singur pe replici (după pauze), iar vorbitorii se ghicesc după înălțimea vocii. Corectezi cu tastele 1–4 pe linia de timp.
3. Fiecare personaj mișcă gura doar când vorbește vocea lui. Cel care vorbește schimbă singur gesturile pe accentele vocii, iar cel care ascultă dă din cap și reacționează.
4. Camera nu stă niciodată pe loc: se apropie, face arc, ridică sau se depărtează lent, cu un mic tremur de mână. Taie singură la cine vorbește și, în replicile lungi, schimbă încadrarea sau arată reacția celui care ascultă. Ritmul tăieturilor se alege din Setări (Calm, Normal, Alert).
5. Mișcarea e moale, ca în Gang Beasts (ragdoll): articulațiile sunt arcuri care se leagănă și întârzie, iar corpul se clatină. Un pumn sau un șut din descriere („Roșu merge la Ninja și îl lovește”) îl dărâmă pe cel lovit, care se ridică după câteva secunde. Cu glisorul „Mișcare moale” treci de la rigid la gelatină.

În prompt: „ragdoll” / „moale” pornește mișcarea moale, „rigid” o oprește, „cade” îl trântește.

## Prompt

Scrii în bara de sub scenă, în română (cu sau fără diacritice) sau în engleză. Exemple:

- `noapte pe plajă cu ploaie, ninja e surprins și face cu mâna, artificii`
- `apus în deșert, cadru larg, muzică epică`
- `iarnă, ninsoare puternică, 3 brazi și un om de zăpadă`
- `ninja e fericit și spune "Salut, prieteni! Bine ați venit!"`
- `ora 15, furtună în oraș, ninja e speriat și se ferește`
- `green screen, prim plan, ninja râde`
- `noapte în oraș, ninja în gardă, apoi bombă de fum`
- `apus, ninja scoate sabia, muzică epică, cadru de jos`
- `mască roșie` / `ursuleț` / `ca ninja`

Parserul local înțelege locuri, ore, vremea, mimici, poziții, efecte, sunete, muzică, unghiuri de cameră, obiecte (cu număr și culoare: `o casă roșie`, `5 copaci`), pălării și culoarea personajului (`ninja e albastru`, `mască verde`).

Când pagina e deschisă în Claude, căsuța **AI** trimite promptul la Claude, care poate compune locuri care nu sunt în listă („o insulă vulcanică”, „un parc de distracții la apus”) și poate combina mai liber totul.

## Taste și mouse

- Trage pe scenă: rotești camera. Rotița: zoom. Clic dreapta: muți camera.
- Trage personajul sau un obiect: îl muți. Dublu-clic pe sol: personajul merge acolo (Shift + dublu-clic: aleargă).
- `H`: ecran curat, fără panouri. `Delete`: șterge obiectul selectat.

## Cum filmezi un clip

1. Alege formatul (16:9 sau 9:16) și rezoluția.
2. Pregătește vocea: înregistreaz-o separat (telefon, Audacity) și încarc-o la **Personaj → Vocea ta**. Gura se mișcă singură, iar vocea intră în video.
3. Apasă **Înregistrează** (sau **Rulează și înregistrează** în Secvență), joacă scena, apoi **Oprește**. Fișierul se descarcă.
4. Pentru montaj separat: green screen, apoi decupezi verdele în editor.

Vocea sintetizată din butonul „Spune (voce)” se aude în difuzoare dar **nu** intră în înregistrare. Pentru video folosește un fișier audio cu vocea.

## Pornire pe calculatorul tău

Pagina are nevoie de un mic server local (browserele nu încarcă module din `file://`):

- **Windows:** dublu-clic pe `start.bat` (are nevoie de Python instalat), apoi deschide http://localhost:8000
- **Mac/Linux:** `./start.sh`, apoi deschide http://localhost:8000
- **Alternativă cu Node:** `npx serve .`

Local merg în plus microfonul pentru lip-sync live și vocea sintetizată a browserului. Three.js se încarcă de pe cdn.jsdelivr.net, deci e nevoie de internet.

## Structura

```
index.html        pagina și panourile
css/studio.css    aspectul
js/main.js        leagă totul: scena, interfața, camerele, înregistrarea, secvența
js/character.js   personajul: modele (ninja, ursuleț), schelet, mimici, poziții, lip-sync
js/world.js       locații și obiecte 3D
js/sky.js         soare, lună, stele, nori, lumini
js/weather.js     ploaie, ninsoare, furtună, ceață
js/vfx.js         sistemul de particule pentru efecte
js/audio.js       ambianță, efecte sonore, muzică, voce
js/prompt.js      înțelegerea promptului (local și cu Claude)
```

Ca să adaugi un model nou, scrie o funcție `buildX()` în `character.js` (după modelul `buildNinja`) și o intrare în `STYLES`. Ca să adaugi o mimică nouă, pune o linie în `EXPRESSIONS` din `character.js`. Pentru o poziție, o funcție în `POSES`. Pentru un obiect, un `case` în `makeObject` din `world.js`. Pentru o locație, o intrare în `LOCATIONS`. Pentru cuvinte noi în prompt, `add(...)` în `prompt.js`.
