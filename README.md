# CDR SMS Inspector & Studio (MSGW & SMSFW)
url: https://ddunaev247.github.io/CDR_IDE/

Специализированная среда (IDE) и текстовый блокнот-анализатор для просмотра, анализа, подсветки полей, разделения и сборки CDR логов SMS-шлюзов (**MSGW**) и сигнальных экранов (**SMSFW / SMS Firewall**).

---

## 🔒 Конфиденциальность и безопасность (RAM-Only / Zero Data Retention)

Приложение спроектировано для работы с чувствительными телеком-логами (как локально, так и на **GitHub Pages**):

- **100% обработка на стороне клиента (RAM-Only):** Все файлы (`FileReader`) и буфер обмена читаются и парсятся исключительно в оперативной памяти браузера. Ни один байт CDR не отправляется на GitHub Pages или сторонние серверы.
- **Строгая политика безопасности (CSP):** Включен `Content-Security-Policy` (`default-src 'none'; script-src 'self'; connect-src 'self'; form-action 'none'`), полностью блокирующий исходящие запросы на внешние домены, выполнение встроенных скриптов и отправку форм.
- **Нулевые внешние зависимости:** Отключены сторонние CDN и внешние шрифты (Google Fonts и др.) — приложение не делает ни одного запроса к сторонним сервисам.
- **Никакого постоянного хранения:** Не используются `localStorage`, `sessionStorage`, `IndexedDB`, `Cookies`, `Service Workers` и URL-параметры (`?query`/`#hash`).
- **Защита от кэша браузера и автозаполнения:** Для всех полей ввода отключены `autocomplete`, `spellcheck` и история форм, выставлены заголовки `Cache-Control: no-store` и `no-referrer`.
- **Мгновенная очистка:** При закрытии/обновлении вкладки (`beforeunload`, `pagehide`, `unload`), возврате из `bfcache` (`pageshow`) или нажатии кнопки **«Очистить память»** обнуляются все переменные в JS и очищается DOM-дерево.

---

## 🌐 Онлайн-версия (GitHub Pages) и локальный запуск

- **GitHub Pages:** `https://ddunaev247.github.io/CDR_IDE/` (статическая клиентская версия, работает полностью автономно в браузере).
- **Standalone EXE для Windows (`CDR_IDE.exe`, ~181 КБ):**
  1. Скачайте и запустите [**`CDR_IDE.exe`**](CDR_IDE.exe) — Python и внешние библиотеки не требуются, все ресурсы (`index.html`, `app.js`, `style.css`, `default_schema.json`) вшиты внутрь файла.
  2. Собран нативным системным компилятором Windows `.NET Framework 4.x` (`csc.exe`) из открытого исходника [`launcher/CdrIdeLauncher.cs`](launcher/CdrIdeLauncher.cs) — без PyInstaller, UPX и распаковки во временные каталоги `%TEMP%`, с привязкой строго к `127.0.0.1`.
  3. При желании `.exe` можно в один клик пересобрать локально на рабочем ПК скриптом [**`build_exe.bat`**](build_exe.bat).
- **Запуск из исходников на Python:**
  1. Дважды кликните по файлу [**`run.bat`**](run.bat) (или выполните в терминале `python server.py`).
  2. Приложение откроется в отдельном окне по адресу `http://127.0.0.1:8765`.

---

## 🌟 Возможности и поддерживаемые форматы

### 1. Поддержка логов MSGW и SMSFW с автоопределением
Приложение автоматически распознает формат вставляемых строк (даже если строки скопированы из вывода `grep` с префиксом `outbound_cdr-....log:`):

- **MSGW (Message Gateway):**
  * Формат: `SMSC_ID|Record_ID|Timestamp|Event_Type|Direction|Account|Status|Ext_ID|Source|Dest|...|Session_UID|...`
  * Подсветка `Submit_SM` (23) и `Deliver_SM / DLR` (1).
  * Группировка в одну SMS по ключу сессии (`Session UID / Correlator`).
- **SMSFW (SMS Firewall / Router):**
  * Формат: `Timestamp|Direction|Operation|Calling_GT|Called_GT|Source_MSISDN|IMSI|Step|Attrs|...|Dest_MSISDN|...|TP-MR|Total_Parts|Part_Num|...`
  * Подсветка операций `SRI` (Send Routing Info), `MT_FSM` (Mobile Terminated Forward SM) и `MO_FSM`.
  * Распознавание составных длинных SMS: объединение сегментов по `TP-MR`, отображение частей (`Часть 1 из 2`, `Часть 2 из 2`), привязка к запросу маршрутизации `SRI`.

### 2. Подсветка полей и улучшенная читаемость текста
- Увеличенный шрифт и межстрочный интервал (`JetBrains Mono`, `line-height: 1.7`).
- Цветовое кодирование по семантике:
  * 🕒 **Время**: читаемый формат даты/времени с миллисекундами.
  * 🏷️ **Тип события / MAP операция**: цветовые бейджи `SUBMIT`, `DELIVER`, `SRI`, `MT_FSM`.
  * 🚦 **Код статуса**: зеленая подсветка для успеха (`0`, `8`, `25: Pass`, `ffffffff`) и красная для ошибок.
  * 📱 **MSISDN и IMSI**: определение страны и оператора (life:), A1, МТС Беларусь, РФ и т.д.).
  * 🏢 **Отправитель**: буквенные альфа-номера и Calling GT.
  * 🔗 **Session UID / Dialog TID**: акцентная подсветка ключей связки.

### 3. Интерактивные подсказки (Tooltips) и Справочник ошибок
- **Всплывающие подсказки:** при наведении курсора на любое поле всплывает карточка с номером поля, названием, описанием и декодированным значением.
- **Полная база кодов ошибок:**
  * **SMPP v3.4 Error Codes** (все коды спецификации и gist jestan): `ESME_ROK`, `ESME_RTHROTTLED`, `ESME_RMSGQFUL`, `ESME_RINVDSTADR` и др.
  * **GSM MAP / SMS Delivery Codes** (из стандартов): `1: Unknown subscriber`, `5: Unidentified subscriber`, `9: Illegal subscriber`, `13: Call barred`, `27/36: Absent subscriber`, `31: Subscriber busy`, `32: Delivery failure`, `34: System failure`, `4109: SFE MSISDN queue full`, `8217: SMS expired`, `4367: SS7 link failure` и др.
- Модальное окно справочника с быстрым поиском по кодам ошибок.

### 4. Режимы работы
1. **Подсветка CDR:** визуальные блоки для каждой SMS с разделителями сессий.
2. **Сборка в SMS:** сквозной таймлайн прохождения сообщения (SRI -> MT_FSM части 1 и 2 или Submit -> Deliver DLR).
3. **Таблица:** сетка данных с сортировкой и фильтрацией по колонкам.
4. **Сырой текст:** классический блокнот для быстрой вставки (Ctrl+V) или редактирования.
