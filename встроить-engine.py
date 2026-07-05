#!/usr/bin/env python3
"""
Встраивает актуальный текст engine.js в него самого (переменная ENGINE_SOURCE),
чтобы кнопка «Скачать карту» могла собрать автономный HTML без запроса
к соседнему engine.js (это не работает при открытии карты как file://).

Запускать после КАЖДОГО изменения engine.js:
    python3 "встроить-engine.py"
"""
import json
import re
import sys
from pathlib import Path

ENGINE = Path(__file__).parent / "engine.js"
MARK_RE = re.compile(r'var ENGINE_SOURCE = "(?:[^"\\]|\\.)*";')

def main():
    src = ENGINE.read_text(encoding="utf-8")
    if not MARK_RE.search(src):
        print("Не найдена строка 'var ENGINE_SOURCE = \"...\";' — проверь файл.", file=sys.stderr)
        sys.exit(1)
    # временно обнуляем плейсхолдер, чтобы embedded-копия была «чистой» (без старого снапшота внутри себя)
    reset_src = MARK_RE.sub(lambda m: 'var ENGINE_SOURCE = "";', src, count=1)
    replacement = 'var ENGINE_SOURCE = ' + json.dumps(reset_src) + ';'
    new_src = MARK_RE.sub(lambda m: replacement, src, count=1)
    ENGINE.write_text(new_src, encoding="utf-8")
    print("engine.js обновлён: ENGINE_SOURCE встроен ({} символов).".format(len(reset_src)))

if __name__ == "__main__":
    main()
