# VT RADARAS – Vilnius

Lengva, statinė Vilniaus viešojo transporto stebėjimo svetainė, skirta GitHub Pages.

## Kas įtraukta

- Tamsus, prisitaikantis dizainas.
- Pradinis puslapis – interaktyvus Vilniaus žemėlapis.
- Autobusų ir troleibusų filtrai.
- Paieška pagal maršrutą, garažinį numerį ir kryptį.
- GPS atnaujinimas kas 20 sekundžių.
- Pirmenybė teikiama `gps_full.txt`, atsarginis šaltinis – `gps.txt`.
- Naudojamas Leaflet ir OpenStreetMap.

## Įdiegimas GitHub Pages

1. Sukurk GitHub paskyrą arba prisijunk prie jos.
2. Sukurk naują repository, pavadinimu `vt-radaras`.
3. Įkelk visus šio aplanko failus į repository šakninį katalogą.
4. Atidaryk **Settings → Pages**.
5. Pasirink **Deploy from a branch**.
6. Branch pasirink `main`, katalogą `/ (root)` ir spausk **Save**.
7. Palauk, kol GitHub pateiks svetainės adresą.

## Duomenų šaltiniai, kuriuos pateikė projekto užsakovas

### GPS
- https://stops.lt/vilnius/gps_full.txt
- https://stops.lt/vilnius/gps.txt

### GTFS
- https://stops.lt/vilnius/gtfs.zip
- https://stops.lt/LVA/lva/gtfs.zip
- https://jbb.ghsq.de/gtfs/lt-ltglink.gtfs.zip
- https://visimarsrutai.lt/gtfs

### GTFS-RT
- https://stops.lt/vilnius/trip_updates.pb
- https://stops.lt/vilnius/vehicle_positions.pb
- https://stops.lt/vilnius/gtfs_realtime.pb
- https://visimarsrutai.lt/gtfs-realtime

### Kiti pateikti GPS / API šaltiniai
- https://stops.lt/LVA/gps.txt
- https://trcapi.dutrys.com/api/v3/buckets/2/legacy/realtime/vehicles
- https://trcapi.dutrys.com/api/v3/buckets/1/legacy/realtime/vehicles

## Svarbūs apribojimai

GitHub Pages talpina tik statinius failus – jame negalima paleisti serverio ar suplanuotų užduočių. Ši pirmoji versija bando skaityti GPS tekstinius failus tiesiai iš naršyklės. Jei duomenų tiekėjas neleidžia CORS užklausų, naršyklė jų negaus; tada reikės atskiro tarpinio sprendimo, pvz., Cloudflare Worker.

GTFS ZIP, GTFS-RT Protobuf, LVA ir LTG Link duomenų apdorojimas įtrauktas į projekto šaltinių sąrašą, bet ši pradinė versija dar jų nerodo žemėlapyje. Taip pat GPS failo transporto tipų priskyrimas remiasi `gps_full.txt` stulpeliu `Transportas`.

Žemėlapio plytelės ir Leaflet biblioteka gaunami iš išorinių CDN / OpenStreetMap paslaugų. Reikia laikytis jų naudojimo sąlygų ir atribucijos reikalavimų.
