# BiS 순위 수집 방법

1. https://wowf.io/ko/bis/{직업}/{특성} 페이지의 "부위별 순위"를 특성별로 가져온다 (로컬 접속은 502라 웹 조회 도구로 읽음).
2. `collector/bis/lists/{classId}.txt`에 `SPEC 특성이름` 줄 + `부위: 아이템1 | 아이템2 | …` 형식으로 저장한다 (예: `8.txt` 마법사).
3. `node collector/bis/build-bis.mjs ADDON/ForeverLevelingBiS-v1.10.1-forever/ForeverLevelingBiS/Data collector/bis/lists/{classId}.txt public/data/bis/{classId}.json {classId}` 실행 → 한국어 이름을 아이템 ID로 변환한다.
4. 매칭 실패한 이름은 Blizzard 아이템 검색 API(`/data/wow/search/item?name.ko_KR=`)로 ID를 찾아 스크립트의 `MANUAL`에 추가하고, 같은 이름은 직업 제한(classMask)으로 구분한다.
5. 특성 이름은 Blizzard 특성 트리 이름(화염·비전·냉기 등)과 같아야 사이트에서 주특성/부특성 순위가 표시된다.
6. 전 직업 수집 완료 (2026-12-06): 1 전사, 2 성기사, 3 사냥꾼, 4 도적, 5 사제, 7 주술사, 8 마법사, 9 흑마법사, 11 드루이드.
   - `성물:` 부위 → `RELIC` 키 (inventoryType 28). 원거리(RANGED)에서는 28을 뺐다.
   - 드루이드 feral-dps → `야성`, feral-tank → `야성(곰)` (특성 트리가 같아 사이트 기본 표시는 `야성`만).
   - 미매칭 0개. 애드온 이름표에 없는 이름은 wowf.io 검색 API `https://wowf.io/api/search?q=이름` (JSON rows[].id, 웹 조회 도구로 읽음)으로 ID를 찾아 `MANUAL`에 넣는다.
   - 같은 이름의 다른 아이템은 목록에 `이름#ID`로 직접 지정 (예: 11.txt 야성(곰) `야성의 우상#23198` = Idol of Brutality, 야성 딜은 22397 Idol of Ferocity).
