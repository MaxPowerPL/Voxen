<div align="center">

  <img src="assets/images/voxen-logo.svg" alt="Voxen Logo" width="200" height="auto" />

  # Voxen

  **Nowoczesny komunikator inspirowany Discordem zbudowany w Electron + Node.js**
  <br>
  *Szybka, elegancka komunikacja z interfejsem opartym na MVC*

  <p>
    <a href="https://github.com/MaxPowerPL/Voxen/releases/tag/v0.2.0-alpha">
      <img src="https://img.shields.io/github/v/tag/MaxPowerPL/Voxen?label=VERSION&style=for-the-badge&color=238636" alt="Wersja" />
    </a>
    <a href="#">
      <img src="https://img.shields.io/badge/Status-Alpha-important?style=for-the-badge" alt="Status" />
    </a>
    <a href="https://www.electronjs.org/">
      <img src="https://img.shields.io/badge/Electron-33-47848F?style=for-the-badge&logo=electron&logoColor=white" alt="Electron" />
    </a>
    <a href="https://nodejs.org/">
      <img src="https://img.shields.io/badge/Node.js-22-339933?style=for-the-badge&logo=node.js&logoColor=white" alt="Node.js" />
    </a>
    <a href="https://github.com/MaxPowerPL/Voxen/stargazers">
      <img src="https://img.shields.io/github/stars/MaxPowerPL/Voxen?style=for-the-badge&color=yellow" alt="Stars" />
    </a>
    <a href="https://github.com/MaxPowerPL/Voxen">
      <img src="https://img.shields.io/github/last-commit/MaxPowerPL/Voxen?style=for-the-badge" alt="Last Commit" />
    </a>
    <a href="LICENSE">
      <img src="https://img.shields.io/badge/License-Custom%20Proprietary-green?style=for-the-badge" alt="License" />
    </a>
  </p>

  <p>
    <a href="#-o-projekcie">📖 O Projekcie</a> •
    <a href="#-funkcjonalności">✨ Funkcjonalności</a> •
    <a href="#-instalacja-i-uruchomienie">🚀 Instalacja</a> •
    <a href="#-struktura-projektu">📂 Struktura</a> •
    <a href="#%EF%B8%8F-roadmapa">🗺️ Roadmapa</a>
  </p>
</div>

---

## 📖 O Projekcie

Voxen to desktopowy komunikator instant messaging zbudowany na Electron + Node.js i inspirowany Discordem. Projekt korzysta z Chromium, Context Isolation, SQLite WAL oraz natywnego mock serwera WebSocket.

Aplikacja wykorzystuje HTML/CSS i JavaScript w rendererze oraz Node.js w procesie głównym. Obsługuje 26 modułów funkcjonalnych, kompatybilne hasła scrypt, trwałą bazę SQLite i wbudowany WebSocket.

### 🎯 Aktualna Wersja: `v0.2.0-alpha`
Pierwsza publiczna wersja alfa zawiera kompletny system logowania z walidacją, główny interfejs z trzema kolumnami (serwery, kanały, czat), wsparcie dla statusów użytkownika oraz podstawową strukturę UI gotową pod implementację WebSocket dla komunikacji real-time. System jest w pełni funkcjonalny jako frontend z przykładowymi danymi.

---

## ✨ Funkcjonalności

Co już działa w tej wersji?

- [x] **System Logowania**:
  - Walidacja email i hasła: Sprawdzanie formatu oraz zgodności danych z bazą JSON.
  - Obsługa błędów: Komunikaty o błędnych danych wyświetlane w czasie rzeczywistym.
  - Binding klawiatury: Enter w polu email przenosi fokus na hasło, Enter w haśle loguje.
- [x] **Interfejs w Stylu Discord**:
  - Trzy kolumny: Serwery (72px), kanały/konwersacje (240px), obszar czatu (elastyczny).
  - Okrągłe przyciski serwerów: Z emoji lub custom logo, dynamiczny hover effect.
  - Lista konwersacji: Z avatarami, statusami (online/idle/dnd/offline) i wskaźnikiem aktywności.
- [x] **Electron Architecture**:
  - Main Process: SQLite, security, IPC and WebSocket.
  - Preload: Secure `contextBridge` API.
  - Renderer: HTML/CSS/JavaScript Discord-inspired UI.
- [x] **Chat Real-Time**:
  - Embedded mock WebSocket server and reconnecting Node client.

---

## 🛠️ Technologie

Projekt został zbudowany przy użyciu:

| Technologia | Opis |
| :--- | :--- |
| **Electron 33** | Desktop shell, BrowserWindow, IPC i natywne powiadomienia. |
| **Node.js 22** | Proces główny, kontrolery, bezpieczeństwo i integracje. |
| **better-sqlite3** | Kompatybilny silnik SQLite z obsługą WAL. |
| **ws** | Wbudowany WebSocket server/client. |
| **Sharp** | Generowanie miniatur obrazów i plików. |

---

## 🚀 Instalacja i Uruchomienie

Aby uruchomić projekt na swoim komputerze, wykonaj następujące kroki:

### 1. Wymagania
- Node.js 22 lub nowszy
- npm
- System operacyjny: Windows, macOS lub Linux

### 2. Klonowanie repozytorium
```bash
git clone https://github.com/MaxPowerPL/Voxen
cd Voxen
```

### 3. Konfiguracja środowiska

### 4. Instalacja zależności
```bash
npm install
npm exec electron-rebuild -f -w better-sqlite3
```

### 5. Uruchomienie
```bash
npm run start
```

### 6. Sterowanie
- **Logowanie**: Email: `admin@admin.pl`, Hasło: `admin123` (domyślne konto testowe).
- **Enter**: W polu email → przenosi fokus na hasło. W polu hasło → loguje.
- **Przyciski serwerów**: Kliknięcie wyświetla nazwę serwera w konsoli (TODO: ładowanie kanałów).
- **Lista kontaktów**: Kliknięcie otwiera konwersację (zmienia tytuł czatu).

---

## 📂 Struktura Projektu

```text
📦 Voxen
┣ 📂 assets/
┃ ┣ 📂 images/
┃ ┃ ┣ 🖼️ logo.ico                # Ikona aplikacji (Windows taskbar)
┃ ┃ ┗ 🖼️ login_background.png    # Tło ekranu logowania
┣ 📂 src/
┃ ┣ 📂 main/
┃ ┃ ┣ 📜 main.js                 # Electron main process
┃ ┃ ┣ 📂 database/               # SQLite WAL engine
┃ ┃ ┣ 📂 controllers/            # Auth/App IPC controllers
┃ ┃ ┣ 📂 network/                # WebSocket client/mock server
┃ ┃ ┣ 📂 security/               # scrypt and session compatibility
┃ ┃ ┣ 📂 storage/                # Attachments and thumbnails
┃ ┃ ┗ 📂 notifications/          # Electron notifications
┃ ┣ 📂 preload/
┃ ┃ ┗ 📜 preload.js              # Secure contextBridge
┃ ┗ 📂 renderer/
┃   ┣ 📜 index.html
┃   ┣ 📜 app.js
┃   ┗ 📜 styles.css
┣ 📂 tests/
┃ ┗ 📜 core.test.js              # 26-module Node regression suite
┣ 📜 package.json
┣ 📜 package-lock.json
┣ 📜 voxen.db                    # Kompatybilna baza SQLite (preserved)
┣ 📜 LICENSE                     # Licencja Custom Proprietary
┗ 📜 README.md
```

### Opis głównych modułów:
#### `src/main/`
Electron Main: SQLite, scrypt, sesje, IPC, WebSocket, storage i powiadomienia.

#### `src/preload/`
Bezpieczny `contextBridge` wystawia `window.voxenAPI` do rendereru.

#### `src/renderer/`
HTML/CSS/JavaScript: login, serwery, kanały, czat, wirtualny feed i moduły modalne.

---

## 🎨 Design System

Voxen wykorzystuje spójny system designu inspirowany Discordem:

### Paleta Kolorów:
- **Background**: `#1e1f22` (serwery) → `#2b2d31` (kanały) → `#313338` (czat) - gradient ciemności.
- **Primary Action**: `#ff4444` (czerwony Voxen) z hover `#ff6666`.
- **Secondary Action**: `#4752c4` (niebieski Discord) dla alternatywnych akcji.
- **Statusy**: `#3ba55d` (online), `#faa81a` (idle), `#ed4245` (dnd), `#80848e` (offline).

### Typografia:
1. **Segoe UI** - główna czcionka (native Windows look).
2. **Rozmiary** - Title (32px bold), Subtitle (14px), Label (13px bold), Input (14px).

---

## 🗺️ Roadmapa

Plany rozwoju projektu:

### Faza 1: Foundation (Ukończone ✅)
- [x] Migracja do Electron + Node.js
- [x] System logowania z walidacją
- [x] Discord-like UI (3 kolumny, scrollable listy)
- [x] Responsywny layout z grid system

### Faza 2: Backend & Real-Time (Ukończone ✅)
- [x] Wbudowany WebSocket server i klient
- [x] Przesyłanie wiadomości w czasie rzeczywistym
- [x] Kompatybilna baza SQLite WAL
- [x] Rejestracja użytkowników z hashem scrypt

### Faza 3: Advanced Features (Planowane 📅)
- [ ] Tworzenie i zarządzanie serwerami
- [ ] Kanały tekstowe i głosowe (integracja WebRTC)
- [ ] Upload plików i obrazków
- [ ] Emoji picker i reakcje
- [ ] Powiadomienia desktop (Windows Toast)

---

## 🐛 Znane Problemy i Rozwiązania

### ✅ Naprawione w v0.0.1:
- **Padding w przyciskach**: Zamieniono CTkFrame na CTkButton z `corner_radius=24` - okrągłe przyciski działają perfekcyjnie.
- **Skalowanie tła**: Użyto `ImageOps.fit()` z LANCZOS resampling dla płynnego skalowania (CSS background-size: cover).

### 🔧 Do poprawy:
- [ ] Brak persystencji sesji (logout po zamknięciu aplikacji)
- [ ] Hasła przechowywane plain-text (wymaga hash bcrypt przed produkcją)
- [ ] Brak animacji przejść między widokami

---

## 📝 Changelog

### v0.0.1 (Alpha Release)
**NEW FEATURES:**
- System logowania MVC z walidacją email/hasło
- Główny interfejs Discord-like z 3 kolumnami
- Okrągłe przyciski serwerów z hover effect
- Lista konwersacji z statusami (online/idle/dnd/offline)
- User panel z avatarem i statusem

**Zmiany techniczne:**
- Implementacja wzorca MVC (separacja Model-View-Controller)
- Dynamic image scaling z PIL (ImageOps.fit)
- Keyboard bindings (Enter navigation)
- Grid-based responsive layout

---

## 📜 Licencja

Ten projekt jest udostępniony na **Własnej Licencji Zastrzeżonej (Custom Proprietary License)**.

### Co MOŻESZ robić:
- ✅ Przeglądać i studiować kod źródłowy w celach edukacyjnych
- ✅ Pobrać i uruchomić aplikację do użytku osobistego, niekomercyjnego
- ✅ Umieścić ten projekt w swoim portfolio lub CV
- ✅ Rekruterzy mogą przeglądać i testować kod podczas procesów rekrutacyjnych

### Czego NIE MOŻESZ robić bez zgody:
- ❌ Używać tego kodu komercyjnie lub w płatnych projektach
- ❌ Publikować lub dystrybuować zmodyfikowane wersje
- ❌ Umieszczać ten kod w innych publicznych repozytoriach
- ❌ Używać fragmentów kodu w aplikacjach komercyjnych

### Użytek komercyjny
Jeśli chcesz użyć tego oprogramowania komercyjnie lub opublikować modyfikacje, skontaktuj się ze mną: **dominik.kielczewski@gmail.com**

Zobacz pełne warunki prawne w pliku [LICENSE](LICENSE).

---

<div align="center">

### ⭐ Jeśli podoba Ci się ten projekt, zostaw gwiazdkę na GitHubie! ⭐

☕ Stworzono używając Electron, Node.js i miłości do clean code.
<br>
<sub>Projekt edukacyjny demonstrujący wzorzec MVC w aplikacjach desktopowych.</sub>
<br>
<sub>**Licencja Zastrzeżona** - Kod jest widoczny tylko w celach edukacyjnych. Zobacz [LICENSE](LICENSE) po szczegóły.</sub>

<p>
  <a href="https://github.com/MaxPowerPL/Voxen/issues/new?labels=bug">🐛 Zgłoś Bug</a> •
  <a href="https://github.com/MaxPowerPL/Voxen/issues/new?labels=enhancement">💡 Zaproponuj Funkcję</a> •
  <a href="https://github.com/MaxPowerPL/Voxen/wiki">📖 Wiki</a>
</p>

![Status](https://img.shields.io/badge/Status-Alpha-brightgreen?style=for-the-badge&logo=statuspage&logoColor=white)

</div>
