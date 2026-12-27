# week-04 · 로블록스 격투 게임

플레이어끼리 싸우는 간단한 격투 게임. 로블록스 스튜디오용.

## 실행하기

1. `FightGame.rbxlx` 파일을 내 컴퓨터에 둔다.
2. 더블클릭한다. (또는 스튜디오에서 **File → Open from File**)
3. **Play(F5)** 를 누른다.

편집 화면은 비어 있는 게 정상이다. 경기장은 Play 를 누르면 만들어진다.

## 조작

| 키 | 동작 |
| --- | --- |
| 마우스 왼쪽 (꾹 눌러도 됨) | 4연속 공격: 잽 → 스트레이트 → 훅 → 발차기 |
| Q | 돌진 펀치 (6초) |
| E | 올려치기, 상대를 띄움 (8초) |
| R | 땅울림, 주변 전체 (14초) |

화면 아래 단추를 눌러도 된다(휴대폰용).

## 둘이서 싸워 보기

스튜디오 위쪽 **Test** 탭에서 **Clients and Servers** 를 **2 Players** 로 하고 **Start** 를 누르면
창이 두 개 떠서 혼자서도 대결을 시험할 수 있다.

친구와 하려면 **File → Publish to Roblox** 로 올린 뒤 게임 설정에서 공개해야 한다.

## 숫자 바꾸기

`ReplicatedStorage → FightShared` 에서 체력, 데미지, 대기시간, 연습 인형 수를 바꾼다.

## 이미 만든 맵에 넣기

`src` 폴더의 코드를 아래 자리에 만들어 붙여 넣는다. 이름이 똑같아야 한다.

| 파일 | 만들 곳 | 종류 |
| --- | --- | --- |
| `FightShared.luau` | ReplicatedStorage | ModuleScript |
| `FightPoses.luau` | ReplicatedStorage | ModuleScript |
| `FightServer.luau` | ServerScriptService | Script |
| `FightClient.luau` | StarterPlayer → StarterPlayerScripts | LocalScript |

이 경우에도 경기장(바닥과 벽)이 가운데(0, 0, 0)에 생기므로, 필요 없으면
`FightServer` 의 "경기장" 부분을 지운다.

## 코드를 고친 뒤

`python build.py` 를 실행하면 `FightGame.rbxlx` 를 다시 만든다.

## 안 될 때

- 빨간 오류가 나면 **View → Output** 창의 글을 그대로 복사해서 물어본다.
- 맞아도 팔다리가 안 움직이면 Explorer 에서 **Workspace** 를 누르고 `UseFixedSimulation` 이 켜져 있으면 끈다.
