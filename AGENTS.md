# Maple Classic Idle 개발 지침

- 사용자의 목표: 첫 캐릭터는 달팽이에 여러 번 공격해야 하지만 성장 속도 자체는 늦추지 않는다. 일반적인 능동적 플레이에서 첫 환생은 30분 이내. EASY/NORMAL/HARD와 최초 보상이 환생 후에도 의미 있어야 한다.
- v0.6은 사용자의 명시적인 초기화 요청에 따라 v2 localStorage 키를 사용한다. v1 원본은 절대 삭제하지 않는다. v0.6~v0.7 내의 세이브, 개별 강화품, 표창, 계승, 영구 보상 기록은 이후 업데이트에서 호환성을 유지한다. 가상 채팅/랭킹은 실제 온라인 이용자가 아님을 항상 명시한다. 확률 순위는 이론적 분포를 표시하고 실측 이용자 순위인 것처럼 표현하지 않는다.
- 작은 화면을 우선 고려하고, 320px에서도 UI가 겹치거나 가로 스크롤이 생기지 않는지 검증한다.
- 소스는 src/ 아래를 수정한다. 기존 index.html의 리소스 번들을 이용하여 오프라인에서 재빌드하며, 외부 리소스를 다시 내려받지 않는다.
- 변경 전에 README와 관련 테스트를 읽고, 완료 후 다음을 실행한다:
  - `python3 scripts/build-standalone.py`
  - `python3 scripts/build-standalone.py --check`
  - `node --check src/game-engine.js`, `node --test tests/*.test.js`
  - `python3 tests/smoke.py`, `python3 tests/v05.py`, `python3 tests/v06.py`, `python3 tests/v07.py`
  - 성장 밸런스 변경 시 `python3 tests/pace.py`, `python3 tests/longrun.py`
- 테스트 실패는 수정하거나 실패 원인을 명확히 기록한다. 실제 기기에서 검증하지 않은 항목은 구분한다. GitHub 배포는 테스트 통과 후 사용자 요청에 따라 수행한다.
