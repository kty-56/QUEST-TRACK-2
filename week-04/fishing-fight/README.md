# 맞짱 낚시터

해 질 녘 낚시터 부두에서 몰려오는 상대와 겨루는 로블록스 격투 게임이야. 낚시는 안 하고 싸움만 해.

`src` 는 스튜디오에 있는 코드의 백업이야. 맵과 모델은 로블록스에 저장한 플레이스 안에 있어서, 이 폴더만으로는 게임이 열리지 않아.

## 조작 (PC)

| 키 | 하는 일 |
|---|---|
| WASD · Space | 움직이기 · 점프 |
| 클릭 | 연속 공격 (점프 중에는 내려찍기) |
| Shift | 구르기 |
| F | 막기. 맞기 직전에 누르면 받아치기, 그다음 클릭은 섬광 반격 |
| F + 클릭 | 철산고 |
| Q E R Z X C V B | 기술 여덟 가지 |
| 1 2 3 4 | 특별 스킬: 용오름, 천둥 심판, 분신 난무, 각성 |
| G | 필살기 우주 종말권 (게이지 100%) |
| T | 기술표 |

휴대폰에서는 화면 오른쪽 단추를 눌러.

## 코드 자리

- `BrawlServer.server` → ServerScriptService
- `BrawlClient.client` → StarterPlayer.StarterPlayerScripts
- 나머지 → ReplicatedStorage.Brawl
