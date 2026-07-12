/* ============================================================
   ДВИЖОК КАРТ УЗЛОВ (VTR) — общий файл. НЕ РЕДАКТИРОВАТЬ.
   Читает глобальные CONFIG / LAYOUT / NODES / GROUPS / COLUMNS / EDGES
   (их задаёт карта), сам строит шапку, легенду, панель и рисует схему:
   раскладку, порты и маршруты линий считает код.
   Обновляя этот файл, обновляешь ВСЕ карты сразу.
   ============================================================ */
(function () {
  'use strict';
  // Фоновый кадр авто-обновления (#bg в хэше): карта грузится только чтобы отдать свежие
  // данные (window.NODES/GROUPS/EDGES/… из inline-скрипта карты). Сам движок молчит — ни
  // шапки, ни таймеров, ни записи в localStorage. Свежие данные забирает bgReload() страницы.
  // Флаг в хэше (не в query): под file:// query может сломать путь к файлу, хэш — нет.
  if (/^#bg\b/.test(location.hash)) return;
  var CFG = window.CONFIG || {};
  var LAYOUT = window.LAYOUT, NODES = window.NODES, GROUPS = window.GROUPS,
      COLUMNS = window.COLUMNS, EDGES = window.EDGES;
  var SKEY = CFG.storageKey || (document.title || 'vtr-map');
  var KVB = 'vb-' + SKEY, KHOVER = 'hover-' + SKEY, KDRAWER = 'drawer-' + SKEY, KAUTO = 'auto-' + SKEY;
  // общий (не per-карта) ключ: список карт, загруженных студентом через кнопку «Загрузить»
  var IMPORT_KEY = 'vtr-imported-maps';

  // ---- полный исходник этого файла (для кнопки «Скачать карту») ----
  // Встраивается автоматически скриптом генерации при каждом изменении engine.js
  // (см. «Шаблон для студентов/встроить-engine.py»), чтобы скачанный файл открывался
  // без engine.js рядом. Ничего руками сюда не писать.
  var ENGINE_SOURCE = "/* ============================================================\n   \u0414\u0412\u0418\u0416\u041e\u041a \u041a\u0410\u0420\u0422 \u0423\u0417\u041b\u041e\u0412 (VTR) \u2014 \u043e\u0431\u0449\u0438\u0439 \u0444\u0430\u0439\u043b. \u041d\u0415 \u0420\u0415\u0414\u0410\u041a\u0422\u0418\u0420\u041e\u0412\u0410\u0422\u042c.\n   \u0427\u0438\u0442\u0430\u0435\u0442 \u0433\u043b\u043e\u0431\u0430\u043b\u044c\u043d\u044b\u0435 CONFIG / LAYOUT / NODES / GROUPS / COLUMNS / EDGES\n   (\u0438\u0445 \u0437\u0430\u0434\u0430\u0451\u0442 \u043a\u0430\u0440\u0442\u0430), \u0441\u0430\u043c \u0441\u0442\u0440\u043e\u0438\u0442 \u0448\u0430\u043f\u043a\u0443, \u043b\u0435\u0433\u0435\u043d\u0434\u0443, \u043f\u0430\u043d\u0435\u043b\u044c \u0438 \u0440\u0438\u0441\u0443\u0435\u0442 \u0441\u0445\u0435\u043c\u0443:\n   \u0440\u0430\u0441\u043a\u043b\u0430\u0434\u043a\u0443, \u043f\u043e\u0440\u0442\u044b \u0438 \u043c\u0430\u0440\u0448\u0440\u0443\u0442\u044b \u043b\u0438\u043d\u0438\u0439 \u0441\u0447\u0438\u0442\u0430\u0435\u0442 \u043a\u043e\u0434.\n   \u041e\u0431\u043d\u043e\u0432\u043b\u044f\u044f \u044d\u0442\u043e\u0442 \u0444\u0430\u0439\u043b, \u043e\u0431\u043d\u043e\u0432\u043b\u044f\u0435\u0448\u044c \u0412\u0421\u0415 \u043a\u0430\u0440\u0442\u044b \u0441\u0440\u0430\u0437\u0443.\n   ============================================================ */\n(function () {\n  'use strict';\n  // \u0424\u043e\u043d\u043e\u0432\u044b\u0439 \u043a\u0430\u0434\u0440 \u0430\u0432\u0442\u043e-\u043e\u0431\u043d\u043e\u0432\u043b\u0435\u043d\u0438\u044f (#bg \u0432 \u0445\u044d\u0448\u0435): \u043a\u0430\u0440\u0442\u0430 \u0433\u0440\u0443\u0437\u0438\u0442\u0441\u044f \u0442\u043e\u043b\u044c\u043a\u043e \u0447\u0442\u043e\u0431\u044b \u043e\u0442\u0434\u0430\u0442\u044c \u0441\u0432\u0435\u0436\u0438\u0435\n  // \u0434\u0430\u043d\u043d\u044b\u0435 (window.NODES/GROUPS/EDGES/\u2026 \u0438\u0437 inline-\u0441\u043a\u0440\u0438\u043f\u0442\u0430 \u043a\u0430\u0440\u0442\u044b). \u0421\u0430\u043c \u0434\u0432\u0438\u0436\u043e\u043a \u043c\u043e\u043b\u0447\u0438\u0442 \u2014 \u043d\u0438\n  // \u0448\u0430\u043f\u043a\u0438, \u043d\u0438 \u0442\u0430\u0439\u043c\u0435\u0440\u043e\u0432, \u043d\u0438 \u0437\u0430\u043f\u0438\u0441\u0438 \u0432 localStorage. \u0421\u0432\u0435\u0436\u0438\u0435 \u0434\u0430\u043d\u043d\u044b\u0435 \u0437\u0430\u0431\u0438\u0440\u0430\u0435\u0442 bgReload() \u0441\u0442\u0440\u0430\u043d\u0438\u0446\u044b.\n  // \u0424\u043b\u0430\u0433 \u0432 \u0445\u044d\u0448\u0435 (\u043d\u0435 \u0432 query): \u043f\u043e\u0434 file:// query \u043c\u043e\u0436\u0435\u0442 \u0441\u043b\u043e\u043c\u0430\u0442\u044c \u043f\u0443\u0442\u044c \u043a \u0444\u0430\u0439\u043b\u0443, \u0445\u044d\u0448 \u2014 \u043d\u0435\u0442.\n  if (/^#bg\\b/.test(location.hash)) return;\n  var CFG = window.CONFIG || {};\n  var LAYOUT = window.LAYOUT, NODES = window.NODES, GROUPS = window.GROUPS,\n      COLUMNS = window.COLUMNS, EDGES = window.EDGES;\n  var SKEY = CFG.storageKey || (document.title || 'vtr-map');\n  var KVB = 'vb-' + SKEY, KHOVER = 'hover-' + SKEY, KDRAWER = 'drawer-' + SKEY, KAUTO = 'auto-' + SKEY;\n  // \u043e\u0431\u0449\u0438\u0439 (\u043d\u0435 per-\u043a\u0430\u0440\u0442\u0430) \u043a\u043b\u044e\u0447: \u0441\u043f\u0438\u0441\u043e\u043a \u043a\u0430\u0440\u0442, \u0437\u0430\u0433\u0440\u0443\u0436\u0435\u043d\u043d\u044b\u0445 \u0441\u0442\u0443\u0434\u0435\u043d\u0442\u043e\u043c \u0447\u0435\u0440\u0435\u0437 \u043a\u043d\u043e\u043f\u043a\u0443 \u00ab\u0417\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044c\u00bb\n  var IMPORT_KEY = 'vtr-imported-maps';\n\n  // ---- \u043f\u043e\u043b\u043d\u044b\u0439 \u0438\u0441\u0445\u043e\u0434\u043d\u0438\u043a \u044d\u0442\u043e\u0433\u043e \u0444\u0430\u0439\u043b\u0430 (\u0434\u043b\u044f \u043a\u043d\u043e\u043f\u043a\u0438 \u00ab\u0421\u043a\u0430\u0447\u0430\u0442\u044c \u043a\u0430\u0440\u0442\u0443\u00bb) ----\n  // \u0412\u0441\u0442\u0440\u0430\u0438\u0432\u0430\u0435\u0442\u0441\u044f \u0430\u0432\u0442\u043e\u043c\u0430\u0442\u0438\u0447\u0435\u0441\u043a\u0438 \u0441\u043a\u0440\u0438\u043f\u0442\u043e\u043c \u0433\u0435\u043d\u0435\u0440\u0430\u0446\u0438\u0438 \u043f\u0440\u0438 \u043a\u0430\u0436\u0434\u043e\u043c \u0438\u0437\u043c\u0435\u043d\u0435\u043d\u0438\u0438 engine.js\n  // (\u0441\u043c. \u00ab\u0428\u0430\u0431\u043b\u043e\u043d \u0434\u043b\u044f \u0441\u0442\u0443\u0434\u0435\u043d\u0442\u043e\u0432/\u0432\u0441\u0442\u0440\u043e\u0438\u0442\u044c-engine.py\u00bb), \u0447\u0442\u043e\u0431\u044b \u0441\u043a\u0430\u0447\u0430\u043d\u043d\u044b\u0439 \u0444\u0430\u0439\u043b \u043e\u0442\u043a\u0440\u044b\u0432\u0430\u043b\u0441\u044f\n  // \u0431\u0435\u0437 engine.js \u0440\u044f\u0434\u043e\u043c. \u041d\u0438\u0447\u0435\u0433\u043e \u0440\u0443\u043a\u0430\u043c\u0438 \u0441\u044e\u0434\u0430 \u043d\u0435 \u043f\u0438\u0441\u0430\u0442\u044c.\n  var ENGINE_SOURCE = \"\";\n\n  // ---- 1. \u0441\u0442\u0438\u043b\u0438 ----\n  var CSS = [\n'* { margin: 0; padding: 0; box-sizing: border-box; }',\n'html { background: #020617; }',\n'html, body { height: 100%; overflow: hidden; }',\n\"body { font-family: 'JetBrains Mono', ui-monospace, 'SF Mono', Menlo, monospace; background: #020617; color: white; }\",\n'#canvas { position: fixed; inset: 0; }',\n'#canvas svg { width: 100%; height: 100%; display: block; cursor: grab; }',\n'#canvas svg.panning { cursor: grabbing; }',\n'g.node, g.edge { cursor: pointer; transition: opacity .15s ease; }',\n'g.node:hover > rect:first-of-type { filter: brightness(1.35); }',\n'g.edge:hover path, g.edge:hover line, g.edge:hover text { filter: brightness(1.6); }',\n'.dimmed { opacity: .06; }',\n'.header { position: fixed; top: 16px; left: 20px; z-index: 10; pointer-events: none; max-width: 33vw; }',\n'.header-row { display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.25rem; }',\n'.pulse-dot { width: 10px; height: 10px; background: #f59e0b; border-radius: 50%; animation: pulse 2s infinite; }',\n'@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }',\n'h1 { font-size: 1.1rem; font-weight: 700; letter-spacing: -0.025em; }',\n'.subtitle { color: #94a3b8; font-size: 0.7rem; margin-left: 1.4rem; line-height: 1.4; }',\n'#legend { position: fixed; top: 84px; left: 20px; z-index: 10; pointer-events: none; background: rgba(2,6,23,.75); border: 1px solid #1e293b; border-radius: 8px; padding: 8px 12px; font-size: 10px; color: #94a3b8; line-height: 1.7; }',\n'#legend b { color: white; font-size: 11px; }',\n'#legend .dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 6px; vertical-align: middle; }',\n'#legend .sw { display: inline-block; width: 13px; height: 9px; border: 1px solid; border-radius: 2px; margin-right: 6px; vertical-align: middle; }',\n'#legend .ln { display: inline-block; width: 14px; height: 0; border-top: 2px dashed; margin-right: 6px; vertical-align: middle; }',\n'#legend .mk { display: inline-block; width: 13px; margin-right: 6px; font-weight: 700; text-align: center; }',\n'#legend .mute { color: #64748b; }',\n'#legend .lg-toggle { pointer-events: auto; cursor: pointer; display: flex; justify-content: space-between; align-items: center; gap: 10px; }',\n'#legend .lg-chev { transition: transform .15s ease; font-size: 9px; opacity: .7; }',\n'#legend.collapsed .lg-chev { transform: rotate(-90deg); }',\n'#legend.collapsed .lg-body { display: none; }',\n'#bar { position: fixed; top: 14px; right: 14px; z-index: 10; display: flex; gap: 8px; align-items: center; background: rgba(15,23,42,.9); border: 1px solid #1e293b; border-radius: 8px; padding: 6px 10px; font-size: 12px; }',\n'#bar button { border: none; background: #1e293b; color: #94a3b8; border-radius: 6px; padding: 6px; cursor: pointer; font-family: inherit; font-size: 12px; display: inline-flex; align-items: center; justify-content: center; gap: 5px; }',\n'#bar button:hover { color: #e2e8f0; }',\n'html[data-theme=\"light\"] #bar button:hover { color: #0f172a; }',\n'.ico { display: inline-block; vertical-align: middle; flex: none; }',\n'#legend .lg-chev { display: inline-flex; align-items: center; }',\n'#bar button.on { background: #164e63; color: #22d3ee; }',\n'#stamp { color: #475569; }',\n'#drawer { position: fixed; top: 0; right: 0; height: 100%; width: 480px; max-width: 92vw; z-index: 30; background: rgba(2,6,23,.97); border-left: 1px solid #1e293b; color: #cbd5e1; transform: translateX(100%); transition: transform .2s ease; display: flex; flex-direction: column; }',\n'#drawer.open { transform: translateX(0); }',\n'#drawer .dh { display: flex; align-items: flex-start; gap: 8px; padding: 14px 16px 10px; border-bottom: 1px solid #1e293b; }',\n'#drawer .dh h2 { font-size: 0.95rem; font-weight: 700; flex: 1; line-height: 1.3; color: #fff; }',\n'#drawer .dbtn { cursor: pointer; border: none; background: #1e293b; color: #94a3b8; border-radius: 6px; width: 26px; height: 26px; font-size: 13px; flex: none; display: inline-flex; align-items: center; justify-content: center; }',\n'#drawer .dmeta { font-size: 10px; color: #64748b; padding: 10px 16px 0; }',\n'#drawer .dbody { padding: 6px 16px 28px; font-size: 12.5px; line-height: 1.6; overflow-y: auto; flex: 1; }',\n'#drawer .dedit-area { width: 100%; min-height: 320px; background: rgba(15,23,42,.6); color: #e2e8f0; border: 1px solid #334155; border-radius: 6px; padding: 8px 10px; font-family: inherit; font-size: 12px; line-height: 1.5; resize: vertical; }',\n'#drawer .derow { display: flex; gap: 8px; margin-top: 8px; }',\n'#drawer .dbtn2 { cursor: pointer; border: none; background: #164e63; color: #22d3ee; border-radius: 6px; padding: 6px 14px; font-family: inherit; font-size: 11px; }',\n'#drawer .dbtn2.sec { background: #1e293b; color: #94a3b8; }',\n'#drawer .dhint { color: #64748b; font-size: 10px; margin-top: 8px; }',\n'#drawer .dbody.editing { display: flex; flex-direction: column; overflow: hidden; padding-bottom: 12px; }',\n'#drawer .dbody.editing .dedit-area { flex: 1 1 auto; min-height: 0; resize: none; margin-bottom: 0; }',\n'#drawer .dfoot { flex: none; border-top: 1px solid #1e293b; margin-top: 10px; padding-top: 10px; }',\n'#drawer .dfoot .dhint { margin: 0 0 8px; }',\n'html[data-theme=\"light\"] #drawer .dfoot { border-color: #e2e8f0; }',\n'html[data-theme=\"light\"] #drawer .dedit-area { background: #fff; color: #0f172a; border-color: #cbd5e1; }',\n'html[data-theme=\"light\"] #drawer .dbtn2 { background: #cffafe; color: #0e7490; }',\n'html[data-theme=\"light\"] #drawer .dbtn2.sec { background: #e2e8f0; color: #475569; }',\n'#drawer .dbody h1 { font-size: 19px; font-weight: 800; color: #fff; margin: 18px 0 7px; line-height: 1.2; letter-spacing: -.01em; }',\n'#drawer .dbody h2 { font-size: 15.5px; font-weight: 700; color: #fff; margin: 15px 0 5px; line-height: 1.25; }',\n'#drawer .dbody h3 { font-size: 13px; font-weight: 600; color: #cbd5e1; margin: 12px 0 4px; }',\n'#drawer .dbody h4 { font-size: 11px; font-weight: 600; color: #8b97a8; margin: 11px 0 3px; text-transform: uppercase; letter-spacing: .05em; }',\n'#drawer .dbody ul, #drawer .dbody ol { margin: 4px 0 8px 18px; }',\n'#drawer .dbody li { margin: 2px 0; }',\n'#drawer .dbody p { margin: 6px 0; }',\n'#drawer .dbody code { background: rgba(148,163,184,.15); padding: 1px 4px; border-radius: 3px; }',\n'#drawer .dbody strong { color: #fff; }',\n'#drawer .dbody a { color: #22d3ee; }',\n'#drawer .dempty { color: #64748b; font-style: italic; }',\n'html[data-theme=\"light\"] #drawer { background: rgba(255,255,255,.98); border-color: #e2e8f0; color: #334155; }',\n'html[data-theme=\"light\"] #drawer .dh { border-color: #e2e8f0; }',\n'html[data-theme=\"light\"] #drawer .dh h2, html[data-theme=\"light\"] #drawer .dbody h1, html[data-theme=\"light\"] #drawer .dbody h2, html[data-theme=\"light\"] #drawer .dbody h3, html[data-theme=\"light\"] #drawer .dbody strong { color: #0f172a; }',\n'html[data-theme=\"light\"] #drawer .dbody h4 { color: #64748b; }',\n'html[data-theme=\"light\"] #drawer .dbtn { background: #e2e8f0; color: #475569; }',\n'html[data-theme=\"light\"] #drawer .dbody code { background: rgba(15,23,42,.08); }',\n'g .copyi { opacity: 0; transition: opacity .12s ease; cursor: pointer; }',\n'g.node:hover .copyi, g.edge:hover .copyi { opacity: 1; }',\n'html[data-theme=\"light\"], html[data-theme=\"light\"] body { background: #f8fafc; color: #0f172a; }',\n'html[data-theme=\"light\"] .subtitle { color: #64748b; }',\n'html[data-theme=\"light\"] #stamp { color: #94a3b8; }',\n'html[data-theme=\"light\"] #bar { background: rgba(255,255,255,.92); border-color: #e2e8f0; }',\n'html[data-theme=\"light\"] #bar button { background: #e2e8f0; color: #475569; }',\n'html[data-theme=\"light\"] #bar button.on { background: #cffafe; color: #0e7490; }',\n'html[data-theme=\"light\"] #legend { background: rgba(255,255,255,.88); border-color: #e2e8f0; color: #475569; }',\n'html[data-theme=\"light\"] #legend b { color: #0f172a; }',\n'html[data-theme=\"light\"] #legend .mute { color: #94a3b8; }',\n'html[data-theme=\"light\"] #toast { background: rgba(255,255,255,.95); border-color: #a5f3fc; color: #0e7490; }',\n'#toast { position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%) translateY(80px); z-index: 20; background: rgba(15,23,42,.95); border: 1px solid #164e63; color: #22d3ee; border-radius: 8px; padding: 8px 16px; font-size: 12px; transition: transform .2s ease; pointer-events: none; }',\n'#toast.show { transform: translateX(-50%) translateY(0); }'\n  ].join('\\n');\n  CSS += '\\n#bar select { border: none; background: #1e293b; color: #94a3b8; border-radius: 6px; padding: 4px 8px; cursor: pointer; font-family: inherit; font-size: 12px; }';\n  CSS += '\\nhtml[data-theme=\"light\"] #bar select { background: #e2e8f0; color: #475569; }';\n  var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);\n\n  // \u043e\u043f\u0446\u0438\u043e\u043d\u0430\u043b\u044c\u043d\u0430\u044f \u043d\u0430\u0432\u0438\u0433\u0430\u0446\u0438\u044f \u043c\u0435\u0436\u0434\u0443 \u043a\u0430\u0440\u0442\u0430\u043c\u0438 (CONFIG.nav = [{label, url}])\n  // + \u043a\u0430\u0440\u0442\u044b, \u0437\u0430\u0433\u0440\u0443\u0436\u0435\u043d\u043d\u044b\u0435 \u0441\u0442\u0443\u0434\u0435\u043d\u0442\u043e\u043c \u043a\u043d\u043e\u043f\u043a\u043e\u0439 \u00ab\u0417\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044c\u00bb (\u0445\u0440\u0430\u043d\u044f\u0442\u0441\u044f \u0432 localStorage[IMPORT_KEY]),\n  // \u043f\u043e\u043c\u0435\u0447\u0430\u044e\u0442\u0441\u044f \u043f\u0440\u0435\u0444\u0438\u043a\u0441\u043e\u043c \u21ea \u0438 \u043b\u0435\u0436\u0430\u0442 \u043e\u0442\u0434\u0435\u043b\u044c\u043d\u044b\u043c optgroup. onchange \u043d\u0430\u0432\u0435\u0448\u0438\u0432\u0430\u0435\u0442\u0441\u044f \u043f\u043e\u0437\u0436\u0435 \u0447\u0435\u0440\u0435\u0437 JS\n  // (\u0441\u043c. bindNavSelect), \u0442.\u043a. \u0437\u0430\u0433\u0440\u0443\u0436\u0435\u043d\u043d\u044b\u043c \u043f\u0443\u043d\u043a\u0442\u0430\u043c \u043d\u0443\u0436\u043d\u0430 \u043e\u0441\u043e\u0431\u0430\u044f \u043b\u043e\u0433\u0438\u043a\u0430 \u043e\u0442\u043a\u0440\u044b\u0442\u0438\u044f (Blob).\n  function readImportedMaps() {\n    try { return JSON.parse(localStorage.getItem(IMPORT_KEY) || '[]'); } catch (e) { return []; }\n  }\n  function navHTML() {\n    var opts = (CFG.nav || []).map(function (o) { return '<option value=\"' + o.url + '\"' + (o.current ? ' selected' : '') + '>' + o.label + '</option>'; }).join('');\n    var imp = readImportedMaps();\n    var importedOpts = imp.length ? ('<optgroup label=\"\u0417\u0430\u0433\u0440\u0443\u0436\u0435\u043d\u043d\u044b\u0435\" data-imported=\"1\">' + imp.map(function (m) {\n      return '<option value=\"import:' + m.id + '\">\u21ea ' + esc(m.label) + '</option>';\n    }).join('') + '</optgroup>') : '';\n    if (!opts && !importedOpts) return '';\n    return '<select id=\"nav\">' + opts + importedOpts + '</select>';\n  }\n\n  // ---- 2. \u043a\u0430\u0440\u043a\u0430\u0441 \u0441\u0442\u0440\u0430\u043d\u0438\u0446\u044b (\u043a\u0430\u043d\u043e\u043d \u043e\u0434\u0438\u043d\u0430\u043a\u043e\u0432 \u0434\u043b\u044f \u0432\u0441\u0435\u0445 \u043a\u0430\u0440\u0442) ----\n  var BOT = '<path d=\"M12 8V4H8\"/><rect width=\"16\" height=\"12\" x=\"4\" y=\"8\" rx=\"2\"/><path d=\"M2 14h2\"/><path d=\"M20 14h2\"/><path d=\"M15 13v2\"/><path d=\"M9 13v2\"/>';\n  var USER = '<path d=\"M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2\"/><circle cx=\"12\" cy=\"7\" r=\"4\"/>';\n  // ---- \u0438\u043a\u043e\u043d\u043a\u0438 \u0438\u043d\u0442\u0435\u0440\u0444\u0435\u0439\u0441\u0430 (Lucide, \u0432\u0441\u0442\u0440\u043e\u0435\u043d\u043d\u044b\u0435 SVG-\u043f\u0443\u0442\u0438 \u2014 \u0431\u0435\u0437 \u0432\u043d\u0435\u0448\u043d\u0438\u0445 \u0437\u0430\u0433\u0440\u0443\u0437\u043e\u043a) ----\n  var IC_SUN = '<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2\"/><path d=\"M12 20v2\"/><path d=\"m4.93 4.93 1.41 1.41\"/><path d=\"m17.66 17.66 1.41 1.41\"/><path d=\"M2 12h2\"/><path d=\"M20 12h2\"/><path d=\"m6.34 17.66-1.41 1.41\"/><path d=\"m19.07 4.93-1.41 1.41\"/>';\n  var IC_MOON = '<path d=\"M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z\"/>';\n  var IC_FIT = '<path d=\"M8 3H5a2 2 0 0 0-2 2v3\"/><path d=\"M21 8V5a2 2 0 0 0-2-2h-3\"/><path d=\"M3 16v3a2 2 0 0 0 2 2h3\"/><path d=\"M16 21h3a2 2 0 0 0 2-2v-3\"/>';\n  var IC_REFRESH = '<path d=\"M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8\"/><path d=\"M21 3v5h-5\"/><path d=\"M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16\"/><path d=\"M8 16H3v5\"/>';\n  var IC_DOWNLOAD = '<path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/><path d=\"M7 10l5 5 5-5\"/><path d=\"M12 15V3\"/>';\n  var IC_UPLOAD = '<path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/><path d=\"m17 8-5-5-5 5\"/><path d=\"M12 3v12\"/>';\n  var IC_PENCIL = '<path d=\"M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z\"/><path d=\"m15 5 4 4\"/>';\n  var IC_COPY = '<rect width=\"14\" height=\"14\" x=\"8\" y=\"8\" rx=\"2\" ry=\"2\"/><path d=\"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2\"/>';\n  var IC_X = '<path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/>';\n  var IC_CHEVRON = '<path d=\"m6 9 6 6 6-6\"/>';\n  var IC_CHECK = '<path d=\"M20 6 9 17l-5-5\"/>';\n  var IC_PARTIAL = '<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 3a9 9 0 0 0 0 18z\" fill=\"currentColor\" stroke=\"none\"/>';\n  function svgIco(path, size) { size = size || 14; return '<svg class=\"ico\" width=\"' + size + '\" height=\"' + size + '\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\">' + path + '</svg>'; }\n  var legendHTML =\n    '<b class=\"lg-toggle\">\u041b\u0435\u0433\u0435\u043d\u0434\u0430<span class=\"lg-chev\">' + svgIco(IC_CHEVRON, 12) + '</span></b><div class=\"lg-body\">' +\n    '<div><span class=\"sw\" style=\"background:rgba(6,78,59,.4);border-color:#34d399\"></span>\u043f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0438\u0442 \u0430\u0440\u0442\u0435\u0444\u0430\u043a\u0442</div>' +\n    '<div><span class=\"sw\" style=\"background:rgba(120,53,15,.4);border-color:#f59e0b\"></span>\u0420\u0435\u0432\u044c\u044e / \u0433\u0435\u0439\u0442</div>' +\n    '<div><span class=\"sw\" style=\"background:rgba(76,29,149,.35);border-color:#a78bfa\"></span>\u043b\u0438\u0434 / \u043e\u0440\u043a\u0435\u0441\u0442\u0440\u0430\u0442\u043e\u0440 \u043e\u0442\u0434\u0435\u043b\u0430</div>' +\n    '<div><span class=\"sw\" style=\"background:rgba(8,51,68,.4);border-color:#22d3ee\"></span>\u0421\u0438\u043d\u0442\u0435\u0437</div>' +\n    '<div><span class=\"mk\"><svg width=\"12\" height=\"12\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\">' + BOT + '</svg></span>\u0430\u0433\u0435\u043d\u0442</div>' +\n    '<div><span class=\"mk\"><svg width=\"12\" height=\"12\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#fb7185\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\">' + USER + '</svg></span>\u0447\u0435\u043b\u043e\u0432\u0435\u043a</div>' +\n    '<div><span class=\"ln\" style=\"border-color:#f59e0b\"></span>\u043f\u0435\u0442\u043b\u044f</div>' +\n    '<div><span class=\"mk\">' + svgIco(IC_CHECK, 13) + '</span>\u043f\u043e\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043d\u043e \u043f\u0440\u0430\u043a\u0442\u0438\u043a\u043e\u0439</div>' +\n    '<div><span class=\"mk\">' + svgIco(IC_PARTIAL, 13) + '</span>\u0447\u0430\u0441\u0442\u0438\u0447\u043d\u043e / \u0433\u0438\u043f\u043e\u0442\u0435\u0437\u0430</div>' +\n    '<div class=\"mute\">\u0431\u0435\u0437 \u043c\u0435\u0442\u043a\u0438 \u2014 \u043d\u0435 \u043f\u043e\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043d\u043e</div></div>';\n  document.body.insertAdjacentHTML('afterbegin',\n    '<div class=\"header\"><div class=\"header-row\"><div class=\"pulse-dot\"></div><h1></h1></div><p class=\"subtitle\"></p></div>' +\n    '<div id=\"legend\">' + legendHTML + '</div>' +\n    '<div id=\"bar\">' + navHTML() + '<button id=\"theme\" title=\"\u0441\u0432\u0435\u0442\u043b\u0430\u044f / \u0442\u0451\u043c\u043d\u0430\u044f \u0442\u0435\u043c\u0430\">' + svgIco(IC_SUN, 13) + '</button><button id=\"reset\" title=\"\u0441\u0431\u0440\u043e\u0441 \u0437\u0443\u043c\u0430\">' + svgIco(IC_FIT, 13) + '</button><button id=\"auto\" class=\"on\" title=\"\u0430\u0432\u0442\u043e-\u043e\u0431\u043d\u043e\u0432\u043b\u0435\u043d\u0438\u0435 \u0432\u043a\u043b/\u0432\u044b\u043a\u043b\">' + svgIco(IC_REFRESH, 13) + '</button><button id=\"download\" title=\"\u0441\u043a\u0430\u0447\u0430\u0442\u044c \u043a\u0430\u0440\u0442\u0443 \u2014 \u0441\u043e\u0445\u0440\u0430\u043d\u0438\u0442\u044c \u043a\u0430\u043a \u043e\u0442\u0434\u0435\u043b\u044c\u043d\u044b\u0439 HTML-\u0444\u0430\u0439\u043b\">' + svgIco(IC_DOWNLOAD, 13) + '</button><button id=\"upload\" title=\"\u0437\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044c \u043a\u0430\u0440\u0442\u0443 \u0438\u0437 HTML-\u0444\u0430\u0439\u043b\u0430 (\u0441\u043e\u0445\u0440\u0430\u043d\u0438\u0442\u0441\u044f \u0432 \u044d\u0442\u043e\u043c \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0435)\">' + svgIco(IC_UPLOAD, 13) + '</button><button id=\"clearImported\" title=\"\u043e\u0447\u0438\u0441\u0442\u0438\u0442\u044c \u0441\u043f\u0438\u0441\u043e\u043a \u0437\u0430\u0433\u0440\u0443\u0436\u0435\u043d\u043d\u044b\u0445 \u043a\u0430\u0440\u0442\">' + svgIco(IC_X, 12) + '</button><input type=\"file\" id=\"uploadInput\" accept=\".html,text/html\" style=\"display:none\"><span id=\"stamp\"></span></div>' +\n    '<div id=\"toast\"></div>' +\n    '<div id=\"drawer\"><div class=\"dh\"><h2 id=\"dtitle\"></h2><button class=\"dbtn\" id=\"dedit\" title=\"\u0440\u0435\u0434\u0430\u043a\u0442\u0438\u0440\u043e\u0432\u0430\u0442\u044c\">' + svgIco(IC_PENCIL, 15) + '</button><button class=\"dbtn\" id=\"dcopy\" title=\"\u0441\u043a\u043e\u043f\u0438\u0440\u043e\u0432\u0430\u0442\u044c \u0438\u043c\u044f\">' + svgIco(IC_COPY, 15) + '</button><button class=\"dbtn\" id=\"dclose\" title=\"\u0437\u0430\u043a\u0440\u044b\u0442\u044c\">' + svgIco(IC_X, 15) + '</button></div><div class=\"dmeta\" id=\"dmeta\"></div><div class=\"dbody\" id=\"dbody\"></div></div>' +\n    '<div id=\"canvas\"><svg></svg></div>');\n  document.querySelector('.header h1').textContent = CFG.title || '\u041a\u0430\u0440\u0442\u0430 \u0443\u0437\u043b\u043e\u0432';\n  document.querySelector('.subtitle').textContent = CFG.subtitle || '';\n\n  // ============================================================\n  // \u041f\u0410\u041b\u0418\u0422\u0420\u0410\n  // ============================================================\n  var PAL = {\n    dark: {\n      gridline:'#1e293b', text:'white', sub:'#94a3b8', sub2:'#64748b', edge:'#64748b',\n      loop:'#f59e0b', adv:'#a78bfa', ok:'#34d399', part:'#f59e0b',\n      types: { stake:['rgba(120,53,15,.35)','#f59e0b'], make:['rgba(6,78,59,.4)','#34d399'],\n               synth:['rgba(8,51,68,.4)','#22d3ee'], lead:['rgba(76,29,149,.35)','#a78bfa'],\n               gate:['rgba(120,53,15,.4)','#f59e0b'], out:['rgba(30,41,59,.6)','#e2e8f0'],\n               human:['rgba(159,18,57,.35)','#fb7185'] },\n      groups: { design:['#a78bfa','#a78bfa'], prod:['#f778ba','#f778ba'], gate:['#f59e0b','#f59e0b'], analytics:['#38bdf8','#38bdf8'], neutral:['#64748b','#94a3b8'] }\n    },\n    light: {\n      gridline:'#e2e8f0', text:'#0f172a', sub:'#475569', sub2:'#64748b', edge:'#64748b',\n      loop:'#d97706', adv:'#7c3aed', ok:'#059669', part:'#d97706',\n      types: { stake:['rgba(217,119,6,.14)','#d97706'], make:['rgba(5,150,105,.12)','#059669'],\n               synth:['rgba(8,145,178,.12)','#0891b2'], lead:['rgba(124,58,237,.12)','#7c3aed'],\n               gate:['rgba(217,119,6,.14)','#d97706'], out:['rgba(226,232,240,.7)','#475569'],\n               human:['rgba(190,18,60,.14)','#e11d48'] },\n      groups: { design:['#7c3aed','#7c3aed'], prod:['#db2777','#db2777'], gate:['#d97706','#d97706'], analytics:['#0284c7','#0284c7'], neutral:['#64748b','#475569'] }\n    }\n  };\n  var ICON_BOT = BOT, ICON_USER = USER;\n\n  var R = {}, CANVAS = { w: 0, h: 0 };\n\n  function measureGroup(gid) {\n    var g = GROUPS[gid], L = LAYOUT, maxRow = 0;\n    g.rows.forEach(function (row) {\n      var w = row.reduce(function (a, id) { return a + NODES[id].w; }, 0) + L.gapNodeX * (row.length - 1);\n      if (w > maxRow) maxRow = w;\n    });\n    if (g.lead && NODES[g.lead].w > maxRow) maxRow = NODES[g.lead].w;\n    var h = L.padTop + L.padBottom;\n    if (g.lead) h += NODES[g.lead].h + L.gapNodeY;\n    g.rows.forEach(function (row, i) {\n      h += Math.max.apply(null, row.map(function (id) { return NODES[id].h; }));\n      if (i < g.rows.length - 1) h += L.gapNodeY;\n    });\n    return { w: maxRow + L.padX * 2, h: h };\n  }\n  function layout() {\n    var L = LAYOUT, sizes = {};\n    COLUMNS.forEach(function (col) { col.forEach(function (id) {\n      sizes[id] = GROUPS[id] ? measureGroup(id) : { w: NODES[id].w, h: NODES[id].h };\n    }); });\n    var colHeights = COLUMNS.map(function (col) {\n      return col.reduce(function (a, id) { return a + sizes[id].h; }, 0) + L.gapItem * (col.length - 1);\n    });\n    var H = Math.max.apply(null, colHeights) + L.margin * 2, x = L.margin;\n    COLUMNS.forEach(function (col) {\n      var colW = Math.max.apply(null, col.map(function (id) { return sizes[id].w; }));\n      var single = col.length === 1 && !GROUPS[col[0]];\n      // \u043e\u0434\u0438\u043d\u043e\u0447\u043d\u0430\u044f \u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430: \u043f\u043e \u0446\u0435\u043d\u0442\u0440\u0443, \u043b\u0438\u0431\u043e (top:true) \u043d\u0430 \u043b\u0438\u043d\u0438\u044e \u043b\u0438\u0434\u043e\u0432 \u043e\u0442\u0434\u0435\u043b\u043e\u0432\n      var y = single ? (NODES[col[0]].top ? L.margin + L.padTop : H / 2 - sizes[col[0]].h / 2) : L.margin;\n      col.forEach(function (id) {\n        R[id] = { x: x + (colW - sizes[id].w) / 2, y: y, w: sizes[id].w, h: sizes[id].h };\n        y += sizes[id].h + L.gapItem;\n      });\n      x += colW + L.gapCol;\n    });\n    CANVAS.w = x - L.gapCol + L.margin; CANVAS.h = H;\n    Object.keys(GROUPS).forEach(function (gid) {\n      var g = GROUPS[gid], gr = R[gid], y = gr.y + L.padTop;\n      if (g.lead) { var ld = NODES[g.lead]; R[g.lead] = { x: gr.x + (gr.w - ld.w) / 2, y: y, w: ld.w, h: ld.h }; y += ld.h + L.gapNodeY; }\n      g.rows.forEach(function (row) {\n        var rowW = row.reduce(function (a, id) { return a + NODES[id].w; }, 0) + L.gapNodeX * (row.length - 1);\n        var rx = gr.x + (gr.w - rowW) / 2, rh = 0;\n        row.forEach(function (id) {\n          R[id] = { x: rx, y: y, w: NODES[id].w, h: NODES[id].h };\n          rx += NODES[id].w + L.gapNodeX; if (NODES[id].h > rh) rh = NODES[id].h;\n        });\n        y += rh + L.gapNodeY;\n      });\n    });\n  }\n  function pickSide(e, which) {\n    var hint = which === 'f' ? e.fs : e.ts; if (hint) return hint;\n    var a = R[which === 'f' ? e.f : e.t], b = R[which === 'f' ? e.t : e.f];\n    var dx = (b.x + b.w / 2) - (a.x + a.w / 2), dy = (b.y + b.h / 2) - (a.y + a.h / 2);\n    if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'right' : 'left';\n    return dy > 0 ? 'bottom' : 'top';\n  }\n  var PORTS = {};\n  function planPorts() {\n    PORTS = {}; // \u0441\u0431\u0440\u043e\u0441 \u2014 \u0444\u0443\u043d\u043a\u0446\u0438\u044f \u043c\u043e\u0436\u0435\u0442 \u0432\u044b\u0437\u044b\u0432\u0430\u0442\u044c\u0441\u044f \u043f\u043e\u0432\u0442\u043e\u0440\u043d\u043e \u043f\u0440\u0438 \u0430\u0432\u0442\u043e-\u043e\u0431\u043d\u043e\u0432\u043b\u0435\u043d\u0438\u0438\n    EDGES.forEach(function (e) {\n      e._fs = pickSide(e, 'f'); e._ts = pickSide(e, 't');\n      (PORTS[e.f + '|' + e._fs] = PORTS[e.f + '|' + e._fs] || []).push({ e: e, out: true });\n      (PORTS[e.t + '|' + e._ts] = PORTS[e.t + '|' + e._ts] || []).push({ e: e, out: false });\n    });\n    Object.keys(PORTS).forEach(function (k) {\n      var id = k.split('|')[0], side = k.split('|')[1], list = PORTS[k], r = R[id];\n      list.sort(function (p, q) {\n        var pr = R[p.out ? p.e.t : p.e.f], qr = R[q.out ? q.e.t : q.e.f];\n        return (side === 'left' || side === 'right') ? (pr.y - qr.y) : (pr.x - qr.x);\n      });\n      function snap(v, lo, hi) { var g2 = LAYOUT.grid, s2 = Math.round(v / g2) * g2; return Math.min(Math.max(s2, lo), hi); }\n      list.forEach(function (p, i) {\n        var t = (i + 1) / (list.length + 1);\n        var pt = side === 'left' ? { x: r.x, y: snap(r.y + r.h * t, r.y + 10, r.y + r.h - 10) } :\n                 side === 'right' ? { x: r.x + r.w, y: snap(r.y + r.h * t, r.y + 10, r.y + r.h - 10) } :\n                 side === 'top' ? { x: snap(r.x + r.w * t, r.x + 10, r.x + r.w - 10), y: r.y } :\n                                  { x: snap(r.x + r.w * t, r.x + 10, r.x + r.w - 10), y: r.y + r.h };\n        pt.side = side;\n        if (p.out) p.e._p1 = pt; else p.e._p2 = pt;\n      });\n    });\n  }\n  var DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];\n  function sideDir(s) { return s === 'right' ? 0 : s === 'left' ? 1 : s === 'bottom' ? 2 : 3; }\n  function oppDir(d) { return d % 2 ? d - 1 : d + 1; }\n  function buildBlocked() {\n    var b = {}, L = LAYOUT, g = L.grid, c = L.clear;\n    Object.keys(NODES).forEach(function (id) {\n      var r = R[id]; if (!r) return;\n      var x0 = Math.floor((r.x - c) / g) + 1, x1 = Math.ceil((r.x + r.w + c) / g) - 1;\n      var y0 = Math.floor((r.y - c) / g) + 1, y1 = Math.ceil((r.y + r.h + c) / g) - 1;\n      for (var x = x0; x <= x1; x++) for (var y = y0; y <= y1; y++) b[x + ',' + y] = 1;\n    });\n    return b;\n  }\n  function astar(sx, sy, sd, gx, gy, gd, blocked, usage) {\n    var g = LAYOUT.grid, W = Math.ceil(CANVAS.w / g) + 4, H = Math.ceil(CANVAS.h / g) + 4;\n    var open = {}, gs = {}, came = {}, closed = {};\n    function hk(x, y, d) { return x + ',' + y + ',' + d; }\n    function heur(x, y) { return Math.abs(x - gx) + Math.abs(y - gy); }\n    var s0 = hk(sx, sy, sd); gs[s0] = 0; open[s0] = heur(sx, sy);\n    var goalKey = null;\n    for (var iter = 0; iter < 80000; iter++) {\n      var bk = null, bv = Infinity;\n      for (var k in open) if (open[k] < bv) { bv = open[k]; bk = k; }\n      if (bk === null) break;\n      delete open[bk]; closed[bk] = 1;\n      var p = bk.split(','), cx = +p[0], cy = +p[1], cd = +p[2];\n      if (cx === gx && cy === gy && cd === gd) { goalKey = bk; break; }\n      for (var d = 0; d < 4; d++) {\n        var nx = cx + DIRS[d][0], ny = cy + DIRS[d][1];\n        if (nx < -2 || ny < -2 || nx > W || ny > H) continue;\n        if (blocked[nx + ',' + ny]) continue;\n        var nk = hk(nx, ny, d); if (closed[nk]) continue;\n        var cost = gs[bk] + 1 + (usage[nx + ',' + ny] || 0) + (d !== cd ? 4 : 0);\n        if (cost < (nk in gs ? gs[nk] : Infinity)) { gs[nk] = cost; came[nk] = bk; open[nk] = cost + heur(nx, ny); }\n      }\n    }\n    if (!goalKey) return null;\n    var pts = [], k2 = goalKey;\n    while (k2) { var q = k2.split(','); pts.push([+q[0], +q[1]]); k2 = came[k2]; }\n    return pts.reverse();\n  }\n  function seedBorderPenalty() {\n    var u = {}, g = LAYOUT.grid;\n    function add(x, y) { var k = x + ',' + y; u[k] = (u[k] || 0) + 5; }\n    Object.keys(GROUPS).forEach(function (gid) {\n      var r = R[gid]; if (!r) return;\n      var xlo = Math.floor(r.x / g) - 1, xhi = Math.ceil((r.x + r.w) / g) + 1;\n      var ylo = Math.floor(r.y / g) - 1, yhi = Math.ceil((r.y + r.h) / g) + 1;\n      [r.y, r.y + r.h].forEach(function (by) { [Math.floor(by / g), Math.ceil(by / g)].forEach(function (row) { for (var x = xlo; x <= xhi; x++) add(x, row); }); });\n      [r.x, r.x + r.w].forEach(function (bx) { [Math.floor(bx / g), Math.ceil(bx / g)].forEach(function (col) { for (var y = ylo; y <= yhi; y++) add(col, y); }); });\n    });\n    return u;\n  }\n  function routeEdges() {\n    var blocked = buildBlocked(), usage = seedBorderPenalty(), g = LAYOUT.grid;\n    EDGES.forEach(function (e) {\n      var p1 = e._p1, p2 = e._p2, d1 = sideDir(p1.side), d2 = sideDir(p2.side), off = LAYOUT.clear + 10;\n      var o1 = { x: p1.x + DIRS[d1][0] * off, y: p1.y + DIRS[d1][1] * off };\n      var o2 = { x: p2.x + DIRS[d2][0] * off, y: p2.y + DIRS[d2][1] * off };\n      var s = [Math.round(o1.x / g), Math.round(o1.y / g)], t = [Math.round(o2.x / g), Math.round(o2.y / g)];\n      var cells = astar(s[0], s[1], d1, t[0], t[1], oppDir(d2), blocked, usage);\n      var pts = [[p1.x, p1.y]];\n      if (cells) {\n        cells.forEach(function (c) { pts.push([c[0] * g, c[1] * g]); });\n        cells.forEach(function (c) { usage[c[0] + ',' + c[1]] = (usage[c[0] + ',' + c[1]] || 0) + 8; });\n      } else { pts.push([o1.x, o1.y], [o2.x, o2.y]); console.warn('\u043c\u0430\u0440\u0448\u0440\u0443\u0442 \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d: ' + e.id); }\n      pts.push([p2.x, p2.y]);\n      if (d1 < 2) pts[1][1] = p1.y; else pts[1][0] = p1.x;\n      var pen = pts[pts.length - 2]; if (d2 < 2) pen[1] = p2.y; else pen[0] = p2.x;\n      var simp = [pts[0]];\n      for (var i = 1; i < pts.length - 1; i++) {\n        var pa = simp[simp.length - 1], pb = pts[i], pc = pts[i + 1];\n        if ((pa[0] === pb[0] && pb[0] === pc[0]) || (pa[1] === pb[1] && pb[1] === pc[1])) continue;\n        if (pa[0] === pb[0] && pa[1] === pb[1]) continue;\n        simp.push(pb);\n      }\n      simp.push(pts[pts.length - 1]); e._pts = simp;\n    });\n  }\n  function pathD(pts) {\n    var r = 8, d = 'M ' + pts[0][0] + ' ' + pts[0][1];\n    for (var i = 1; i < pts.length - 1; i++) {\n      var p = pts[i], prev = pts[i - 1], next = pts[i + 1];\n      var l1 = Math.hypot(p[0] - prev[0], p[1] - prev[1]) / 2, l2 = Math.hypot(next[0] - p[0], next[1] - p[1]) / 2;\n      var rr = Math.min(r, l1, l2);\n      var v1 = [Math.sign(p[0] - prev[0]), Math.sign(p[1] - prev[1])];\n      var v2 = [Math.sign(next[0] - p[0]), Math.sign(next[1] - p[1])];\n      d += ' L ' + (p[0] - v1[0] * rr) + ' ' + (p[1] - v1[1] * rr);\n      d += ' Q ' + p[0] + ' ' + p[1] + ' ' + (p[0] + v2[0] * rr) + ' ' + (p[1] + v2[1] * rr);\n    }\n    d += ' L ' + pts[pts.length - 1][0] + ' ' + pts[pts.length - 1][1];\n    return d;\n  }\n  function labelPos(pts) {\n    var best = 0, bl = -1;\n    for (var i = 0; i < pts.length - 1; i++) {\n      var l = Math.abs(pts[i + 1][0] - pts[i][0]) + Math.abs(pts[i + 1][1] - pts[i][1]);\n      if (l > bl) { bl = l; best = i; }\n    }\n    var a = pts[best], b = pts[best + 1], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;\n    if (Math.abs(a[1] - b[1]) < 2) return { x: mx, y: my - 6, anchor: 'middle' };\n    return { x: mx + 8, y: my, anchor: 'start' };\n  }\n  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\"/g, '&quot;'); }\n  function tint(hex, a) { return 'rgba(' + parseInt(hex.slice(1, 3), 16) + ',' + parseInt(hex.slice(3, 5), 16) + ',' + parseInt(hex.slice(5, 7), 16) + ',' + a + ')'; }\n  function edgeColor(e, P) { return e.kind === '\u043f\u0435\u0442\u043b\u044f' ? P.loop : e.kind === '\u043f\u0440\u0430\u0432\u0438\u043b\u043e' ? P.adv : P.edge; }\n  function portCircles(id, P) {\n    var s = '';\n    ['left', 'right', 'top', 'bottom'].forEach(function (side) {\n      (PORTS[id + '|' + side] || []).forEach(function (p) {\n        var pt = p.out ? p.e._p1 : p.e._p2;\n        s += '<circle cx=\"' + pt.x + '\" cy=\"' + pt.y + '\" r=\"4\" fill=\"' + edgeColor(p.e, P) + '\"/>';\n      });\n    });\n    return s;\n  }\n  function edgeDesc(e) {\n    if (e.desc) return e.desc;\n    var fn = NODES[e.f] ? NODES[e.f].t : GROUPS[e.f].title;\n    var tn = NODES[e.t] ? NODES[e.t].t : GROUPS[e.t].title;\n    var pre = e.kind === '\u043f\u0435\u0442\u043b\u044f' ? '\u041f\u0415\u0422\u041b\u042f' : e.kind === '\u043f\u0440\u0430\u0432\u0438\u043b\u043e' ? 'Advisory' : '\u041a\u043e\u043d\u0442\u0440\u0430\u043a\u0442';\n    return pre + ': ' + fn + ' \u2192 ' + tn + (e.label ? ' \u2014 ' + e.label : '');\n  }\n  // \u0438\u043a\u043e\u043d\u043a\u0430 \u043a\u043e\u043f\u0438\u0440\u043e\u0432\u0430\u043d\u0438\u044f (Lucide copy) \u2014 \u0432\u0441\u0442\u0440\u043e\u0435\u043d\u0430 \u0432 \u043e\u0431\u044a\u0435\u043a\u0442, \u0441\u043f\u0440\u0430\u0432\u0430 \u0441\u0432\u0435\u0440\u0445\u0443, \u0432 \u0446\u0432\u0435\u0442 \u043e\u0431\u044a\u0435\u043a\u0442\u0430\n  var ICON_COPY = '<rect width=\"14\" height=\"14\" x=\"8\" y=\"8\" rx=\"2\" ry=\"2\"/><path d=\"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2\"/>';\n  function copyIcon(ref, color, x, y) {\n    return '<g class=\"copyi\" data-copy=\"' + esc(ref) + '\" transform=\"translate(' + x + ',' + y + ') scale(0.55)\">' +\n      '<rect x=\"-6\" y=\"-6\" width=\"34\" height=\"34\" fill=\"transparent\"/>' +\n      '<g fill=\"none\" stroke=\"' + color + '\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\">' + ICON_COPY + '</g></g>';\n  }\n  function render(theme) {\n    var P = PAL[theme], out = [];\n    out.push('<defs>' +\n      '<marker id=\"arr\" markerWidth=\"6\" markerHeight=\"4.5\" refX=\"5\" refY=\"2.25\" orient=\"auto\"><polygon points=\"0 0, 6 2.25, 0 4.5\" fill=\"' + P.edge + '\"/></marker>' +\n      '<marker id=\"arr-loop\" markerWidth=\"6\" markerHeight=\"4.5\" refX=\"5\" refY=\"2.25\" orient=\"auto\"><polygon points=\"0 0, 6 2.25, 0 4.5\" fill=\"' + P.loop + '\"/></marker>' +\n      '<marker id=\"arr-adv\" markerWidth=\"6\" markerHeight=\"4.5\" refX=\"5\" refY=\"2.25\" orient=\"auto\"><polygon points=\"0 0, 6 2.25, 0 4.5\" fill=\"' + P.adv + '\"/></marker>' +\n      '<pattern id=\"grid\" width=\"40\" height=\"40\" patternUnits=\"userSpaceOnUse\"><path d=\"M 40 0 L 0 0 0 40\" fill=\"none\" stroke=\"' + P.gridline + '\" stroke-width=\"0.5\"/></pattern></defs>');\n    out.push('<rect x=\"-4000\" y=\"-4000\" width=\"10000\" height=\"10000\" fill=\"url(#grid)\"/>');\n    Object.keys(GROUPS).forEach(function (gid) {\n      var g = GROUPS[gid], r = R[gid], c = P.groups[g.color] || P.groups.neutral;\n      out.push('<g class=\"node\" id=\"' + gid + '\" data-label=\"' + esc(g.desc || g.title) + '\">' +\n        '<rect x=\"' + r.x + '\" y=\"' + r.y + '\" width=\"' + r.w + '\" height=\"' + r.h + '\" rx=\"10\" fill=\"' + tint(c[0], 0.05) + '\" stroke=\"' + c[0] + '\" stroke-width=\"1.5\" stroke-dasharray=\"6,4\"/>' +\n        '<text x=\"' + (r.x + r.w / 2) + '\" y=\"' + (r.y + 24) + '\" fill=\"' + c[1] + '\" font-size=\"10\" font-weight=\"600\" text-anchor=\"middle\">' + esc(g.title) + '</text>' +\n        copyIcon('#' + gid + ' (\u00ab' + g.title + '\u00bb)', c[1], r.x + r.w - 21, r.y + 8) +\n        portCircles(gid, P) + '</g>');\n    });\n    Object.keys(NODES).forEach(function (id) {\n      var n = NODES[id], r = R[id]; if (!r) return;\n      var c = P.types[n.type] || P.types.make, cx = r.x + r.w / 2, big = r.h >= 80;\n      var s = '<g class=\"node\" id=\"' + id + '\" data-label=\"' + esc(n.desc || n.t) + '\">' +\n        '<rect x=\"' + r.x + '\" y=\"' + r.y + '\" width=\"' + r.w + '\" height=\"' + r.h + '\" rx=\"' + (n.type === 'stake' || n.type === 'out' || n.type === 'human' ? 8 : 6) + '\" fill=\"' + c[0] + '\" stroke=\"' + c[1] + '\" stroke-width=\"' + (n.type === 'stake' || n.type === 'human' || n.bold ? 2 : 1.5) + '\"/>' +\n        '<text x=\"' + cx + '\" y=\"' + (r.y + (big ? 28 : 25)) + '\" fill=\"' + P.text + '\" font-size=\"' + (n.type === 'gate' ? 9 : 10) + '\" font-weight=\"' + (n.type === 'stake' || n.type === 'out' || n.type === 'human' ? 700 : 600) + '\" text-anchor=\"middle\">' + esc(n.t) + '</text>';\n      (n.sub || []).forEach(function (line, i) {\n        s += '<text x=\"' + cx + '\" y=\"' + (r.y + (big ? 44 : 40) + i * 13) + '\" fill=\"' + (i === 0 ? P.sub : P.sub2) + '\" font-size=\"7\" text-anchor=\"middle\">' + esc(line) + '</text>';\n      });\n      // \u00ab\u043a\u0442\u043e \u0434\u0435\u043b\u0430\u0435\u0442\u00bb \u043e\u0442\u0432\u044f\u0437\u0430\u043d \u043e\u0442 \u0432\u0438\u0434\u0430 \u0440\u0430\u0431\u043e\u0442\u044b: \u0447\u0435\u043b\u043e\u0432\u0435\u043a \u043c\u043e\u0436\u0435\u0442 \u0431\u044b\u0442\u044c \u043d\u0430 \u0443\u0437\u043b\u0435 \u043b\u044e\u0431\u043e\u0433\u043e \u0446\u0432\u0435\u0442\u0430.\n      // who: '\u0447\u0435\u043b\u043e\u0432\u0435\u043a'/'human' \u2192 \u0447\u0435\u043b\u043e\u0432\u0435\u0447\u0435\u043a; type:'human' \u2014 \u0441\u043e\u0432\u043c\u0435\u0441\u0442\u0438\u043c\u043e\u0441\u0442\u044c \u0441\u043e \u0441\u0442\u0430\u0440\u044b\u043c\u0438 \u043a\u0430\u0440\u0442\u0430\u043c\u0438.\n      var hum = n.type === 'human' || n.who === '\u0447\u0435\u043b\u043e\u0432\u0435\u043a' || n.who === 'human';\n      var whoColor = hum ? (P.types.human ? P.types.human[1] : '#fb7185') : c[1]; // \u0447\u0435\u043b\u043e\u0432\u0435\u043a \u0432\u0441\u0435\u0433\u0434\u0430 \u0440\u043e\u0437\u043e\u0432\u044b\u0439 \u2014 \u0432\u0438\u0434\u0435\u043d \u043d\u0430 \u043b\u044e\u0431\u043e\u043c \u0446\u0432\u0435\u0442\u0435\n      // \u043b\u0435\u0432\u0430\u044f \u0437\u043e\u043d\u0430: \u043a\u0442\u043e \u0434\u0435\u043b\u0430\u0435\u0442 (\u0440\u043e\u0431\u043e\u0442/\u0447\u0435\u043b\u043e\u0432\u0435\u043a) + \u043f\u043e\u044f\u0441\u043d\u0435\u043d\u0438\u0435 (\u0437\u043d\u0430\u0447\u043e\u043a \u25d0/\u2713) \u0441\u0440\u0430\u0437\u0443 \u043f\u043e\u0441\u043b\u0435 \u043d\u0435\u0433\u043e\n      s += '<g transform=\"translate(' + (r.x + 8) + ',' + (r.y + 8) + ') scale(0.55)\" fill=\"none\" stroke=\"' + whoColor + '\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\">' + (hum ? ICON_USER : ICON_BOT) + '</g>';\n      if (n.badge) { var bcol = c[1]; s += '<g transform=\"translate(' + (r.x + 26) + ',' + (r.y + 9) + ') scale(0.5)\" fill=\"none\" stroke=\"' + bcol + '\" stroke-width=\"2.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" style=\"color:' + bcol + '\">' + (n.badge === '\u2713' ? IC_CHECK : IC_PARTIAL) + '</g>'; }\n      // \u043f\u0440\u0430\u0432\u0430\u044f \u0437\u043e\u043d\u0430: \u0442\u043e\u043b\u044c\u043a\u043e \u043a\u043e\u043f\u0438\u0440\u043e\u0432\u0430\u043d\u0438\u0435\n      s += copyIcon('#' + id + ' (\u00ab' + n.t + '\u00bb)', c[1], r.x + r.w - 21, r.y + 8);\n      s += portCircles(id, P) + '</g>';\n      out.push(s);\n    });\n    EDGES.forEach(function (e) {\n      var col = edgeColor(e, P);\n      var dash = e.kind === '\u043f\u0435\u0442\u043b\u044f' ? ' stroke-dasharray=\"6,4\"' : e.kind === '\u043f\u0440\u0430\u0432\u0438\u043b\u043e' ? ' stroke-dasharray=\"4,3\"' : '';\n      var mark = e.kind === '\u043f\u0435\u0442\u043b\u044f' ? 'arr-loop' : e.kind === '\u043f\u0440\u0430\u0432\u0438\u043b\u043e' ? 'arr-adv' : 'arr';\n      var dd = pathD(e._pts);\n      var s = '<g class=\"edge\" id=\"' + e.id + '\" data-kind=\"' + e.kind + '\" data-from=\"' + e.f + '\" data-to=\"' + e.t + '\" data-label=\"' + esc(edgeDesc(e)) + '\">' +\n        '<path d=\"' + dd + '\" fill=\"none\" stroke=\"transparent\" stroke-width=\"16\" pointer-events=\"stroke\"/>' +\n        '<path d=\"' + dd + '\" fill=\"none\" stroke=\"' + col + '\" stroke-width=\"' + (e.kind === '\u0437\u0430\u0434\u0430\u0447\u0438' ? 1.2 : 1.5) + '\"' + dash + ' marker-end=\"url(#' + mark + ')\" pointer-events=\"none\"/>';\n      var lp = labelPos(e._pts);\n      if (e.label) { s += '<text x=\"' + lp.x + '\" y=\"' + lp.y + '\" fill=\"' + col + '\" font-size=\"7\" text-anchor=\"' + lp.anchor + '\">' + esc(e.label) + '</text>'; }\n      // \u0438\u043a\u043e\u043d\u043a\u0430 \u043a\u043e\u043f\u0438\u0440\u043e\u0432\u0430\u043d\u0438\u044f \u2014 \u0441\u043f\u0440\u0430\u0432\u0430 \u043e\u0442 \u043f\u043e\u0434\u043f\u0438\u0441\u0438 \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u0430 (\u0448\u0438\u0440\u0438\u043d\u0443 \u0442\u0435\u043a\u0441\u0442\u0430 \u043f\u0440\u0438\u043a\u0438\u0434\u044b\u0432\u0430\u0435\u043c \u043f\u043e \u0434\u043b\u0438\u043d\u0435)\n      var lw = e.label ? e.label.length * 3.8 : 0;\n      var ix = lp.anchor === 'start' ? lp.x + lw : lp.anchor === 'end' ? lp.x : lp.x + lw / 2;\n      s += copyIcon('#' + e.id + ' (\u00ab' + (e.label || kindLabel(e.kind)) + '\u00bb)', col, ix + 7, lp.y - 8);\n      out.push(s + '</g>');\n    });\n    document.querySelector('#canvas svg').innerHTML = out.join('\\n');\n  }\n\n  // ---- \u0441\u0438\u0433\u043d\u0430\u0442\u0443\u0440\u0430 \u0434\u0430\u043d\u043d\u044b\u0445 \u043a\u0430\u0440\u0442\u044b (\u0434\u043b\u044f \u0430\u0432\u0442\u043e-\u043e\u0431\u043d\u043e\u0432\u043b\u0435\u043d\u0438\u044f \u0431\u0435\u0437 \u043f\u0435\u0440\u0435\u0437\u0430\u0433\u0440\u0443\u0437\u043a\u0438) ----\n  function dataSig() { try { return JSON.stringify([NODES, GROUPS, EDGES, COLUMNS]); } catch (e) { return ''; } }\n  var lastSig = dataSig(); // \u0441\u043d\u0438\u043c\u043e\u043a \u0414\u041e \u0440\u0430\u0441\u043a\u043b\u0430\u0434\u043a\u0438/\u043f\u0440\u0430\u0432\u043e\u043a = \u0441\u044b\u0440\u044b\u0435 \u0434\u0430\u043d\u043d\u044b\u0435 \u0444\u0430\u0439\u043b\u0430 (\u0441 \u043d\u0438\u043c\u0438 \u0441\u0440\u0430\u0432\u043d\u0438\u0432\u0430\u0435\u043c \u0444\u043e\u043d\u043e\u0432\u044b\u0439 \u043a\u0430\u0434\u0440)\n\n  // ---- \u043f\u0440\u0438\u043c\u0435\u043d\u0438\u0442\u044c \u0441\u043e\u0445\u0440\u0430\u043d\u0451\u043d\u043d\u044b\u0435 \u0432 \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0435 \u043f\u0440\u0430\u0432\u043a\u0438 \u043e\u043f\u0438\u0441\u0430\u043d\u0438\u0439 ----\n  function applyOverlay() {\n    try {\n      var _ov = JSON.parse(localStorage.getItem('edits-' + SKEY) || '{}');\n      Object.keys(_ov).forEach(function (id) { var o = NODES[id] || GROUPS[id] || findEdge(id); if (o) o.desc = _ov[id]; });\n    } catch (e) {}\n  }\n  applyOverlay();\n\n  // ---- \u0441\u0431\u043e\u0440\u043a\u0430 ----\n  layout(); planPorts(); routeEdges();\n\n  var THEME = location.hash === '#light' ? 'light' : (location.hash === '#dark' ? 'dark' : (localStorage.getItem('theme') || 'dark'));\n  var themeBtn = document.getElementById('theme');\n  function applyTheme(th) {\n    THEME = th; document.documentElement.setAttribute('data-theme', th);\n    render(th); themeBtn.innerHTML = th === 'light' ? svgIco(IC_MOON, 13) : svgIco(IC_SUN, 13);\n    localStorage.setItem('theme', th); checkOverflow();\n  }\n  themeBtn.onclick = function () { applyTheme(THEME === 'light' ? 'dark' : 'light'); };\n\n  function checkOverflow() {\n    document.querySelectorAll('g.node').forEach(function (g) {\n      if (GROUPS[g.id]) return;\n      var r = g.querySelector('rect'); if (!r) return;\n      var rx = parseFloat(r.getAttribute('x')), rw = parseFloat(r.getAttribute('width')), bad = false;\n      g.querySelectorAll('text').forEach(function (t) {\n        var b = t.getBBox();\n        if (b.x < rx - 1 || b.x + b.width > rx + rw + 1) bad = true;\n      });\n      if (bad) { r.setAttribute('stroke', '#ef4444'); r.setAttribute('stroke-dasharray', '3,3'); console.warn('\u043f\u0435\u0440\u0435\u043f\u043e\u043b\u043d\u0435\u043d\u0438\u0435 \u0442\u0435\u043a\u0441\u0442\u0430: #' + g.id); }\n    });\n  }\n\n  var btn = document.getElementById('auto');\n  // \u0430\u0432\u0442\u043e-\u043e\u0431\u043d\u043e\u0432\u043b\u0435\u043d\u0438\u0435: \u0435\u0441\u043b\u0438 \u043f\u043e\u043b\u044c\u0437\u043e\u0432\u0430\u0442\u0435\u043b\u044c \u0443\u0436\u0435 \u043f\u0435\u0440\u0435\u043a\u043b\u044e\u0447\u0430\u043b \u043d\u0430 \u044d\u0442\u043e\u0439 \u043a\u0430\u0440\u0442\u0435 \u2014 \u043f\u043e\u043c\u043d\u0438\u043c \u0435\u0433\u043e \u0432\u044b\u0431\u043e\u0440;\n  // \u0438\u043d\u0430\u0447\u0435 \u0431\u0435\u0440\u0451\u043c \u0443\u043c\u043e\u043b\u0447\u0430\u043d\u0438\u0435 \u0438\u0437 CONFIG (autoreload:false \u0443 \u0433\u043e\u0442\u043e\u0432\u044b\u0445 \u043a\u0430\u0440\u0442, \u0447\u0442\u043e\u0431\u044b \u043d\u0435 \u043c\u043e\u0440\u0433\u0430\u043b\u0438 \u043f\u0435\u0440\u0435\u0440\u0438\u0441\u043e\u0432\u043a\u043e\u0439)\n  var _autoPref = localStorage.getItem(KAUTO);\n  var on = _autoPref !== null ? _autoPref !== 'off' : (CFG.autoreload !== false);\n  function renderAuto() { btn.classList.toggle('on', on); }\n  btn.onclick = function () { on = !on; localStorage.setItem(KAUTO, on ? 'on' : 'off'); renderAuto(); };\n  renderAuto();\n  function stamp(t) { document.getElementById('stamp').textContent = t + ' ' + new Date().toLocaleTimeString(); }\n  stamp('\u043e\u0442\u043a\u0440\u044b\u0442\u043e');\n  var lastTouch = 0;\n  window.addEventListener('beforeunload', function () { try { localStorage.setItem(KVB, JSON.stringify(vbT)); } catch (e) {} });\n  // \u0410\u0432\u0442\u043e-\u043e\u0431\u043d\u043e\u0432\u043b\u0435\u043d\u0438\u0435 \u0411\u0415\u0417 \u043f\u0435\u0440\u0435\u0437\u0430\u0433\u0440\u0443\u0437\u043a\u0438 \u0441\u0442\u0440\u0430\u043d\u0438\u0446\u044b (\u0431\u0435\u0437 \u043c\u043e\u0440\u0433\u0430\u043d\u0438\u044f): \u043d\u0435\u0432\u0438\u0434\u0438\u043c\u044b\u0439 \u043a\u0430\u0434\u0440 \u0437\u0430\u043d\u043e\u0432\u043e \u0447\u0438\u0442\u0430\u0435\u0442\n  // \u0444\u0430\u0439\u043b \u043a\u0430\u0440\u0442\u044b \u0441 \u0434\u0438\u0441\u043a\u0430, \u043c\u044b \u0431\u0435\u0440\u0451\u043c \u0438\u0437 \u043d\u0435\u0433\u043e \u0441\u0432\u0435\u0436\u0438\u0435 \u0434\u0430\u043d\u043d\u044b\u0435 \u0438 \u043f\u0435\u0440\u0435\u0440\u0438\u0441\u043e\u0432\u044b\u0432\u0430\u0435\u043c \u0441\u0445\u0435\u043c\u0443 \u043d\u0430 \u043c\u0435\u0441\u0442\u0435 \u2014\n  // \u043a\u0430\u043a \u043f\u0440\u0438 \u0441\u043c\u0435\u043d\u0435 \u0442\u0435\u043c\u044b. \u0417\u0443\u043c \u0438 \u043f\u043e\u0437\u0438\u0446\u0438\u044f \u043d\u0435 \u0442\u0440\u043e\u0433\u0430\u044e\u0442\u0441\u044f. \u0427\u0435\u0440\u0435\u0437 file:// \u0440\u0430\u0431\u043e\u0442\u0430\u0435\u0442, \u0442.\u043a. \u0447\u0438\u0442\u0430\u0435\u043c\n  // \u0441\u043e\u0434\u0435\u0440\u0436\u0438\u043c\u043e\u0435 \u043a\u0430\u0434\u0440\u0430 \u043d\u0430\u043f\u0440\u044f\u043c\u0443\u044e (\u044d\u0442\u043e \u043d\u0435 fetch). \u0415\u0441\u043b\u0438 \u0431\u0440\u0430\u0443\u0437\u0435\u0440 \u0432\u0441\u0451 \u0436\u0435 \u0431\u043b\u043e\u043a\u0438\u0440\u0443\u0435\u0442 \u2014 \u043e\u0442\u043a\u0430\u0442 \u043a reload.\n  var bgBusy = false;\n  function bgReload() {\n    if (bgBusy) return; bgBusy = true;\n    var f = document.createElement('iframe');\n    f.setAttribute('aria-hidden', 'true');\n    f.style.cssText = 'position:fixed;left:-99999px;top:0;width:' + Math.max(1000, window.innerWidth) + 'px;height:' + Math.max(700, window.innerHeight) + 'px;border:0;visibility:hidden';\n    var base = location.href.split('#')[0].split('?')[0];\n    // http \u043a\u044d\u0448\u0438\u0440\u0443\u0435\u0442 \u043e\u0434\u0438\u043d\u0430\u043a\u043e\u0432\u044b\u0439 URL \u2014 \u043e\u0431\u0445\u043e\u0434\u0438\u043c \u043c\u0435\u0442\u043a\u043e\u0439; file:// \u0447\u0438\u0442\u0430\u0435\u0442 \u0434\u0438\u0441\u043a \u0437\u0430\u043d\u043e\u0432\u043e, query \u0442\u0430\u043c \u043d\u0435 \u043d\u0443\u0436\u0435\u043d (\u0438 \u0440\u0438\u0441\u043a\u043e\u0432\u0430\u043d)\n    var q = /^https?:/.test(location.protocol) ? '?cb=' + Date.now() : '';\n    f.src = base + q + '#bg';\n    function cleanup() { if (f.parentNode) f.parentNode.removeChild(f); bgBusy = false; }\n    f.onerror = cleanup;\n    f.onload = function () {\n      var W;\n      try { W = f.contentWindow; if (!W || !W.NODES) throw 0; }\n      catch (err) { cleanup(); location.reload(); return; } // file:// \u0437\u0430\u0431\u043b\u043e\u043a\u0438\u0440\u043e\u0432\u0430\u043b \u0434\u043e\u0441\u0442\u0443\u043f \u043a \u043a\u0430\u0434\u0440\u0443 \u2192 \u0441\u0442\u0430\u0440\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435\n      try {\n        var fN = JSON.parse(JSON.stringify(W.NODES)), fG = JSON.parse(JSON.stringify(W.GROUPS)),\n            fE = JSON.parse(JSON.stringify(W.EDGES)), fC = JSON.parse(JSON.stringify(W.COLUMNS)),\n            fL = W.LAYOUT ? JSON.parse(JSON.stringify(W.LAYOUT)) : LAYOUT;\n        var sig = JSON.stringify([fN, fG, fE, fC]);\n        if (sig !== lastSig) {\n          lastSig = sig;\n          NODES = fN; GROUPS = fG; EDGES = fE; COLUMNS = fC; LAYOUT = fL;\n          applyOverlay();\n          layout(); planPorts(); routeEdges();\n          DEF = [-30, -30, CANVAS.w + 60, CANVAS.h + 60];\n          render(THEME); checkOverflow();\n          stamp('\u043e\u0431\u043d\u043e\u0432\u043b\u0435\u043d\u043e');\n        }\n      } catch (err2) { /* \u0431\u0438\u0442\u044b\u0435 \u0434\u0430\u043d\u043d\u044b\u0435 \u0432 \u0444\u0430\u0439\u043b\u0435 \u2014 \u043f\u0440\u043e\u0441\u0442\u043e \u0436\u0434\u0451\u043c \u0441\u043b\u0435\u0434\u0443\u044e\u0449\u0438\u0439 \u0442\u0438\u043a */ }\n      cleanup();\n    };\n    document.body.appendChild(f);\n  }\n  var autoReloadTimer = setInterval(function () {\n    if (on && !document.hidden && !panning && Date.now() - lastTouch > 1500 && !drawer.classList.contains('open') && !focusId) bgReload();\n  }, 5000);\n\n  var toast = document.getElementById('toast'), toastTimer = null;\n  function showToast(t) { toast.textContent = t; toast.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(function () { toast.classList.remove('show'); }, 1800); }\n\n  // ---- \u00ab\u0421\u043a\u0430\u0447\u0430\u0442\u044c \u043a\u0430\u0440\u0442\u0443\u00bb: \u0441\u043e\u0431\u0440\u0430\u0442\u044c \u043e\u0434\u0438\u043d \u0430\u0432\u0442\u043e\u043d\u043e\u043c\u043d\u044b\u0439 HTML-\u0444\u0430\u0439\u043b (\u043a\u0430\u0440\u0442\u0430 + \u0434\u0432\u0438\u0436\u043e\u043a \u0438\u043d\u043b\u0430\u0439\u043d) ----\n  // fetch/XHR \u043a \u0441\u043e\u0441\u0435\u0434\u043d\u0435\u043c\u0443 engine.js \u043d\u0435 \u0440\u0430\u0431\u043e\u0442\u0430\u044e\u0442 \u043f\u0440\u0438 \u043e\u0442\u043a\u0440\u044b\u0442\u0438\u0438 \u043a\u0430\u0440\u0442\u044b \u043a\u0430\u043a file:// (\u0431\u0440\u0430\u0443\u0437\u0435\u0440\n  // \u0431\u043b\u043e\u043a\u0438\u0440\u0443\u0435\u0442 \u0447\u0442\u0435\u043d\u0438\u0435 \u043b\u043e\u043a\u0430\u043b\u044c\u043d\u044b\u0445 \u0444\u0430\u0439\u043b\u043e\u0432), \u043f\u043e\u044d\u0442\u043e\u043c\u0443 \u0434\u0432\u0438\u0436\u043e\u043a \u0431\u0435\u0440\u0451\u043c \u043d\u0435 \u0438\u0437 \u0441\u0435\u0442\u0438, \u0430 \u0438\u0437 ENGINE_SOURCE \u2014\n  // \u0435\u0433\u043e \u0442\u0435\u043a\u0441\u0442 \u0432\u0441\u0442\u0440\u043e\u0435\u043d \u0432 \u044d\u0442\u043e\u0442 \u0444\u0430\u0439\u043b \u0437\u0430\u0440\u0430\u043d\u0435\u0435 (\u0441\u043c. ENGINE_SOURCE \u0432\u044b\u0448\u0435).\n  function buildStandaloneHTML() {\n    var headHTML = document.head.outerHTML;\n    var scripts = Array.prototype.slice.call(document.body.querySelectorAll('script'));\n    var inlineScripts = scripts.filter(function (s) { return !s.getAttribute('src'); });\n    var extScript = scripts.filter(function (s) { return s.getAttribute('src'); })[0];\n    var bodyInner = '<!-- \u0410\u0432\u0442\u043e\u043d\u043e\u043c\u043d\u0430\u044f \u043a\u043e\u043f\u0438\u044f \u043a\u0430\u0440\u0442\u044b: \u0434\u0430\u043d\u043d\u044b\u0435 + \u0434\u0432\u0438\u0436\u043e\u043a \u0432\u0441\u0442\u0440\u043e\u0435\u043d\u044b, engine.js \u0440\u044f\u0434\u043e\u043c \u043d\u0435 \u043d\u0443\u0436\u0435\u043d. -->\\n';\n    inlineScripts.forEach(function (s) { bodyInner += '<script>' + s.textContent + '</' + 'script>\\n'; });\n    if (extScript) {\n      var embedded = (typeof ENGINE_SOURCE === 'string' && ENGINE_SOURCE.indexOf('%%ENGINE_SOURCE') !== 0) ? ENGINE_SOURCE : null;\n      if (embedded) bodyInner += '<script>' + embedded + '</' + 'script>\\n';\n      else bodyInner += '<script src=\"' + extScript.getAttribute('src') + '\"></' + 'script>\\n' + '<!-- \u0412\u041d\u0418\u041c\u0410\u041d\u0418\u0415: \u0434\u0432\u0438\u0436\u043e\u043a \u043d\u0435 \u0443\u0434\u0430\u043b\u043e\u0441\u044c \u0432\u0441\u0442\u0440\u043e\u0438\u0442\u044c (ENGINE_SOURCE \u043f\u0443\u0441\u0442) \u2014 \u0444\u0430\u0439\u043b\u0443 \u043d\u0443\u0436\u0435\u043d \u0441\u043e\u0441\u0435\u0434\u043d\u0438\u0439 engine.js -->\\n';\n    }\n    return '<!DOCTYPE html>\\n<html lang=\"ru\">\\n' + headHTML + '\\n<body>\\n' + bodyInner + '</body>\\n</html>\\n';\n  }\n  var downloadBtn = document.getElementById('download');\n  if (downloadBtn) downloadBtn.onclick = function () {\n    try {\n      var html = buildStandaloneHTML();\n      var blob = new Blob([html], { type: 'text/html;charset=utf-8' });\n      var url = URL.createObjectURL(blob);\n      var safeTitle = (CFG.title || '\u041a\u0430\u0440\u0442\u0430 \u0443\u0437\u043b\u043e\u0432').replace(/[\\\\/:*?\"<>|]/g, '-');\n      var a = document.createElement('a');\n      a.href = url; a.download = '\u041a\u0430\u0440\u0442\u0430 \u2014 ' + safeTitle + '.html';\n      document.body.appendChild(a); a.click(); a.remove();\n      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);\n      showToast('\u0441\u043e\u0445\u0440\u0430\u043d\u0435\u043d\u043e: ' + a.download);\n    } catch (e) {\n      console.error(e); showToast('\u043d\u0435 \u0443\u0434\u0430\u043b\u043e\u0441\u044c \u0441\u043e\u0445\u0440\u0430\u043d\u0438\u0442\u044c: ' + e.message);\n    }\n  };\n\n  // ---- \u00ab\u0417\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044c\u00bb: \u0441\u0442\u0443\u0434\u0435\u043d\u0442 \u0432\u044b\u0431\u0438\u0440\u0430\u0435\u0442 \u0440\u0430\u043d\u0435\u0435 \u0441\u043a\u0430\u0447\u0430\u043d\u043d\u044b\u0439 \u0430\u0432\u0442\u043e\u043d\u043e\u043c\u043d\u044b\u0439 HTML-\u0444\u0430\u0439\u043b \u043a\u0430\u0440\u0442\u044b,\n  // \u043e\u043d \u0441\u043e\u0445\u0440\u0430\u043d\u044f\u0435\u0442\u0441\u044f \u0432 localStorage[IMPORT_KEY] \u0438 \u043f\u043e\u044f\u0432\u043b\u044f\u0435\u0442\u0441\u044f \u0432 \u043f\u0435\u0440\u0435\u043a\u043b\u044e\u0447\u0430\u043b\u043a\u0435 \u043a\u0430\u0440\u0442 (\u21ea ...).\n  // \u041e\u0442\u043a\u0440\u044b\u0442\u0438\u0435 \u0442\u0430\u043a\u043e\u0439 \u043a\u0430\u0440\u0442\u044b \u2014 \u041d\u0415 \u0447\u0435\u0440\u0435\u0437 Blob-URL: \u0432 file:// \u043a\u043e\u043d\u0442\u0435\u043a\u0441\u0442\u0435 \u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442, \u043e\u0442\u043a\u0440\u044b\u0442\u044b\u0439\n  // \u043f\u043e blob:-\u0430\u0434\u0440\u0435\u0441\u0443, \u043f\u043e\u043b\u0443\u0447\u0430\u0435\u0442 \u00ab\u043f\u0443\u0441\u0442\u043e\u0435\u00bb (opaque) \u043f\u0440\u043e\u0438\u0441\u0445\u043e\u0436\u0434\u0435\u043d\u0438\u0435 \u0438 \u0442\u0435\u0440\u044f\u0435\u0442 \u0434\u043e\u0441\u0442\u0443\u043f \u043a localStorage\n  // (\u0434\u0432\u0438\u0436\u043e\u043a \u043a\u0430\u0440\u0442\u044b \u043f\u0430\u0434\u0430\u0435\u0442 \u043f\u0440\u0438 \u043f\u0435\u0440\u0432\u043e\u043c \u0436\u0435 \u043e\u0431\u0440\u0430\u0449\u0435\u043d\u0438\u0438 \u043a \u043d\u0435\u043c\u0443). \u0412\u043c\u0435\u0441\u0442\u043e \u044d\u0442\u043e\u0433\u043e \u043f\u0435\u0440\u0435\u0437\u0430\u043f\u0438\u0441\u044b\u0432\u0430\u0435\u043c \u0442\u0435\u043a\u0443\u0449\u0438\u0439\n  // \u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442 \u0447\u0435\u0440\u0435\u0437 document.open/write/close \u2014 \u0430\u0434\u0440\u0435\u0441 \u0438 \u043f\u0440\u043e\u0438\u0441\u0445\u043e\u0436\u0434\u0435\u043d\u0438\u0435 \u043d\u0435 \u043c\u0435\u043d\u044f\u044e\u0442\u0441\u044f, localStorage\n  // \u0440\u0430\u0431\u043e\u0442\u0430\u0435\u0442 \u043a\u0430\u043a \u043e\u0431\u044b\u0447\u043d\u043e. \u041f\u0435\u0440\u0435\u0434 \u044d\u0442\u0438\u043c \u0433\u043b\u0443\u0448\u0438\u043c \u0442\u0430\u0439\u043c\u0435\u0440 \u0430\u0432\u0442\u043e-\u043e\u0431\u043d\u043e\u0432\u043b\u0435\u043d\u0438\u044f \u0442\u0435\u043a\u0443\u0449\u0435\u0439 \u0441\u0442\u0440\u0430\u043d\u0438\u0446\u044b, \u0438\u043d\u0430\u0447\u0435 \u043e\u043d\n  // \u0447\u0435\u0440\u0435\u0437 \u043d\u0435\u0441\u043a\u043e\u043b\u044c\u043a\u043e \u0441\u0435\u043a\u0443\u043d\u0434 \u043f\u0435\u0440\u0435\u0437\u0430\u0433\u0440\u0443\u0437\u0438\u0442 \u0438\u0441\u0445\u043e\u0434\u043d\u044b\u0439 \u0444\u0430\u0439\u043b \u043f\u043e\u0432\u0435\u0440\u0445 \u0442\u043e\u043b\u044c\u043a\u043e \u0447\u0442\u043e \u043e\u0442\u043a\u0440\u044b\u0442\u043e\u0439 \u043a\u0430\u0440\u0442\u044b.\n  function navSelectChange() {\n    var v = this.value; if (!v) return;\n    if (v.indexOf('import:') === 0) {\n      var id = v.slice('import:'.length);\n      var list = readImportedMaps();\n      var item = list.filter(function (m) { return m.id === id; })[0];\n      if (!item) { showToast('\u043a\u0430\u0440\u0442\u0430 \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u0430 \u0432 \u0441\u043f\u0438\u0441\u043a\u0435 \u0437\u0430\u0433\u0440\u0443\u0436\u0435\u043d\u043d\u044b\u0445'); return; }\n      try {\n        try { clearInterval(autoReloadTimer); } catch (e2) {}\n        document.open();\n        document.write(item.html);\n        document.close();\n      } catch (e) {\n        console.error(e); showToast('\u043d\u0435 \u0443\u0434\u0430\u043b\u043e\u0441\u044c \u043e\u0442\u043a\u0440\u044b\u0442\u044c \u0437\u0430\u0433\u0440\u0443\u0436\u0435\u043d\u043d\u0443\u044e \u043a\u0430\u0440\u0442\u0443: ' + e.message);\n      }\n    } else {\n      location.href = v;\n    }\n  }\n  var navSel0 = document.getElementById('nav');\n  if (navSel0) navSel0.addEventListener('change', navSelectChange);\n\n  function extractMapLabel(htmlText, fallbackName) {\n    var mt = htmlText.match(/<title>([^<]*)<\\/title>/i);\n    if (mt && mt[1].trim()) return mt[1].trim();\n    var mc = htmlText.match(/CONFIG\\s*=\\s*\\{[\\s\\S]{0,400}?title\\s*:\\s*(['\"])([^'\"]+)\\1/);\n    if (mc && mc[2].trim()) return mc[2].trim();\n    return fallbackName.replace(/\\.html?$/i, '');\n  }\n  function addImportedOptionToSelect(id, label) {\n    var bar = document.getElementById('bar');\n    var sel = document.getElementById('nav');\n    if (!sel) {\n      sel = document.createElement('select'); sel.id = 'nav';\n      sel.addEventListener('change', navSelectChange);\n      bar.insertBefore(sel, bar.firstChild);\n    }\n    var grp = sel.querySelector('optgroup[data-imported=\"1\"]');\n    if (!grp) { grp = document.createElement('optgroup'); grp.label = '\u0417\u0430\u0433\u0440\u0443\u0436\u0435\u043d\u043d\u044b\u0435'; grp.setAttribute('data-imported', '1'); sel.appendChild(grp); }\n    var opt = document.createElement('option'); opt.value = 'import:' + id; opt.textContent = '\u21ea ' + label; grp.appendChild(opt);\n  }\n  var uploadBtn = document.getElementById('upload'), uploadInput = document.getElementById('uploadInput');\n  if (uploadBtn && uploadInput) {\n    uploadBtn.onclick = function () { uploadInput.click(); };\n    uploadInput.onchange = function () {\n      var file = this.files && this.files[0];\n      uploadInput.value = '';\n      if (!file) return;\n      var reader = new FileReader();\n      reader.onload = function () {\n        try {\n          var htmlText = String(reader.result);\n          var label = extractMapLabel(htmlText, file.name);\n          var list = readImportedMaps();\n          var id = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);\n          list.push({ id: id, label: label, html: htmlText, addedAt: new Date().toISOString() });\n          localStorage.setItem(IMPORT_KEY, JSON.stringify(list));\n          addImportedOptionToSelect(id, label);\n          showToast('\u0437\u0430\u0433\u0440\u0443\u0436\u0435\u043d\u043e: ' + label);\n        } catch (e) {\n          console.error(e); showToast('\u043d\u0435 \u0443\u0434\u0430\u043b\u043e\u0441\u044c \u0437\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044c: ' + e.message);\n        }\n      };\n      reader.onerror = function () { showToast('\u043e\u0448\u0438\u0431\u043a\u0430 \u0447\u0442\u0435\u043d\u0438\u044f \u0444\u0430\u0439\u043b\u0430'); };\n      reader.readAsText(file);\n    };\n  }\n  var clearImportedBtn = document.getElementById('clearImported');\n  if (clearImportedBtn) clearImportedBtn.onclick = function () {\n    var list = readImportedMaps();\n    if (!list.length) { showToast('\u0441\u043f\u0438\u0441\u043e\u043a \u0437\u0430\u0433\u0440\u0443\u0436\u0435\u043d\u043d\u044b\u0445 \u043a\u0430\u0440\u0442 \u043f\u0443\u0441\u0442'); return; }\n    try { localStorage.removeItem(IMPORT_KEY); } catch (e) {}\n    var sel = document.getElementById('nav');\n    if (sel) { var grp = sel.querySelector('optgroup[data-imported=\"1\"]'); if (grp) grp.remove(); }\n    showToast('\u0441\u043f\u0438\u0441\u043e\u043a \u0437\u0430\u0433\u0440\u0443\u0436\u0435\u043d\u043d\u044b\u0445 \u043a\u0430\u0440\u0442 \u043e\u0447\u0438\u0449\u0435\u043d');\n  };\n\n  function legacyCopy(t) {\n    var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();\n    try { document.execCommand('copy'); } catch (e) {} ta.remove(); return Promise.resolve();\n  }\n  function copyText(t) {\n    try { if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).catch(function () { return legacyCopy(t); }); } catch (e) {}\n    return legacyCopy(t); // file:// \u043d\u0435 \u0437\u0430\u0449\u0438\u0449\u0451\u043d\u043d\u044b\u0439 \u043a\u043e\u043d\u0442\u0435\u043a\u0441\u0442 \u2014 \u0437\u0430\u043f\u0430\u0441\u043d\u043e\u0439 \u0441\u043f\u043e\u0441\u043e\u0431\n  }\n  // ---- \u043c\u0438\u043d\u0438-Markdown \u2192 HTML (\u0431\u0435\u0437 \u0432\u043d\u0435\u0448\u043d\u0438\u0445 \u0431\u0438\u0431\u043b\u0438\u043e\u0442\u0435\u043a) ----\n  function mdToHtml(src) {\n    if (!src) return '<p class=\"dempty\">\u041e\u043f\u0438\u0441\u0430\u043d\u0438\u0435 \u043f\u043e\u043a\u0430 \u043d\u0435 \u0437\u0430\u043f\u043e\u043b\u043d\u0435\u043d\u043e.</p>';\n    function inl(t) {\n      t = String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');\n      t = t.replace(/`([^`]+)`/g, '<code>$1</code>');\n      t = t.replace(/\\*\\*([^*]+)\\*\\*/g, '<strong>$1</strong>');\n      t = t.replace(/(^|[^*])\\*([^*]+)\\*/g, '$1<em>$2</em>');\n      t = t.replace(/\\[([^\\]]+)\\]\\((https?:[^)]+)\\)/g, '<a href=\"$2\" target=\"_blank\" rel=\"noopener\">$1</a>');\n      return t;\n    }\n    var lines = String(src).replace(/\\r/g, '').split('\\n'), html = '', list = null;\n    function close() { if (list) { html += '</' + list + '>'; list = null; } }\n    lines.forEach(function (ln) {\n      var h = ln.match(/^(#{1,4})\\s*(\\S.*)$/), ul = ln.match(/^\\s*[-*]\\s+(.*)$/), ol = ln.match(/^\\s*\\d+[.)]\\s+(.*)$/);\n      if (h) { close(); var lv = Math.min(h[1].length, 4); html += '<h' + lv + '>' + inl(h[2]) + '</h' + lv + '>'; }\n      else if (ul) { if (list !== 'ul') { close(); html += '<ul>'; list = 'ul'; } html += '<li>' + inl(ul[1]) + '</li>'; }\n      else if (ol) { if (list !== 'ol') { close(); html += '<ol>'; list = 'ol'; } html += '<li>' + inl(ol[1]) + '</li>'; }\n      else if (ln.trim() === '') { close(); }\n      else { close(); html += '<p>' + inl(ln) + '</p>'; }\n    });\n    close();\n    return html;\n  }\n  function typeLabel(t) { return { human:'\u0447\u0435\u043b\u043e\u0432\u0435\u043a', make:'\u043f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0438\u0442 \u0430\u0440\u0442\u0435\u0444\u0430\u043a\u0442', synth:'\u0441\u0438\u043d\u0442\u0435\u0437', lead:'\u043b\u0438\u0434 / \u043e\u0440\u043a\u0435\u0441\u0442\u0440\u0430\u0442\u043e\u0440', gate:'\u0440\u0435\u0432\u044c\u044e / \u0433\u0435\u0439\u0442', out:'\u0432\u044b\u0445\u043e\u0434', stake:'\u0438\u0441\u0442\u043e\u0447\u043d\u0438\u043a' }[t] || t; }\n  function kindLabel(k) { return { '\u0430\u0440\u0442\u0435\u0444\u0430\u043a\u0442':'\u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442', '\u0437\u0430\u0434\u0430\u0447\u0438':'\u0437\u0430\u0434\u0430\u0447\u0430', '\u043f\u0440\u0430\u0432\u0438\u043b\u043e':'advisory-\u043f\u0440\u0430\u0432\u0438\u043b\u043e', '\u043f\u0435\u0442\u043b\u044f':'\u043f\u0435\u0442\u043b\u044f (\u0432\u043e\u0437\u0432\u0440\u0430\u0442)' }[k] || k; }\n  function nameOf(id) { return NODES[id] ? NODES[id].t : (GROUPS[id] ? GROUPS[id].title : id); }\n\n  // ---- \u0434\u0440\u043e\u0432\u0435\u0440 ----\n  var drawer = document.getElementById('drawer'),\n      dtitle = document.getElementById('dtitle'), dmeta = document.getElementById('dmeta'), dbody = document.getElementById('dbody');\n  var drawerRef = null, curId = null, curRaw = '';\n  function drawerTarget(id) { return NODES[id] || GROUPS[id] || findEdge(id); }\n  function renderBody() { dbody.classList.remove('editing'); dbody.innerHTML = mdToHtml(curRaw); }\n  function openDrawer(g) {\n    var id = g.id, title = '', meta = '';\n    curId = id;\n    if (NODES[id]) { var n = NODES[id]; title = n.t; curRaw = n.desc || ''; var who = (n.type === 'human' || n.who === '\u0447\u0435\u043b\u043e\u0432\u0435\u043a' || n.who === 'human') ? ' \u00b7 \u0447\u0435\u043b\u043e\u0432\u0435\u043a' : (n.who === '\u0430\u0433\u0435\u043d\u0442' || n.who === 'agent' ? ' \u00b7 \u0430\u0433\u0435\u043d\u0442' : ''); meta = typeLabel(n.type) + who + (n.badge ? (n.badge === '\u2713' ? ' \u00b7 \u043f\u043e\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043d\u043e \u043f\u0440\u0430\u043a\u0442\u0438\u043a\u043e\u0439' : ' \u00b7 \u0447\u0430\u0441\u0442\u0438\u0447\u043d\u043e / \u0433\u0438\u043f\u043e\u0442\u0435\u0437\u0430') : ''); }\n    else if (GROUPS[id]) { var gr = GROUPS[id]; title = gr.title; curRaw = gr.desc || ''; meta = '\u043e\u0442\u0434\u0435\u043b'; }\n    else { var e = findEdge(id);\n      if (e) { title = e.label || kindLabel(e.kind); curRaw = e.desc || edgeDesc(e); meta = kindLabel(e.kind) + ' \u00b7 ' + nameOf(e.f) + ' \u2192 ' + nameOf(e.t); } }\n    drawerRef = '#' + id + ' (\u00ab' + g.dataset.label + '\u00bb)';\n    dtitle.textContent = title; dmeta.textContent = meta; renderBody();\n    drawer.classList.add('open');\n    try { sessionStorage.setItem(KDRAWER, id); } catch (e) {}\n  }\n  function closeDrawer() { drawer.classList.remove('open'); try { sessionStorage.removeItem(KDRAWER); } catch (e) {} }\n  function saveEdit(id, val) {\n    var o = drawerTarget(id); if (!o) return;\n    o.desc = val;\n    try { var m = JSON.parse(localStorage.getItem('edits-' + SKEY) || '{}'); m[id] = val; localStorage.setItem('edits-' + SKEY, JSON.stringify(m)); } catch (e2) {}\n    render(THEME); // \u043e\u0431\u043d\u043e\u0432\u0438\u0442\u044c data-label \u043d\u0430 \u043a\u0430\u0440\u0442\u0435 (\u0442\u0435\u043a\u0441\u0442 \u0432 \u0443\u0437\u043b\u0430\u0445 \u043d\u0435 \u043c\u0435\u043d\u044f\u0435\u0442\u0441\u044f \u043e\u0442 desc)\n  }\n  function startEdit() {\n    if (!curId) return;\n    dbody.classList.add('editing');\n    var ta = document.createElement('textarea'); ta.className = 'dedit-area'; ta.value = curRaw;\n    var foot = document.createElement('div'); foot.className = 'dfoot';\n    foot.innerHTML = '<div class=\"dhint\">Markdown: # \u0437\u0430\u0433\u043e\u043b\u043e\u0432\u043e\u043a, - \u0441\u043f\u0438\u0441\u043e\u043a, **\u0436\u0438\u0440\u043d\u044b\u0439**. \u041f\u0440\u0430\u0432\u043a\u0438 \u0441\u043e\u0445\u0440\u0430\u043d\u044f\u044e\u0442\u0441\u044f \u0432 \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0435.</div>' +\n      '<div class=\"derow\"><button class=\"dbtn2\" id=\"dsave\">\u041f\u0440\u0438\u043c\u0435\u043d\u0438\u0442\u044c</button><button class=\"dbtn2 sec\" id=\"dcancel\">\u041e\u0442\u043c\u0435\u043d\u0430</button></div>';\n    dbody.innerHTML = ''; dbody.appendChild(ta); dbody.appendChild(foot); ta.focus();\n    document.getElementById('dsave').onclick = function () { curRaw = ta.value; saveEdit(curId, curRaw); renderBody(); };\n    document.getElementById('dcancel').onclick = renderBody;\n  }\n  document.getElementById('dclose').onclick = closeDrawer;\n  document.getElementById('dedit').onclick = startEdit;\n  document.getElementById('dcopy').onclick = function () { if (drawerRef) copyText(drawerRef).then(function () { showToast('\u0441\u043a\u043e\u043f\u0438\u0440\u043e\u0432\u0430\u043d\u043e: ' + drawerRef); }); };\n  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDrawer(); });\n\n  // \u043a\u043b\u0438\u043a: \u043f\u043e \u0438\u043a\u043e\u043d\u043a\u0435 \u043a\u043e\u043f\u0438\u0440\u043e\u0432\u0430\u043d\u0438\u044f \u2014 \u043a\u043e\u043f\u0438\u0440\u0443\u0435\u043c; \u0438\u043d\u0430\u0447\u0435 \u043e\u0442\u043a\u0440\u044b\u0432\u0430\u0435\u043c \u0434\u0440\u043e\u0432\u0435\u0440\n  document.getElementById('canvas').addEventListener('click', function (e) {\n    if (moved) return;\n    var ci = e.target.closest('.copyi');\n    if (ci) { var ref = ci.getAttribute('data-copy'); copyText(ref).then(function () { showToast('\u0441\u043a\u043e\u043f\u0438\u0440\u043e\u0432\u0430\u043d\u043e: ' + ref); }); return; }\n    var g = e.target.closest('g.node, g.edge');\n    if (!g || !g.id) { closeDrawer(); return; }\n    openDrawer(g);\n  });\n\n  var svg = document.querySelector('#canvas svg');\n  var DEF = [-30, -30, CANVAS.w + 60, CANVAS.h + 60];\n  var vb = DEF.slice();\n  try { var saved = JSON.parse(localStorage.getItem(KVB)); if (saved && saved.length === 4) vb = saved; } catch (e) {}\n  var vbT = vb.slice();\n  function draw() { svg.setAttribute('viewBox', vb.join(' ')); }\n  draw();\n  var animating = false;\n  function animate() {\n    if (animating) return; animating = true;\n    (function tick() {\n      var done = true;\n      for (var i = 0; i < 4; i++) {\n        var d = vbT[i] - vb[i];\n        if (Math.abs(d) > vbT[2] * 0.0005) { vb[i] += d * 0.18; done = false; } else vb[i] = vbT[i];\n      }\n      draw();\n      if (!done) requestAnimationFrame(tick);\n      else { animating = false; localStorage.setItem(KVB, JSON.stringify(vb)); }\n    })();\n  }\n  function viewM() {\n    var r = svg.getBoundingClientRect(), scale = Math.min(r.width / vbT[2], r.height / vbT[3]);\n    return { r: r, scale: scale, ox: (r.width - vbT[2] * scale) / 2, oy: (r.height - vbT[3] * scale) / 2 };\n  }\n  svg.addEventListener('wheel', function (e) {\n    e.preventDefault(); lastTouch = Date.now();\n    var v = viewM();\n    if (e.metaKey || e.ctrlKey) {\n      var k = Math.exp(Math.max(-40, Math.min(40, e.deltaY)) * 0.0035);\n      if (vbT[2] * k < 150 || vbT[2] * k > 10000) return;\n      var mx = vbT[0] + (e.clientX - v.r.left - v.ox) / v.scale;\n      var my = vbT[1] + (e.clientY - v.r.top - v.oy) / v.scale;\n      vbT = [mx - (mx - vbT[0]) * k, my - (my - vbT[1]) * k, vbT[2] * k, vbT[3] * k];\n    } else { vbT[0] += e.deltaX / v.scale; vbT[1] += e.deltaY / v.scale; }\n    animate();\n  }, { passive: false });\n  var panning = false, moved = false, px = 0, py = 0;\n  svg.addEventListener('mousedown', function (e) { lastTouch = Date.now(); panning = true; moved = false; px = e.clientX; py = e.clientY; svg.classList.add('panning'); });\n  window.addEventListener('mousemove', function (e) {\n    if (!panning) return; lastTouch = Date.now();\n    if (Math.abs(e.clientX - px) + Math.abs(e.clientY - py) > 3) moved = true;\n    var v = viewM();\n    vbT[0] -= (e.clientX - px) / v.scale; vbT[1] -= (e.clientY - py) / v.scale;\n    vb[0] = vbT[0]; vb[1] = vbT[1]; px = e.clientX; py = e.clientY; draw();\n  });\n  window.addEventListener('mouseup', function () { if (panning) localStorage.setItem(KVB, JSON.stringify(vbT)); panning = false; svg.classList.remove('panning'); });\n  document.getElementById('reset').onclick = function () { vbT = DEF.slice(); animate(); };\n\n  // hover-\u0444\u043e\u043a\u0443\u0441\n  function groupMembers(gid) { var g = GROUPS[gid], m = []; if (g.lead) m.push(g.lead); g.rows.forEach(function (row) { row.forEach(function (id) { m.push(id); }); }); return m; }\n  function findEdge(id) { for (var i = 0; i < EDGES.length; i++) if (EDGES[i].id === id) return EDGES[i]; return null; }\n  var focusId = null;\n  function applyFocus(id) {\n    focusId = id;\n    var isNodeFocus = !!(NODES[id] || GROUPS[id]);\n    var keepN = {}, keepE = {};\n    if (GROUPS[id]) { keepN[id] = 1; groupMembers(id).forEach(function (m) { keepN[m] = 1; }); }\n    else if (NODES[id]) { keepN[id] = 1; }\n    else { var e = findEdge(id); if (e) { keepE[e.id] = 1; keepN[e.f] = 1; keepN[e.t] = 1; } } // \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442: \u0442\u043e\u043b\u044c\u043a\u043e \u0435\u0433\u043e \u0434\u0432\u0430 \u0443\u0437\u043b\u0430\n    var newKeepN = {};\n    document.querySelectorAll('g.edge').forEach(function (ed) {\n      var f = ed.getAttribute('data-from'), t = ed.getAttribute('data-to');\n      var on = keepE[ed.id] || (isNodeFocus && (keepN[f] || keepN[t]));\n      if (on) { ed.classList.remove('dimmed'); newKeepN[f] = 1; newKeepN[t] = 1; } else ed.classList.add('dimmed');\n    });\n    for (var kk in newKeepN) keepN[kk] = 1;\n    document.querySelectorAll('g.node').forEach(function (nd) { nd.classList.toggle('dimmed', !keepN[nd.id]); });\n    sessionStorage.setItem(KHOVER, id);\n  }\n  function clearFocus() { focusId = null; sessionStorage.removeItem(KHOVER); document.querySelectorAll('.dimmed').forEach(function (x) { x.classList.remove('dimmed'); }); }\n  svg.addEventListener('mouseover', function (e) {\n    var g = e.target.closest('g.node, g.edge');\n    if (g && g.id && g.id !== focusId) applyFocus(g.id);\n  });\n  svg.addEventListener('mouseout', function (e) {\n    var g = e.target.closest('g.node, g.edge'), rt = e.relatedTarget;\n    if (g && !(rt && rt.closest && rt.closest('g.node, g.edge'))) clearFocus();\n  });\n  svg.addEventListener('mousemove', function (e) { if (focusId && !e.target.closest('g.node, g.edge')) clearFocus(); });\n\n  applyTheme(THEME);\n\n  // \u043b\u0435\u0433\u0435\u043d\u0434\u0430 \u0432\u0441\u0435\u0433\u0434\u0430 \u043f\u043e\u0434 \u0437\u0430\u0433\u043e\u043b\u043e\u0432\u043a\u043e\u043c\n  (function () {\n    var hdr = document.querySelector('.header'), lg = document.getElementById('legend');\n    function place() { if (hdr && lg) lg.style.top = (hdr.offsetTop + hdr.offsetHeight + 12) + 'px'; }\n    place(); window.addEventListener('resize', place);\n  })();\n  // \u0441\u0432\u043e\u0440\u0430\u0447\u0438\u0432\u0430\u0435\u043c\u0430\u044f \u043b\u0435\u0433\u0435\u043d\u0434\u0430\n  (function () {\n    var lg = document.getElementById('legend'), tg = lg && lg.querySelector('.lg-toggle');\n    if (localStorage.getItem('legend-collapsed') === '1') lg.classList.add('collapsed');\n    if (tg) tg.onclick = function () {\n      lg.classList.toggle('collapsed');\n      localStorage.setItem('legend-collapsed', lg.classList.contains('collapsed') ? '1' : '0');\n      window.dispatchEvent(new Event('resize'));\n    };\n  })();\n  // \u0432\u043e\u0441\u0441\u0442\u0430\u043d\u043e\u0432\u0438\u0442\u044c \u0445\u043e\u0432\u0435\u0440 \u043f\u043e\u0441\u043b\u0435 \u0430\u0432\u0442\u043e-\u043e\u0431\u043d\u043e\u0432\u043b\u0435\u043d\u0438\u044f\n  var savedFocus = sessionStorage.getItem(KHOVER);\n  if (savedFocus && (NODES[savedFocus] || GROUPS[savedFocus] || findEdge(savedFocus))) applyFocus(savedFocus);\n  // \u0432\u043e\u0441\u0441\u0442\u0430\u043d\u043e\u0432\u0438\u0442\u044c \u043e\u0442\u043a\u0440\u044b\u0442\u044b\u0439 \u0434\u0440\u043e\u0432\u0435\u0440 \u043f\u043e\u0441\u043b\u0435 \u0430\u0432\u0442\u043e-\u043e\u0431\u043d\u043e\u0432\u043b\u0435\u043d\u0438\u044f\n  var savedDrawer = sessionStorage.getItem(KDRAWER);\n  if (savedDrawer) { var dg = document.getElementById(savedDrawer); if (dg) openDrawer(dg); }\n})();\n";

  // ---- 1. стили ----
  var CSS = [
'* { margin: 0; padding: 0; box-sizing: border-box; }',
'html { background: #020617; }',
'html, body { height: 100%; overflow: hidden; }',
"body { font-family: 'JetBrains Mono', ui-monospace, 'SF Mono', Menlo, monospace; background: #020617; color: white; }",
'#canvas { position: fixed; inset: 0; }',
'#canvas svg { width: 100%; height: 100%; display: block; cursor: grab; }',
'#canvas svg.panning { cursor: grabbing; }',
'g.node, g.edge { cursor: pointer; transition: opacity .15s ease; }',
'g.node:hover > rect:first-of-type { filter: brightness(1.35); }',
'g.edge:hover path, g.edge:hover line, g.edge:hover text { filter: brightness(1.6); }',
'.dimmed { opacity: .06; }',
'.header { position: fixed; top: 16px; left: 20px; z-index: 10; pointer-events: none; max-width: 33vw; }',
'.header-row { display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.25rem; }',
'.pulse-dot { width: 10px; height: 10px; background: #f59e0b; border-radius: 50%; animation: pulse 2s infinite; }',
'@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }',
'h1 { font-size: 1.1rem; font-weight: 700; letter-spacing: -0.025em; }',
'.subtitle { color: #94a3b8; font-size: 0.7rem; margin-left: 1.4rem; line-height: 1.4; }',
'#legend { position: fixed; top: 84px; left: 20px; z-index: 10; pointer-events: none; background: rgba(2,6,23,.75); border: 1px solid #1e293b; border-radius: 8px; padding: 8px 12px; font-size: 10px; color: #94a3b8; line-height: 1.7; }',
'#legend b { color: white; font-size: 11px; }',
'#legend .dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 6px; vertical-align: middle; }',
'#legend .sw { display: inline-block; width: 13px; height: 9px; border: 1px solid; border-radius: 2px; margin-right: 6px; vertical-align: middle; }',
'#legend .ln { display: inline-block; width: 14px; height: 0; border-top: 2px dashed; margin-right: 6px; vertical-align: middle; }',
'#legend .mk { display: inline-block; width: 13px; margin-right: 6px; font-weight: 700; text-align: center; }',
'#legend .mute { color: #64748b; }',
'#legend .lg-toggle { pointer-events: auto; cursor: pointer; display: flex; justify-content: space-between; align-items: center; gap: 10px; }',
'#legend .lg-chev { transition: transform .15s ease; font-size: 9px; opacity: .7; }',
'#legend.collapsed .lg-chev { transform: rotate(-90deg); }',
'#legend.collapsed .lg-body { display: none; }',
'#bar { position: fixed; top: 14px; right: 14px; z-index: 10; display: flex; gap: 8px; align-items: center; background: rgba(15,23,42,.9); border: 1px solid #1e293b; border-radius: 8px; padding: 6px 10px; font-size: 12px; }',
'#bar button { border: none; background: #1e293b; color: #94a3b8; border-radius: 6px; padding: 6px; cursor: pointer; font-family: inherit; font-size: 12px; display: inline-flex; align-items: center; justify-content: center; gap: 5px; }',
'#bar button:hover { color: #e2e8f0; }',
'html[data-theme="light"] #bar button:hover { color: #0f172a; }',
'.ico { display: inline-block; vertical-align: middle; flex: none; }',
'#legend .lg-chev { display: inline-flex; align-items: center; }',
'#bar button.on { background: #164e63; color: #22d3ee; }',
'#stamp { color: #475569; }',
'#drawer { position: fixed; top: 0; right: 0; height: 100%; width: 480px; max-width: 92vw; z-index: 30; background: rgba(2,6,23,.97); border-left: 1px solid #1e293b; color: #cbd5e1; transform: translateX(100%); transition: transform .2s ease; display: flex; flex-direction: column; }',
'#drawer.open { transform: translateX(0); }',
'#drawer .dh { display: flex; align-items: flex-start; gap: 8px; padding: 14px 16px 10px; border-bottom: 1px solid #1e293b; }',
'#drawer .dh h2 { font-size: 0.95rem; font-weight: 700; flex: 1; line-height: 1.3; color: #fff; }',
'#drawer .dbtn { cursor: pointer; border: none; background: #1e293b; color: #94a3b8; border-radius: 6px; width: 26px; height: 26px; font-size: 13px; flex: none; display: inline-flex; align-items: center; justify-content: center; }',
'#drawer .dmeta { font-size: 10px; color: #64748b; padding: 10px 16px 0; }',
'#drawer .dbody { padding: 6px 16px 28px; font-size: 12.5px; line-height: 1.6; overflow-y: auto; flex: 1; }',
'#drawer .dedit-area { width: 100%; min-height: 320px; background: rgba(15,23,42,.6); color: #e2e8f0; border: 1px solid #334155; border-radius: 6px; padding: 8px 10px; font-family: inherit; font-size: 12px; line-height: 1.5; resize: vertical; }',
'#drawer .derow { display: flex; gap: 8px; margin-top: 8px; }',
'#drawer .dbtn2 { cursor: pointer; border: none; background: #164e63; color: #22d3ee; border-radius: 6px; padding: 6px 14px; font-family: inherit; font-size: 11px; }',
'#drawer .dbtn2.sec { background: #1e293b; color: #94a3b8; }',
'#drawer .dhint { color: #64748b; font-size: 10px; margin-top: 8px; }',
'#drawer .dbody.editing { display: flex; flex-direction: column; overflow: hidden; padding-bottom: 12px; }',
'#drawer .dbody.editing .dedit-area { flex: 1 1 auto; min-height: 0; resize: none; margin-bottom: 0; }',
'#drawer .dfoot { flex: none; border-top: 1px solid #1e293b; margin-top: 10px; padding-top: 10px; }',
'#drawer .dfoot .dhint { margin: 0 0 8px; }',
'html[data-theme="light"] #drawer .dfoot { border-color: #e2e8f0; }',
'html[data-theme="light"] #drawer .dedit-area { background: #fff; color: #0f172a; border-color: #cbd5e1; }',
'html[data-theme="light"] #drawer .dbtn2 { background: #cffafe; color: #0e7490; }',
'html[data-theme="light"] #drawer .dbtn2.sec { background: #e2e8f0; color: #475569; }',
'#drawer .dbody h1 { font-size: 19px; font-weight: 800; color: #fff; margin: 18px 0 7px; line-height: 1.2; letter-spacing: -.01em; }',
'#drawer .dbody h2 { font-size: 15.5px; font-weight: 700; color: #fff; margin: 15px 0 5px; line-height: 1.25; }',
'#drawer .dbody h3 { font-size: 13px; font-weight: 600; color: #cbd5e1; margin: 12px 0 4px; }',
'#drawer .dbody h4 { font-size: 11px; font-weight: 600; color: #8b97a8; margin: 11px 0 3px; text-transform: uppercase; letter-spacing: .05em; }',
'#drawer .dbody ul, #drawer .dbody ol { margin: 4px 0 8px 18px; }',
'#drawer .dbody li { margin: 2px 0; }',
'#drawer .dbody p { margin: 6px 0; }',
'#drawer .dbody code { background: rgba(148,163,184,.15); padding: 1px 4px; border-radius: 3px; }',
'#drawer .dbody strong { color: #fff; }',
'#drawer .dbody a { color: #22d3ee; }',
'#drawer .dempty { color: #64748b; font-style: italic; }',
'html[data-theme="light"] #drawer { background: rgba(255,255,255,.98); border-color: #e2e8f0; color: #334155; }',
'html[data-theme="light"] #drawer .dh { border-color: #e2e8f0; }',
'html[data-theme="light"] #drawer .dh h2, html[data-theme="light"] #drawer .dbody h1, html[data-theme="light"] #drawer .dbody h2, html[data-theme="light"] #drawer .dbody h3, html[data-theme="light"] #drawer .dbody strong { color: #0f172a; }',
'html[data-theme="light"] #drawer .dbody h4 { color: #64748b; }',
'html[data-theme="light"] #drawer .dbtn { background: #e2e8f0; color: #475569; }',
'html[data-theme="light"] #drawer .dbody code { background: rgba(15,23,42,.08); }',
'g .copyi { opacity: 0; transition: opacity .12s ease; cursor: pointer; }',
'g.node:hover .copyi, g.edge:hover .copyi { opacity: 1; }',
'html[data-theme="light"], html[data-theme="light"] body { background: #f8fafc; color: #0f172a; }',
'html[data-theme="light"] .subtitle { color: #64748b; }',
'html[data-theme="light"] #stamp { color: #94a3b8; }',
'html[data-theme="light"] #bar { background: rgba(255,255,255,.92); border-color: #e2e8f0; }',
'html[data-theme="light"] #bar button { background: #e2e8f0; color: #475569; }',
'html[data-theme="light"] #bar button.on { background: #cffafe; color: #0e7490; }',
'html[data-theme="light"] #legend { background: rgba(255,255,255,.88); border-color: #e2e8f0; color: #475569; }',
'html[data-theme="light"] #legend b { color: #0f172a; }',
'html[data-theme="light"] #legend .mute { color: #94a3b8; }',
'html[data-theme="light"] #toast { background: rgba(255,255,255,.95); border-color: #a5f3fc; color: #0e7490; }',
'#toast { position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%) translateY(80px); z-index: 20; background: rgba(15,23,42,.95); border: 1px solid #164e63; color: #22d3ee; border-radius: 8px; padding: 8px 16px; font-size: 12px; transition: transform .2s ease; pointer-events: none; }',
'#toast.show { transform: translateX(-50%) translateY(0); }'
  ].join('\n');
  CSS += '\n#bar select { border: none; background: #1e293b; color: #94a3b8; border-radius: 6px; padding: 4px 8px; cursor: pointer; font-family: inherit; font-size: 12px; }';
  CSS += '\nhtml[data-theme="light"] #bar select { background: #e2e8f0; color: #475569; }';
  var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);

  // опциональная навигация между картами (CONFIG.nav = [{label, url}])
  // + карты, загруженные студентом кнопкой «Загрузить» (хранятся в localStorage[IMPORT_KEY]),
  // помечаются префиксом ⇪ и лежат отдельным optgroup. onchange навешивается позже через JS
  // (см. bindNavSelect), т.к. загруженным пунктам нужна особая логика открытия (Blob).
  function readImportedMaps() {
    try { return JSON.parse(localStorage.getItem(IMPORT_KEY) || '[]'); } catch (e) { return []; }
  }
  function navHTML() {
    var opts = (CFG.nav || []).map(function (o) { return '<option value="' + o.url + '"' + (o.current ? ' selected' : '') + '>' + o.label + '</option>'; }).join('');
    var imp = readImportedMaps();
    var importedOpts = imp.length ? ('<optgroup label="Загруженные" data-imported="1">' + imp.map(function (m) {
      return '<option value="import:' + m.id + '">⇪ ' + esc(m.label) + '</option>';
    }).join('') + '</optgroup>') : '';
    if (!opts && !importedOpts) return '';
    return '<select id="nav">' + opts + importedOpts + '</select>';
  }

  // ---- 2. каркас страницы (канон одинаков для всех карт) ----
  var BOT = '<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>';
  var USER = '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>';
  // ---- иконки интерфейса (Lucide, встроенные SVG-пути — без внешних загрузок) ----
  var IC_SUN = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>';
  var IC_MOON = '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>';
  var IC_FIT = '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>';
  var IC_REFRESH = '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>';
  var IC_DOWNLOAD = '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/>';
  var IC_UPLOAD = '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>';
  var IC_PENCIL = '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>';
  var IC_COPY = '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>';
  var IC_X = '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>';
  var IC_CHEVRON = '<path d="m6 9 6 6 6-6"/>';
  var IC_CHECK = '<path d="M20 6 9 17l-5-5"/>';
  var IC_PARTIAL = '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor" stroke="none"/>';
  function svgIco(path, size) { size = size || 14; return '<svg class="ico" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg>'; }
  var legendHTML =
    '<b class="lg-toggle">Легенда<span class="lg-chev">' + svgIco(IC_CHEVRON, 12) + '</span></b><div class="lg-body">' +
    '<div><span class="sw" style="background:rgba(6,78,59,.4);border-color:#34d399"></span>производит артефакт</div>' +
    '<div><span class="sw" style="background:rgba(120,53,15,.4);border-color:#f59e0b"></span>Ревью / гейт</div>' +
    '<div><span class="sw" style="background:rgba(76,29,149,.35);border-color:#a78bfa"></span>лид / оркестратор отдела</div>' +
    '<div><span class="sw" style="background:rgba(8,51,68,.4);border-color:#22d3ee"></span>Синтез</div>' +
    '<div><span class="mk"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + BOT + '</svg></span>агент</div>' +
    '<div><span class="mk"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fb7185" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + USER + '</svg></span>человек</div>' +
    '<div><span class="ln" style="border-color:#f59e0b"></span>петля</div>' +
    '<div><span class="mk">' + svgIco(IC_CHECK, 13) + '</span>подтверждено практикой</div>' +
    '<div><span class="mk">' + svgIco(IC_PARTIAL, 13) + '</span>частично / гипотеза</div>' +
    '<div class="mute">без метки — не подтверждено</div></div>';
  document.body.insertAdjacentHTML('afterbegin',
    '<div class="header"><div class="header-row"><div class="pulse-dot"></div><h1></h1></div><p class="subtitle"></p></div>' +
    '<div id="legend">' + legendHTML + '</div>' +
    '<div id="bar">' + navHTML() + '<button id="theme" title="светлая / тёмная тема">' + svgIco(IC_SUN, 13) + '</button><button id="reset" title="сброс зума">' + svgIco(IC_FIT, 13) + '</button><button id="auto" class="on" title="авто-обновление вкл/выкл">' + svgIco(IC_REFRESH, 13) + '</button><button id="download" title="скачать карту — сохранить как отдельный HTML-файл">' + svgIco(IC_DOWNLOAD, 13) + '</button><button id="upload" title="загрузить карту из HTML-файла (сохранится в этом браузере)">' + svgIco(IC_UPLOAD, 13) + '</button><button id="clearImported" title="очистить список загруженных карт">' + svgIco(IC_X, 12) + '</button><input type="file" id="uploadInput" accept=".html,text/html" style="display:none"><span id="stamp"></span></div>' +
    '<div id="toast"></div>' +
    '<div id="drawer"><div class="dh"><h2 id="dtitle"></h2><button class="dbtn" id="dedit" title="редактировать">' + svgIco(IC_PENCIL, 15) + '</button><button class="dbtn" id="dcopy" title="скопировать имя">' + svgIco(IC_COPY, 15) + '</button><button class="dbtn" id="dclose" title="закрыть">' + svgIco(IC_X, 15) + '</button></div><div class="dmeta" id="dmeta"></div><div class="dbody" id="dbody"></div></div>' +
    '<div id="canvas"><svg></svg></div>');
  document.querySelector('.header h1').textContent = CFG.title || 'Карта узлов';
  document.querySelector('.subtitle').textContent = CFG.subtitle || '';

  // ============================================================
  // ПАЛИТРА
  // ============================================================
  var PAL = {
    dark: {
      gridline:'#1e293b', text:'white', sub:'#94a3b8', sub2:'#64748b', edge:'#64748b',
      loop:'#f59e0b', adv:'#a78bfa', ok:'#34d399', part:'#f59e0b',
      types: { stake:['rgba(120,53,15,.35)','#f59e0b'], make:['rgba(6,78,59,.4)','#34d399'],
               synth:['rgba(8,51,68,.4)','#22d3ee'], lead:['rgba(76,29,149,.35)','#a78bfa'],
               gate:['rgba(120,53,15,.4)','#f59e0b'], out:['rgba(30,41,59,.6)','#e2e8f0'],
               human:['rgba(159,18,57,.35)','#fb7185'] },
      groups: { design:['#a78bfa','#a78bfa'], prod:['#f778ba','#f778ba'], gate:['#f59e0b','#f59e0b'], analytics:['#38bdf8','#38bdf8'], neutral:['#64748b','#94a3b8'] }
    },
    light: {
      gridline:'#e2e8f0', text:'#0f172a', sub:'#475569', sub2:'#64748b', edge:'#64748b',
      loop:'#d97706', adv:'#7c3aed', ok:'#059669', part:'#d97706',
      types: { stake:['rgba(217,119,6,.14)','#d97706'], make:['rgba(5,150,105,.12)','#059669'],
               synth:['rgba(8,145,178,.12)','#0891b2'], lead:['rgba(124,58,237,.12)','#7c3aed'],
               gate:['rgba(217,119,6,.14)','#d97706'], out:['rgba(226,232,240,.7)','#475569'],
               human:['rgba(190,18,60,.14)','#e11d48'] },
      groups: { design:['#7c3aed','#7c3aed'], prod:['#db2777','#db2777'], gate:['#d97706','#d97706'], analytics:['#0284c7','#0284c7'], neutral:['#64748b','#475569'] }
    }
  };
  var ICON_BOT = BOT, ICON_USER = USER;

  var R = {}, CANVAS = { w: 0, h: 0 };

  function measureGroup(gid) {
    var g = GROUPS[gid], L = LAYOUT, maxRow = 0;
    g.rows.forEach(function (row) {
      var w = row.reduce(function (a, id) { return a + NODES[id].w; }, 0) + L.gapNodeX * (row.length - 1);
      if (w > maxRow) maxRow = w;
    });
    if (g.lead && NODES[g.lead].w > maxRow) maxRow = NODES[g.lead].w;
    var h = L.padTop + L.padBottom;
    if (g.lead) h += NODES[g.lead].h + L.gapNodeY;
    g.rows.forEach(function (row, i) {
      h += Math.max.apply(null, row.map(function (id) { return NODES[id].h; }));
      if (i < g.rows.length - 1) h += L.gapNodeY;
    });
    return { w: maxRow + L.padX * 2, h: h };
  }
  function layout() {
    var L = LAYOUT, sizes = {};
    COLUMNS.forEach(function (col) { col.forEach(function (id) {
      sizes[id] = GROUPS[id] ? measureGroup(id) : { w: NODES[id].w, h: NODES[id].h };
    }); });
    var colHeights = COLUMNS.map(function (col) {
      return col.reduce(function (a, id) { return a + sizes[id].h; }, 0) + L.gapItem * (col.length - 1);
    });
    var H = Math.max.apply(null, colHeights) + L.margin * 2, x = L.margin;
    COLUMNS.forEach(function (col) {
      var colW = Math.max.apply(null, col.map(function (id) { return sizes[id].w; }));
      var single = col.length === 1 && !GROUPS[col[0]];
      // одиночная карточка: по центру, либо (top:true) на линию лидов отделов
      var y = single ? (NODES[col[0]].top ? L.margin + L.padTop : H / 2 - sizes[col[0]].h / 2) : L.margin;
      col.forEach(function (id) {
        R[id] = { x: x + (colW - sizes[id].w) / 2, y: y, w: sizes[id].w, h: sizes[id].h };
        y += sizes[id].h + L.gapItem;
      });
      x += colW + L.gapCol;
    });
    CANVAS.w = x - L.gapCol + L.margin; CANVAS.h = H;
    Object.keys(GROUPS).forEach(function (gid) {
      var g = GROUPS[gid], gr = R[gid], y = gr.y + L.padTop;
      if (g.lead) { var ld = NODES[g.lead]; R[g.lead] = { x: gr.x + (gr.w - ld.w) / 2, y: y, w: ld.w, h: ld.h }; y += ld.h + L.gapNodeY; }
      g.rows.forEach(function (row) {
        var rowW = row.reduce(function (a, id) { return a + NODES[id].w; }, 0) + L.gapNodeX * (row.length - 1);
        var rx = gr.x + (gr.w - rowW) / 2, rh = 0;
        row.forEach(function (id) {
          R[id] = { x: rx, y: y, w: NODES[id].w, h: NODES[id].h };
          rx += NODES[id].w + L.gapNodeX; if (NODES[id].h > rh) rh = NODES[id].h;
        });
        y += rh + L.gapNodeY;
      });
    });
  }
  function pickSide(e, which) {
    var hint = which === 'f' ? e.fs : e.ts; if (hint) return hint;
    var a = R[which === 'f' ? e.f : e.t], b = R[which === 'f' ? e.t : e.f];
    var dx = (b.x + b.w / 2) - (a.x + a.w / 2), dy = (b.y + b.h / 2) - (a.y + a.h / 2);
    if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'right' : 'left';
    return dy > 0 ? 'bottom' : 'top';
  }
  var PORTS = {};
  function planPorts() {
    PORTS = {}; // сброс — функция может вызываться повторно при авто-обновлении
    EDGES.forEach(function (e) {
      e._fs = pickSide(e, 'f'); e._ts = pickSide(e, 't');
      (PORTS[e.f + '|' + e._fs] = PORTS[e.f + '|' + e._fs] || []).push({ e: e, out: true });
      (PORTS[e.t + '|' + e._ts] = PORTS[e.t + '|' + e._ts] || []).push({ e: e, out: false });
    });
    Object.keys(PORTS).forEach(function (k) {
      var id = k.split('|')[0], side = k.split('|')[1], list = PORTS[k], r = R[id];
      list.sort(function (p, q) {
        var pr = R[p.out ? p.e.t : p.e.f], qr = R[q.out ? q.e.t : q.e.f];
        return (side === 'left' || side === 'right') ? (pr.y - qr.y) : (pr.x - qr.x);
      });
      function snap(v, lo, hi) { var g2 = LAYOUT.grid, s2 = Math.round(v / g2) * g2; return Math.min(Math.max(s2, lo), hi); }
      list.forEach(function (p, i) {
        var t = (i + 1) / (list.length + 1);
        var pt = side === 'left' ? { x: r.x, y: snap(r.y + r.h * t, r.y + 10, r.y + r.h - 10) } :
                 side === 'right' ? { x: r.x + r.w, y: snap(r.y + r.h * t, r.y + 10, r.y + r.h - 10) } :
                 side === 'top' ? { x: snap(r.x + r.w * t, r.x + 10, r.x + r.w - 10), y: r.y } :
                                  { x: snap(r.x + r.w * t, r.x + 10, r.x + r.w - 10), y: r.y + r.h };
        pt.side = side;
        if (p.out) p.e._p1 = pt; else p.e._p2 = pt;
      });
    });
  }
  var DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  function sideDir(s) { return s === 'right' ? 0 : s === 'left' ? 1 : s === 'bottom' ? 2 : 3; }
  function oppDir(d) { return d % 2 ? d - 1 : d + 1; }
  function buildBlocked() {
    var b = {}, L = LAYOUT, g = L.grid, c = L.clear;
    Object.keys(NODES).forEach(function (id) {
      var r = R[id]; if (!r) return;
      var x0 = Math.floor((r.x - c) / g) + 1, x1 = Math.ceil((r.x + r.w + c) / g) - 1;
      var y0 = Math.floor((r.y - c) / g) + 1, y1 = Math.ceil((r.y + r.h + c) / g) - 1;
      for (var x = x0; x <= x1; x++) for (var y = y0; y <= y1; y++) b[x + ',' + y] = 1;
    });
    return b;
  }
  function astar(sx, sy, sd, gx, gy, gd, blocked, usage) {
    var g = LAYOUT.grid, W = Math.ceil(CANVAS.w / g) + 4, H = Math.ceil(CANVAS.h / g) + 4;
    var open = {}, gs = {}, came = {}, closed = {};
    function hk(x, y, d) { return x + ',' + y + ',' + d; }
    function heur(x, y) { return Math.abs(x - gx) + Math.abs(y - gy); }
    var s0 = hk(sx, sy, sd); gs[s0] = 0; open[s0] = heur(sx, sy);
    var goalKey = null;
    for (var iter = 0; iter < 80000; iter++) {
      var bk = null, bv = Infinity;
      for (var k in open) if (open[k] < bv) { bv = open[k]; bk = k; }
      if (bk === null) break;
      delete open[bk]; closed[bk] = 1;
      var p = bk.split(','), cx = +p[0], cy = +p[1], cd = +p[2];
      if (cx === gx && cy === gy && cd === gd) { goalKey = bk; break; }
      for (var d = 0; d < 4; d++) {
        var nx = cx + DIRS[d][0], ny = cy + DIRS[d][1];
        if (nx < -2 || ny < -2 || nx > W || ny > H) continue;
        if (blocked[nx + ',' + ny]) continue;
        var nk = hk(nx, ny, d); if (closed[nk]) continue;
        var cost = gs[bk] + 1 + (usage[nx + ',' + ny] || 0) + (d !== cd ? 4 : 0);
        if (cost < (nk in gs ? gs[nk] : Infinity)) { gs[nk] = cost; came[nk] = bk; open[nk] = cost + heur(nx, ny); }
      }
    }
    if (!goalKey) return null;
    var pts = [], k2 = goalKey;
    while (k2) { var q = k2.split(','); pts.push([+q[0], +q[1]]); k2 = came[k2]; }
    return pts.reverse();
  }
  function seedBorderPenalty() {
    var u = {}, g = LAYOUT.grid;
    function add(x, y) { var k = x + ',' + y; u[k] = (u[k] || 0) + 5; }
    Object.keys(GROUPS).forEach(function (gid) {
      var r = R[gid]; if (!r) return;
      var xlo = Math.floor(r.x / g) - 1, xhi = Math.ceil((r.x + r.w) / g) + 1;
      var ylo = Math.floor(r.y / g) - 1, yhi = Math.ceil((r.y + r.h) / g) + 1;
      [r.y, r.y + r.h].forEach(function (by) { [Math.floor(by / g), Math.ceil(by / g)].forEach(function (row) { for (var x = xlo; x <= xhi; x++) add(x, row); }); });
      [r.x, r.x + r.w].forEach(function (bx) { [Math.floor(bx / g), Math.ceil(bx / g)].forEach(function (col) { for (var y = ylo; y <= yhi; y++) add(col, y); }); });
    });
    return u;
  }
  function routeEdges() {
    var blocked = buildBlocked(), usage = seedBorderPenalty(), g = LAYOUT.grid;
    EDGES.forEach(function (e) {
      var p1 = e._p1, p2 = e._p2, d1 = sideDir(p1.side), d2 = sideDir(p2.side), off = LAYOUT.clear + 10;
      var o1 = { x: p1.x + DIRS[d1][0] * off, y: p1.y + DIRS[d1][1] * off };
      var o2 = { x: p2.x + DIRS[d2][0] * off, y: p2.y + DIRS[d2][1] * off };
      var s = [Math.round(o1.x / g), Math.round(o1.y / g)], t = [Math.round(o2.x / g), Math.round(o2.y / g)];
      var cells = astar(s[0], s[1], d1, t[0], t[1], oppDir(d2), blocked, usage);
      var pts = [[p1.x, p1.y]];
      if (cells) {
        cells.forEach(function (c) { pts.push([c[0] * g, c[1] * g]); });
        cells.forEach(function (c) { usage[c[0] + ',' + c[1]] = (usage[c[0] + ',' + c[1]] || 0) + 8; });
      } else { pts.push([o1.x, o1.y], [o2.x, o2.y]); console.warn('маршрут не найден: ' + e.id); }
      pts.push([p2.x, p2.y]);
      if (d1 < 2) pts[1][1] = p1.y; else pts[1][0] = p1.x;
      var pen = pts[pts.length - 2]; if (d2 < 2) pen[1] = p2.y; else pen[0] = p2.x;
      var simp = [pts[0]];
      for (var i = 1; i < pts.length - 1; i++) {
        var pa = simp[simp.length - 1], pb = pts[i], pc = pts[i + 1];
        if ((pa[0] === pb[0] && pb[0] === pc[0]) || (pa[1] === pb[1] && pb[1] === pc[1])) continue;
        if (pa[0] === pb[0] && pa[1] === pb[1]) continue;
        simp.push(pb);
      }
      simp.push(pts[pts.length - 1]); e._pts = simp;
    });
  }
  function pathD(pts) {
    var r = 8, d = 'M ' + pts[0][0] + ' ' + pts[0][1];
    for (var i = 1; i < pts.length - 1; i++) {
      var p = pts[i], prev = pts[i - 1], next = pts[i + 1];
      var l1 = Math.hypot(p[0] - prev[0], p[1] - prev[1]) / 2, l2 = Math.hypot(next[0] - p[0], next[1] - p[1]) / 2;
      var rr = Math.min(r, l1, l2);
      var v1 = [Math.sign(p[0] - prev[0]), Math.sign(p[1] - prev[1])];
      var v2 = [Math.sign(next[0] - p[0]), Math.sign(next[1] - p[1])];
      d += ' L ' + (p[0] - v1[0] * rr) + ' ' + (p[1] - v1[1] * rr);
      d += ' Q ' + p[0] + ' ' + p[1] + ' ' + (p[0] + v2[0] * rr) + ' ' + (p[1] + v2[1] * rr);
    }
    d += ' L ' + pts[pts.length - 1][0] + ' ' + pts[pts.length - 1][1];
    return d;
  }
  function labelPos(pts) {
    var best = 0, bl = -1;
    for (var i = 0; i < pts.length - 1; i++) {
      var l = Math.abs(pts[i + 1][0] - pts[i][0]) + Math.abs(pts[i + 1][1] - pts[i][1]);
      if (l > bl) { bl = l; best = i; }
    }
    var a = pts[best], b = pts[best + 1], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    if (Math.abs(a[1] - b[1]) < 2) return { x: mx, y: my - 6, anchor: 'middle' };
    return { x: mx + 8, y: my, anchor: 'start' };
  }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  function tint(hex, a) { return 'rgba(' + parseInt(hex.slice(1, 3), 16) + ',' + parseInt(hex.slice(3, 5), 16) + ',' + parseInt(hex.slice(5, 7), 16) + ',' + a + ')'; }
  function edgeColor(e, P) { return e.kind === 'петля' ? P.loop : e.kind === 'правило' ? P.adv : P.edge; }
  function portCircles(id, P) {
    var s = '';
    ['left', 'right', 'top', 'bottom'].forEach(function (side) {
      (PORTS[id + '|' + side] || []).forEach(function (p) {
        var pt = p.out ? p.e._p1 : p.e._p2;
        s += '<circle cx="' + pt.x + '" cy="' + pt.y + '" r="4" fill="' + edgeColor(p.e, P) + '"/>';
      });
    });
    return s;
  }
  function edgeDesc(e) {
    if (e.desc) return e.desc;
    var fn = NODES[e.f] ? NODES[e.f].t : GROUPS[e.f].title;
    var tn = NODES[e.t] ? NODES[e.t].t : GROUPS[e.t].title;
    var pre = e.kind === 'петля' ? 'ПЕТЛЯ' : e.kind === 'правило' ? 'Advisory' : 'Контракт';
    return pre + ': ' + fn + ' → ' + tn + (e.label ? ' — ' + e.label : '');
  }
  // иконка копирования (Lucide copy) — встроена в объект, справа сверху, в цвет объекта
  var ICON_COPY = '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>';
  function copyIcon(ref, color, x, y) {
    return '<g class="copyi" data-copy="' + esc(ref) + '" transform="translate(' + x + ',' + y + ') scale(0.55)">' +
      '<rect x="-6" y="-6" width="34" height="34" fill="transparent"/>' +
      '<g fill="none" stroke="' + color + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ICON_COPY + '</g></g>';
  }
  function render(theme) {
    var P = PAL[theme], out = [];
    out.push('<defs>' +
      '<marker id="arr" markerWidth="6" markerHeight="4.5" refX="5" refY="2.25" orient="auto"><polygon points="0 0, 6 2.25, 0 4.5" fill="' + P.edge + '"/></marker>' +
      '<marker id="arr-loop" markerWidth="6" markerHeight="4.5" refX="5" refY="2.25" orient="auto"><polygon points="0 0, 6 2.25, 0 4.5" fill="' + P.loop + '"/></marker>' +
      '<marker id="arr-adv" markerWidth="6" markerHeight="4.5" refX="5" refY="2.25" orient="auto"><polygon points="0 0, 6 2.25, 0 4.5" fill="' + P.adv + '"/></marker>' +
      '<pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M 40 0 L 0 0 0 40" fill="none" stroke="' + P.gridline + '" stroke-width="0.5"/></pattern></defs>');
    out.push('<rect x="-4000" y="-4000" width="10000" height="10000" fill="url(#grid)"/>');
    Object.keys(GROUPS).forEach(function (gid) {
      var g = GROUPS[gid], r = R[gid], c = P.groups[g.color] || P.groups.neutral;
      out.push('<g class="node" id="' + gid + '" data-label="' + esc(g.desc || g.title) + '">' +
        '<rect x="' + r.x + '" y="' + r.y + '" width="' + r.w + '" height="' + r.h + '" rx="10" fill="' + tint(c[0], 0.05) + '" stroke="' + c[0] + '" stroke-width="1.5" stroke-dasharray="6,4"/>' +
        '<text x="' + (r.x + r.w / 2) + '" y="' + (r.y + 24) + '" fill="' + c[1] + '" font-size="10" font-weight="600" text-anchor="middle">' + esc(g.title) + '</text>' +
        copyIcon('#' + gid + ' («' + g.title + '»)', c[1], r.x + r.w - 21, r.y + 8) +
        portCircles(gid, P) + '</g>');
    });
    Object.keys(NODES).forEach(function (id) {
      var n = NODES[id], r = R[id]; if (!r) return;
      var c = P.types[n.type] || P.types.make, cx = r.x + r.w / 2, big = r.h >= 80;
      var s = '<g class="node" id="' + id + '" data-label="' + esc(n.desc || n.t) + '">' +
        '<rect x="' + r.x + '" y="' + r.y + '" width="' + r.w + '" height="' + r.h + '" rx="' + (n.type === 'stake' || n.type === 'out' || n.type === 'human' ? 8 : 6) + '" fill="' + c[0] + '" stroke="' + c[1] + '" stroke-width="' + (n.type === 'stake' || n.type === 'human' || n.bold ? 2 : 1.5) + '"/>' +
        '<text x="' + cx + '" y="' + (r.y + (big ? 28 : 25)) + '" fill="' + P.text + '" font-size="' + (n.type === 'gate' ? 9 : 10) + '" font-weight="' + (n.type === 'stake' || n.type === 'out' || n.type === 'human' ? 700 : 600) + '" text-anchor="middle">' + esc(n.t) + '</text>';
      (n.sub || []).forEach(function (line, i) {
        s += '<text x="' + cx + '" y="' + (r.y + (big ? 44 : 40) + i * 13) + '" fill="' + (i === 0 ? P.sub : P.sub2) + '" font-size="7" text-anchor="middle">' + esc(line) + '</text>';
      });
      // «кто делает» отвязан от вида работы: человек может быть на узле любого цвета.
      // who: 'человек'/'human' → человечек; type:'human' — совместимость со старыми картами.
      var hum = n.type === 'human' || n.who === 'человек' || n.who === 'human';
      var whoColor = hum ? (P.types.human ? P.types.human[1] : '#fb7185') : c[1]; // человек всегда розовый — виден на любом цвете
      // левая зона: кто делает (робот/человек) + пояснение (значок ◐/✓) сразу после него
      s += '<g transform="translate(' + (r.x + 8) + ',' + (r.y + 8) + ') scale(0.55)" fill="none" stroke="' + whoColor + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + (hum ? ICON_USER : ICON_BOT) + '</g>';
      if (n.badge) { var bcol = c[1]; s += '<g transform="translate(' + (r.x + 26) + ',' + (r.y + 9) + ') scale(0.5)" fill="none" stroke="' + bcol + '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="color:' + bcol + '">' + (n.badge === '✓' ? IC_CHECK : IC_PARTIAL) + '</g>'; }
      // правая зона: только копирование
      s += copyIcon('#' + id + ' («' + n.t + '»)', c[1], r.x + r.w - 21, r.y + 8);
      s += portCircles(id, P) + '</g>';
      out.push(s);
    });
    EDGES.forEach(function (e) {
      var col = edgeColor(e, P);
      var dash = e.kind === 'петля' ? ' stroke-dasharray="6,4"' : e.kind === 'правило' ? ' stroke-dasharray="4,3"' : '';
      var mark = e.kind === 'петля' ? 'arr-loop' : e.kind === 'правило' ? 'arr-adv' : 'arr';
      var dd = pathD(e._pts);
      var s = '<g class="edge" id="' + e.id + '" data-kind="' + e.kind + '" data-from="' + e.f + '" data-to="' + e.t + '" data-label="' + esc(edgeDesc(e)) + '">' +
        '<path d="' + dd + '" fill="none" stroke="transparent" stroke-width="16" pointer-events="stroke"/>' +
        '<path d="' + dd + '" fill="none" stroke="' + col + '" stroke-width="' + (e.kind === 'задачи' ? 1.2 : 1.5) + '"' + dash + ' marker-end="url(#' + mark + ')" pointer-events="none"/>';
      var lp = labelPos(e._pts);
      if (e.label) { s += '<text x="' + lp.x + '" y="' + lp.y + '" fill="' + col + '" font-size="7" text-anchor="' + lp.anchor + '">' + esc(e.label) + '</text>'; }
      // иконка копирования — справа от подписи контракта (ширину текста прикидываем по длине)
      var lw = e.label ? e.label.length * 3.8 : 0;
      var ix = lp.anchor === 'start' ? lp.x + lw : lp.anchor === 'end' ? lp.x : lp.x + lw / 2;
      s += copyIcon('#' + e.id + ' («' + (e.label || kindLabel(e.kind)) + '»)', col, ix + 7, lp.y - 8);
      out.push(s + '</g>');
    });
    document.querySelector('#canvas svg').innerHTML = out.join('\n');
  }

  // ---- сигнатура данных карты (для авто-обновления без перезагрузки) ----
  function dataSig() { try { return JSON.stringify([NODES, GROUPS, EDGES, COLUMNS]); } catch (e) { return ''; } }
  var lastSig = dataSig(); // снимок ДО раскладки/правок = сырые данные файла (с ними сравниваем фоновый кадр)

  // ---- применить сохранённые в браузере правки описаний ----
  function applyOverlay() {
    try {
      var _ov = JSON.parse(localStorage.getItem('edits-' + SKEY) || '{}');
      Object.keys(_ov).forEach(function (id) { var o = NODES[id] || GROUPS[id] || findEdge(id); if (o) o.desc = _ov[id]; });
    } catch (e) {}
  }
  applyOverlay();

  // ---- сборка ----
  layout(); planPorts(); routeEdges();

  var THEME = location.hash === '#light' ? 'light' : (location.hash === '#dark' ? 'dark' : (localStorage.getItem('theme') || 'dark'));
  var themeBtn = document.getElementById('theme');
  function applyTheme(th) {
    THEME = th; document.documentElement.setAttribute('data-theme', th);
    render(th); themeBtn.innerHTML = th === 'light' ? svgIco(IC_MOON, 13) : svgIco(IC_SUN, 13);
    localStorage.setItem('theme', th); checkOverflow();
  }
  themeBtn.onclick = function () { applyTheme(THEME === 'light' ? 'dark' : 'light'); };

  function checkOverflow() {
    document.querySelectorAll('g.node').forEach(function (g) {
      if (GROUPS[g.id]) return;
      var r = g.querySelector('rect'); if (!r) return;
      var rx = parseFloat(r.getAttribute('x')), rw = parseFloat(r.getAttribute('width')), bad = false;
      g.querySelectorAll('text').forEach(function (t) {
        var b = t.getBBox();
        if (b.x < rx - 1 || b.x + b.width > rx + rw + 1) bad = true;
      });
      if (bad) { r.setAttribute('stroke', '#ef4444'); r.setAttribute('stroke-dasharray', '3,3'); console.warn('переполнение текста: #' + g.id); }
    });
  }

  var btn = document.getElementById('auto');
  // авто-обновление: если пользователь уже переключал на этой карте — помним его выбор;
  // иначе берём умолчание из CONFIG (autoreload:false у готовых карт, чтобы не моргали перерисовкой)
  var _autoPref = localStorage.getItem(KAUTO);
  var on = _autoPref !== null ? _autoPref !== 'off' : (CFG.autoreload !== false);
  function renderAuto() { btn.classList.toggle('on', on); }
  btn.onclick = function () { on = !on; localStorage.setItem(KAUTO, on ? 'on' : 'off'); renderAuto(); };
  renderAuto();
  function stamp(t) { document.getElementById('stamp').textContent = t + ' ' + new Date().toLocaleTimeString(); }
  stamp('открыто');
  var lastTouch = 0;
  window.addEventListener('beforeunload', function () { try { localStorage.setItem(KVB, JSON.stringify(vbT)); } catch (e) {} });
  // Авто-обновление БЕЗ перезагрузки страницы (без моргания): невидимый кадр заново читает
  // файл карты с диска, мы берём из него свежие данные и перерисовываем схему на месте —
  // как при смене темы. Зум и позиция не трогаются. Через file:// работает, т.к. читаем
  // содержимое кадра напрямую (это не fetch). Если браузер всё же блокирует — откат к reload.
  var bgBusy = false;
  function bgReload() {
    if (bgBusy) return; bgBusy = true;
    var f = document.createElement('iframe');
    f.setAttribute('aria-hidden', 'true');
    f.style.cssText = 'position:fixed;left:-99999px;top:0;width:' + Math.max(1000, window.innerWidth) + 'px;height:' + Math.max(700, window.innerHeight) + 'px;border:0;visibility:hidden';
    var base = location.href.split('#')[0].split('?')[0];
    // http кэширует одинаковый URL — обходим меткой; file:// читает диск заново, query там не нужен (и рискован)
    var q = /^https?:/.test(location.protocol) ? '?cb=' + Date.now() : '';
    f.src = base + q + '#bg';
    function cleanup() { if (f.parentNode) f.parentNode.removeChild(f); bgBusy = false; }
    f.onerror = cleanup;
    f.onload = function () {
      var W;
      try { W = f.contentWindow; if (!W || !W.NODES) throw 0; }
      catch (err) { cleanup(); location.reload(); return; } // file:// заблокировал доступ к кадру → старое поведение
      try {
        var fN = JSON.parse(JSON.stringify(W.NODES)), fG = JSON.parse(JSON.stringify(W.GROUPS)),
            fE = JSON.parse(JSON.stringify(W.EDGES)), fC = JSON.parse(JSON.stringify(W.COLUMNS)),
            fL = W.LAYOUT ? JSON.parse(JSON.stringify(W.LAYOUT)) : LAYOUT;
        var sig = JSON.stringify([fN, fG, fE, fC]);
        if (sig !== lastSig) {
          lastSig = sig;
          NODES = fN; GROUPS = fG; EDGES = fE; COLUMNS = fC; LAYOUT = fL;
          applyOverlay();
          layout(); planPorts(); routeEdges();
          DEF = [-30, -30, CANVAS.w + 60, CANVAS.h + 60];
          render(THEME); checkOverflow();
          stamp('обновлено');
        }
      } catch (err2) { /* битые данные в файле — просто ждём следующий тик */ }
      cleanup();
    };
    document.body.appendChild(f);
  }
  var autoReloadTimer = setInterval(function () {
    if (on && !document.hidden && !panning && Date.now() - lastTouch > 1500 && !drawer.classList.contains('open') && !focusId) bgReload();
  }, 5000);

  var toast = document.getElementById('toast'), toastTimer = null;
  function showToast(t) { toast.textContent = t; toast.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(function () { toast.classList.remove('show'); }, 1800); }

  // ---- «Скачать карту»: собрать один автономный HTML-файл (карта + движок инлайн) ----
  // fetch/XHR к соседнему engine.js не работают при открытии карты как file:// (браузер
  // блокирует чтение локальных файлов), поэтому движок берём не из сети, а из ENGINE_SOURCE —
  // его текст встроен в этот файл заранее (см. ENGINE_SOURCE выше).
  function buildStandaloneHTML() {
    var headHTML = document.head.outerHTML;
    var scripts = Array.prototype.slice.call(document.body.querySelectorAll('script'));
    var inlineScripts = scripts.filter(function (s) { return !s.getAttribute('src'); });
    var extScript = scripts.filter(function (s) { return s.getAttribute('src'); })[0];
    var bodyInner = '<!-- Автономная копия карты: данные + движок встроены, engine.js рядом не нужен. -->\n';
    inlineScripts.forEach(function (s) { bodyInner += '<script>' + s.textContent + '</' + 'script>\n'; });
    if (extScript) {
      var embedded = (typeof ENGINE_SOURCE === 'string' && ENGINE_SOURCE.indexOf('%%ENGINE_SOURCE') !== 0) ? ENGINE_SOURCE : null;
      if (embedded) bodyInner += '<script>' + embedded + '</' + 'script>\n';
      else bodyInner += '<script src="' + extScript.getAttribute('src') + '"></' + 'script>\n' + '<!-- ВНИМАНИЕ: движок не удалось встроить (ENGINE_SOURCE пуст) — файлу нужен соседний engine.js -->\n';
    }
    return '<!DOCTYPE html>\n<html lang="ru">\n' + headHTML + '\n<body>\n' + bodyInner + '</body>\n</html>\n';
  }
  var downloadBtn = document.getElementById('download');
  if (downloadBtn) downloadBtn.onclick = function () {
    try {
      var html = buildStandaloneHTML();
      var blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var safeTitle = (CFG.title || 'Карта узлов').replace(/[\\/:*?"<>|]/g, '-');
      var a = document.createElement('a');
      a.href = url; a.download = 'Карта — ' + safeTitle + '.html';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      showToast('сохранено: ' + a.download);
    } catch (e) {
      console.error(e); showToast('не удалось сохранить: ' + e.message);
    }
  };

  // ---- «Загрузить»: студент выбирает ранее скачанный автономный HTML-файл карты,
  // он сохраняется в localStorage[IMPORT_KEY] и появляется в переключалке карт (⇪ ...).
  // Открытие такой карты — НЕ через Blob-URL: в file:// контексте документ, открытый
  // по blob:-адресу, получает «пустое» (opaque) происхождение и теряет доступ к localStorage
  // (движок карты падает при первом же обращении к нему). Вместо этого перезаписываем текущий
  // документ через document.open/write/close — адрес и происхождение не меняются, localStorage
  // работает как обычно. Перед этим глушим таймер авто-обновления текущей страницы, иначе он
  // через несколько секунд перезагрузит исходный файл поверх только что открытой карты.
  function navSelectChange() {
    var v = this.value; if (!v) return;
    if (v.indexOf('import:') === 0) {
      var id = v.slice('import:'.length);
      var list = readImportedMaps();
      var item = list.filter(function (m) { return m.id === id; })[0];
      if (!item) { showToast('карта не найдена в списке загруженных'); return; }
      try {
        try { clearInterval(autoReloadTimer); } catch (e2) {}
        document.open();
        document.write(item.html);
        document.close();
      } catch (e) {
        console.error(e); showToast('не удалось открыть загруженную карту: ' + e.message);
      }
    } else {
      location.href = v;
    }
  }
  var navSel0 = document.getElementById('nav');
  if (navSel0) navSel0.addEventListener('change', navSelectChange);

  function extractMapLabel(htmlText, fallbackName) {
    var mt = htmlText.match(/<title>([^<]*)<\/title>/i);
    if (mt && mt[1].trim()) return mt[1].trim();
    var mc = htmlText.match(/CONFIG\s*=\s*\{[\s\S]{0,400}?title\s*:\s*(['"])([^'"]+)\1/);
    if (mc && mc[2].trim()) return mc[2].trim();
    return fallbackName.replace(/\.html?$/i, '');
  }
  function addImportedOptionToSelect(id, label) {
    var bar = document.getElementById('bar');
    var sel = document.getElementById('nav');
    if (!sel) {
      sel = document.createElement('select'); sel.id = 'nav';
      sel.addEventListener('change', navSelectChange);
      bar.insertBefore(sel, bar.firstChild);
    }
    var grp = sel.querySelector('optgroup[data-imported="1"]');
    if (!grp) { grp = document.createElement('optgroup'); grp.label = 'Загруженные'; grp.setAttribute('data-imported', '1'); sel.appendChild(grp); }
    var opt = document.createElement('option'); opt.value = 'import:' + id; opt.textContent = '⇪ ' + label; grp.appendChild(opt);
  }
  var uploadBtn = document.getElementById('upload'), uploadInput = document.getElementById('uploadInput');
  if (uploadBtn && uploadInput) {
    uploadBtn.onclick = function () { uploadInput.click(); };
    uploadInput.onchange = function () {
      var file = this.files && this.files[0];
      uploadInput.value = '';
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var htmlText = String(reader.result);
          var label = extractMapLabel(htmlText, file.name);
          var list = readImportedMaps();
          var id = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
          list.push({ id: id, label: label, html: htmlText, addedAt: new Date().toISOString() });
          localStorage.setItem(IMPORT_KEY, JSON.stringify(list));
          addImportedOptionToSelect(id, label);
          showToast('загружено: ' + label);
        } catch (e) {
          console.error(e); showToast('не удалось загрузить: ' + e.message);
        }
      };
      reader.onerror = function () { showToast('ошибка чтения файла'); };
      reader.readAsText(file);
    };
  }
  var clearImportedBtn = document.getElementById('clearImported');
  if (clearImportedBtn) clearImportedBtn.onclick = function () {
    var list = readImportedMaps();
    if (!list.length) { showToast('список загруженных карт пуст'); return; }
    try { localStorage.removeItem(IMPORT_KEY); } catch (e) {}
    var sel = document.getElementById('nav');
    if (sel) { var grp = sel.querySelector('optgroup[data-imported="1"]'); if (grp) grp.remove(); }
    showToast('список загруженных карт очищен');
  };

  function legacyCopy(t) {
    var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {} ta.remove(); return Promise.resolve();
  }
  function copyText(t) {
    try { if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).catch(function () { return legacyCopy(t); }); } catch (e) {}
    return legacyCopy(t); // file:// не защищённый контекст — запасной способ
  }
  // ---- мини-Markdown → HTML (без внешних библиотек) ----
  function mdToHtml(src) {
    if (!src) return '<p class="dempty">Описание пока не заполнено.</p>';
    function inl(t) {
      t = String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      t = t.replace(/`([^`]+)`/g, '<code>$1</code>');
      t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      t = t.replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>');
      t = t.replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
      return t;
    }
    var lines = String(src).replace(/\r/g, '').split('\n'), html = '', list = null;
    function close() { if (list) { html += '</' + list + '>'; list = null; } }
    lines.forEach(function (ln) {
      var h = ln.match(/^(#{1,4})\s*(\S.*)$/), ul = ln.match(/^\s*[-*]\s+(.*)$/), ol = ln.match(/^\s*\d+[.)]\s+(.*)$/);
      if (h) { close(); var lv = Math.min(h[1].length, 4); html += '<h' + lv + '>' + inl(h[2]) + '</h' + lv + '>'; }
      else if (ul) { if (list !== 'ul') { close(); html += '<ul>'; list = 'ul'; } html += '<li>' + inl(ul[1]) + '</li>'; }
      else if (ol) { if (list !== 'ol') { close(); html += '<ol>'; list = 'ol'; } html += '<li>' + inl(ol[1]) + '</li>'; }
      else if (ln.trim() === '') { close(); }
      else { close(); html += '<p>' + inl(ln) + '</p>'; }
    });
    close();
    return html;
  }
  function typeLabel(t) { return { human:'человек', make:'производит артефакт', synth:'синтез', lead:'лид / оркестратор', gate:'ревью / гейт', out:'выход', stake:'источник' }[t] || t; }
  function kindLabel(k) { return { 'артефакт':'контракт', 'задачи':'задача', 'правило':'advisory-правило', 'петля':'петля (возврат)' }[k] || k; }
  function nameOf(id) { return NODES[id] ? NODES[id].t : (GROUPS[id] ? GROUPS[id].title : id); }

  // ---- дровер ----
  var drawer = document.getElementById('drawer'),
      dtitle = document.getElementById('dtitle'), dmeta = document.getElementById('dmeta'), dbody = document.getElementById('dbody');
  var drawerRef = null, curId = null, curRaw = '';
  function drawerTarget(id) { return NODES[id] || GROUPS[id] || findEdge(id); }
  function renderBody() { dbody.classList.remove('editing'); dbody.innerHTML = mdToHtml(curRaw); }
  function openDrawer(g) {
    var id = g.id, title = '', meta = '';
    curId = id;
    if (NODES[id]) { var n = NODES[id]; title = n.t; curRaw = n.desc || ''; var who = (n.type === 'human' || n.who === 'человек' || n.who === 'human') ? ' · человек' : (n.who === 'агент' || n.who === 'agent' ? ' · агент' : ''); meta = typeLabel(n.type) + who + (n.badge ? (n.badge === '✓' ? ' · подтверждено практикой' : ' · частично / гипотеза') : ''); }
    else if (GROUPS[id]) { var gr = GROUPS[id]; title = gr.title; curRaw = gr.desc || ''; meta = 'отдел'; }
    else { var e = findEdge(id);
      if (e) { title = e.label || kindLabel(e.kind); curRaw = e.desc || edgeDesc(e); meta = kindLabel(e.kind) + ' · ' + nameOf(e.f) + ' → ' + nameOf(e.t); } }
    drawerRef = '#' + id + ' («' + g.dataset.label + '»)';
    dtitle.textContent = title; dmeta.textContent = meta; renderBody();
    drawer.classList.add('open');
    try { sessionStorage.setItem(KDRAWER, id); } catch (e) {}
  }
  function closeDrawer() { drawer.classList.remove('open'); try { sessionStorage.removeItem(KDRAWER); } catch (e) {} }
  function saveEdit(id, val) {
    var o = drawerTarget(id); if (!o) return;
    o.desc = val;
    try { var m = JSON.parse(localStorage.getItem('edits-' + SKEY) || '{}'); m[id] = val; localStorage.setItem('edits-' + SKEY, JSON.stringify(m)); } catch (e2) {}
    render(THEME); // обновить data-label на карте (текст в узлах не меняется от desc)
  }
  function startEdit() {
    if (!curId) return;
    dbody.classList.add('editing');
    var ta = document.createElement('textarea'); ta.className = 'dedit-area'; ta.value = curRaw;
    var foot = document.createElement('div'); foot.className = 'dfoot';
    foot.innerHTML = '<div class="dhint">Markdown: # заголовок, - список, **жирный**. Правки сохраняются в браузере.</div>' +
      '<div class="derow"><button class="dbtn2" id="dsave">Применить</button><button class="dbtn2 sec" id="dcancel">Отмена</button></div>';
    dbody.innerHTML = ''; dbody.appendChild(ta); dbody.appendChild(foot); ta.focus();
    document.getElementById('dsave').onclick = function () { curRaw = ta.value; saveEdit(curId, curRaw); renderBody(); };
    document.getElementById('dcancel').onclick = renderBody;
  }
  document.getElementById('dclose').onclick = closeDrawer;
  document.getElementById('dedit').onclick = startEdit;
  document.getElementById('dcopy').onclick = function () { if (drawerRef) copyText(drawerRef).then(function () { showToast('скопировано: ' + drawerRef); }); };
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDrawer(); });

  // клик: по иконке копирования — копируем; иначе открываем дровер
  document.getElementById('canvas').addEventListener('click', function (e) {
    if (moved) return;
    var ci = e.target.closest('.copyi');
    if (ci) { var ref = ci.getAttribute('data-copy'); copyText(ref).then(function () { showToast('скопировано: ' + ref); }); return; }
    var g = e.target.closest('g.node, g.edge');
    if (!g || !g.id) { closeDrawer(); return; }
    openDrawer(g);
  });

  var svg = document.querySelector('#canvas svg');
  var DEF = [-30, -30, CANVAS.w + 60, CANVAS.h + 60];
  var vb = DEF.slice();
  try { var saved = JSON.parse(localStorage.getItem(KVB)); if (saved && saved.length === 4) vb = saved; } catch (e) {}
  var vbT = vb.slice();
  function draw() { svg.setAttribute('viewBox', vb.join(' ')); }
  draw();
  var animating = false;
  function animate() {
    if (animating) return; animating = true;
    (function tick() {
      var done = true;
      for (var i = 0; i < 4; i++) {
        var d = vbT[i] - vb[i];
        if (Math.abs(d) > vbT[2] * 0.0005) { vb[i] += d * 0.18; done = false; } else vb[i] = vbT[i];
      }
      draw();
      if (!done) requestAnimationFrame(tick);
      else { animating = false; localStorage.setItem(KVB, JSON.stringify(vb)); }
    })();
  }
  function viewM() {
    var r = svg.getBoundingClientRect(), scale = Math.min(r.width / vbT[2], r.height / vbT[3]);
    return { r: r, scale: scale, ox: (r.width - vbT[2] * scale) / 2, oy: (r.height - vbT[3] * scale) / 2 };
  }
  svg.addEventListener('wheel', function (e) {
    e.preventDefault(); lastTouch = Date.now();
    var v = viewM();
    if (e.metaKey || e.ctrlKey) {
      var k = Math.exp(Math.max(-40, Math.min(40, e.deltaY)) * 0.0035);
      if (vbT[2] * k < 150 || vbT[2] * k > 10000) return;
      var mx = vbT[0] + (e.clientX - v.r.left - v.ox) / v.scale;
      var my = vbT[1] + (e.clientY - v.r.top - v.oy) / v.scale;
      vbT = [mx - (mx - vbT[0]) * k, my - (my - vbT[1]) * k, vbT[2] * k, vbT[3] * k];
    } else { vbT[0] += e.deltaX / v.scale; vbT[1] += e.deltaY / v.scale; }
    animate();
  }, { passive: false });
  var panning = false, moved = false, px = 0, py = 0;
  svg.addEventListener('mousedown', function (e) { lastTouch = Date.now(); panning = true; moved = false; px = e.clientX; py = e.clientY; svg.classList.add('panning'); });
  window.addEventListener('mousemove', function (e) {
    if (!panning) return; lastTouch = Date.now();
    if (Math.abs(e.clientX - px) + Math.abs(e.clientY - py) > 3) moved = true;
    var v = viewM();
    vbT[0] -= (e.clientX - px) / v.scale; vbT[1] -= (e.clientY - py) / v.scale;
    vb[0] = vbT[0]; vb[1] = vbT[1]; px = e.clientX; py = e.clientY; draw();
  });
  window.addEventListener('mouseup', function () { if (panning) localStorage.setItem(KVB, JSON.stringify(vbT)); panning = false; svg.classList.remove('panning'); });
  document.getElementById('reset').onclick = function () { vbT = DEF.slice(); animate(); };

  // hover-фокус
  function groupMembers(gid) { var g = GROUPS[gid], m = []; if (g.lead) m.push(g.lead); g.rows.forEach(function (row) { row.forEach(function (id) { m.push(id); }); }); return m; }
  function findEdge(id) { for (var i = 0; i < EDGES.length; i++) if (EDGES[i].id === id) return EDGES[i]; return null; }
  var focusId = null;
  function applyFocus(id) {
    focusId = id;
    var isNodeFocus = !!(NODES[id] || GROUPS[id]);
    var keepN = {}, keepE = {};
    if (GROUPS[id]) { keepN[id] = 1; groupMembers(id).forEach(function (m) { keepN[m] = 1; }); }
    else if (NODES[id]) { keepN[id] = 1; }
    else { var e = findEdge(id); if (e) { keepE[e.id] = 1; keepN[e.f] = 1; keepN[e.t] = 1; } } // контракт: только его два узла
    var newKeepN = {};
    document.querySelectorAll('g.edge').forEach(function (ed) {
      var f = ed.getAttribute('data-from'), t = ed.getAttribute('data-to');
      var on = keepE[ed.id] || (isNodeFocus && (keepN[f] || keepN[t]));
      if (on) { ed.classList.remove('dimmed'); newKeepN[f] = 1; newKeepN[t] = 1; } else ed.classList.add('dimmed');
    });
    for (var kk in newKeepN) keepN[kk] = 1;
    document.querySelectorAll('g.node').forEach(function (nd) { nd.classList.toggle('dimmed', !keepN[nd.id]); });
    sessionStorage.setItem(KHOVER, id);
  }
  function clearFocus() { focusId = null; sessionStorage.removeItem(KHOVER); document.querySelectorAll('.dimmed').forEach(function (x) { x.classList.remove('dimmed'); }); }
  svg.addEventListener('mouseover', function (e) {
    var g = e.target.closest('g.node, g.edge');
    if (g && g.id && g.id !== focusId) applyFocus(g.id);
  });
  svg.addEventListener('mouseout', function (e) {
    var g = e.target.closest('g.node, g.edge'), rt = e.relatedTarget;
    if (g && !(rt && rt.closest && rt.closest('g.node, g.edge'))) clearFocus();
  });
  svg.addEventListener('mousemove', function (e) { if (focusId && !e.target.closest('g.node, g.edge')) clearFocus(); });

  applyTheme(THEME);

  // легенда всегда под заголовком
  (function () {
    var hdr = document.querySelector('.header'), lg = document.getElementById('legend');
    function place() { if (hdr && lg) lg.style.top = (hdr.offsetTop + hdr.offsetHeight + 12) + 'px'; }
    place(); window.addEventListener('resize', place);
  })();
  // сворачиваемая легенда
  (function () {
    var lg = document.getElementById('legend'), tg = lg && lg.querySelector('.lg-toggle');
    if (localStorage.getItem('legend-collapsed') === '1') lg.classList.add('collapsed');
    if (tg) tg.onclick = function () {
      lg.classList.toggle('collapsed');
      localStorage.setItem('legend-collapsed', lg.classList.contains('collapsed') ? '1' : '0');
      window.dispatchEvent(new Event('resize'));
    };
  })();
  // восстановить ховер после авто-обновления
  var savedFocus = sessionStorage.getItem(KHOVER);
  if (savedFocus && (NODES[savedFocus] || GROUPS[savedFocus] || findEdge(savedFocus))) applyFocus(savedFocus);
  // восстановить открытый дровер после авто-обновления
  var savedDrawer = sessionStorage.getItem(KDRAWER);
  if (savedDrawer) { var dg = document.getElementById(savedDrawer); if (dg) openDrawer(dg); }
})();
