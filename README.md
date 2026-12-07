# Moje finansije

Mobilna PWA aplikacija za evidenciju ličnih finansija. Interfejs je na srpskom, radi offline za lokalne podatke i nema PIN/lozinku niti šalje finansijske podatke na server.

Na GitHub repozitorijumu objavljuju se samo kod aplikacije i javni kursevi. Nemoj u repozitorijum dodavati JSON/CSV rezervne kopije sa svojim finansijskim podacima.

## Pokretanje na računaru

Uz Node.js 18 ili noviji, u PowerShell-u pokreni komandu `& .\start.ps1`, pa otvori `http://localhost:4173`. Lokalni server je potreban da bi IndexedDB i instalacija PWA radili pouzdano.

## Objavljivanje na GitHub Pages

Raspakuj ZIP i postavi sadržaj foldera `moje-finansije` u koren GitHub repozitorijuma. U repozitorijumu otvori **Settings → Pages**, pod **Build and deployment** izaberi **Deploy from a branch**, zatim granu `main` i folder `/(root)`. Posle objave adresa će biti `https://<korisničko-ime>.github.io/<ime-repozitorijuma>/`.

Folder `.github/workflows` sadrži dnevni zadatak koji preuzima i arhivira NBS kurseve u `rates.json`. Možeš ga pokrenuti odmah preko **Actions → Obnova dnevnog NBS kursa → Run workflow**; inače se pokreće svakog dana oko 08:30 UTC. GitHub Pages objavljuje statičke fajlove, zato se koristi ova datoteka umesto serverskog API-ja.

Kada se stranica otvori preko HTTPS-a, dodaj je na telefon: u Android Chrome-u izaberi **Instaliraj aplikaciju** ili **Dodaj na početni ekran**; na iPhone-u u Safariju izaberi **Podeli → Dodaj na početni ekran**. Aplikacija čuva račune i transakcije u IndexedDB na telefonu; prenos između uređaja radi se izvozom i vraćanjem JSON rezervne kopije.

## Kurs i privatnost

Kursevi EUR, USD i CHF proveravaju se pri otvaranju aplikacije, a GitHub Actions dnevno dopunjava javni fajl `rates.json`. Kurs API koristi NBS veb-servise i objavljuje neizmenjene vrednosti NBS srednjeg kursa. Tvoji računi i transakcije ostaju samo u lokalnom IndexedDB na telefonu.

Ako kurs nije dostupan, koristi se poslednji sačuvani kurs i aplikacija ga označava kao zastareo. Kurs nikad ne procenjuje. Ručni kurs je dostupan u Podešavanjima.

## Podaci

- IndexedDB za trajno skladištenje na uređaju.
- Automatski dnevni snimci i izvoz/vraćanje JSON rezervne kopije.
- Izvoz istorije transakcija u CSV.
- Uzorci nisu unapred ubačeni; mogu se dodati i ukloniti iz Podešavanja.
- Nema zaključavanja aplikacije.

## Struktura

`core.js` sadrži knjigu transakcija i obračune; `db.js` čuva podatke u IndexedDB; `screens.js`, `forms.js`, `forms2.js`, `charts.js` i `ui.js` su dostavljeni delovi; `app.js` povezuje navigaciju, akcije i osvežavanje kursa; `service-worker.js` omogućava offline rad i podržava ograničeno pozadinsko osvežavanje.

## Provera

Pokreni `node --test tests/core.test.cjs` da proveriš obračun prihoda, rashoda, prenosa, sefa, depozita, kamata i izmena transakcija.


