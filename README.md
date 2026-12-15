# Technik masażysta – pytania z teorii

Darmowa strona do nauki teorii przed egzaminem zawodowym MED.10 (technik masażysta).

- **Nauka** – jedno losowe pytanie, po wyborze odpowiedzi albo „Nie wiem” od razu widać prawidłową. Zakres można zawęzić do wybranych prezentacji. Rozwiązane pytania nie wracają, dopóki nie skończy się pula.
- **Egzamin** – 40 pytań ze wszystkich kategorii, 60 minut, próg 50%.
- **Zgłoś błąd** – przycisk przy rozwiązanym pytaniu i w przeglądzie egzaminu. Przygotowuje treść zgłoszenia do udostępnienia, skopiowania albo dodania w [Issues](https://github.com/Bartmannn/teoretyczne-quizy/issues).

Strona to zwykły HTML, CSS i JavaScript, bez bazy danych i bez budowania. Postęp zapisuje się tylko w przeglądarce użytkownika.

## Uruchomienie na komputerze

Przeglądarka nie wczyta pytań, jeśli otworzysz `index.html` prosto z dysku. Uruchom prosty serwer w folderze projektu:

```
python -m http.server 8000
```

i wejdź na <http://localhost:8000>.

## Pytania

Każda kategoria to jeden plik w folderze `pytania/`, a lista plików jest w `pytania/index.json`. Format:

```json
{
  "kategoria": "Masaż",
  "prezentacje": [
    {
      "id": "shiatsu",
      "nazwa": "19. Shiatsu",
      "pytania": [
        {
          "pytanie": "Co oznacza słowo „shiatsu”?",
          "poprawna": "Ucisk palcem",
          "bledne": ["Dotyk dłoni", "Przepływ energii", "Spokojny oddech"],
          "wyjasnienie": "„Shi” to palec, a „atsu” to ucisk."
        }
      ]
    }
  ]
}
```

- **Nowe pytanie** – dopisz obiekt do listy `pytania`. Kolejność odpowiedzi losuje strona.
- **Nowa prezentacja** – dopisz obiekt do listy `prezentacje`. `id` musi być niepowtarzalne w pliku i lepiej go później nie zmieniać, bo łączy się z nim zapisany postęp.
- **Nowa kategoria** – dodaj plik i wpisz jego nazwę do `pytania/index.json`.

Pytanie z brakującym polem albo powtórzoną odpowiedzią strona pominie i wypisze w konsoli przeglądarki.

Liczbę pytań, czas i próg egzaminu ustawiają stałe na początku `js/exam.js`.

## Materiały źródłowe

Prezentacje i skrypty, z których powstały pytania, nie są częścią repozytorium. Folder `Materiały/` jest wpisany do `.gitignore`.
