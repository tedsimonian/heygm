<p align="center">
  <img src="../../website/src/look/art/gm.png" alt="픽셀로 된 웃는 얼굴에 위에는 노란 카트리지가 꽂힌 빨간 휴대용 게임기" width="260">
</p>

<h1 align="center">HeyGM</h1>

<h3 align="center">책상 위의 게임 스튜디오.</h3>

<p align="center">
  <a href="https://buymeacoffee.com/tedsimonian"><img alt="커피 한 잔 사 주기" height="40" src="https://img.shields.io/badge/Buy%20me%20a%20coffee-FFDD00?style=for-the-badge&logo=buymeacoffee&logoColor=black"></a>
</p>

<p align="center">
  <a href="https://github.com/tedsimonian/heygm/actions/workflows/checks.yml"><img alt="Build" src="https://img.shields.io/github/actions/workflow/status/tedsimonian/heygm/checks.yml?branch=main&style=flat-square&label=build"></a>
  <a href="https://github.com/tedsimonian/heygm/commits/main"><img alt="Version" src="https://img.shields.io/github/package-json/v/tedsimonian/heygm?style=flat-square&label=version"></a>
  <img alt="Download: coming soon" src="https://img.shields.io/badge/download-coming%20soon-f2b134?style=flat-square">
  <a href="../../LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue?style=flat-square"></a>
</p>

<p align="center">
  <a href="../../README.md" lang="en">English</a> ·
  <a href="zh-Hans.md" lang="zh-Hans">简体中文</a> ·
  <a href="zh-Hant.md" lang="zh-Hant">繁體中文</a> ·
  <a href="ja.md" lang="ja">日本語</a> ·
  <b>한국어</b> ·
  <a href="es.md" lang="es">Español</a> ·
  <a href="fr.md" lang="fr">Français</a> ·
  <a href="de.md" lang="de">Deutsch</a> ·
  <a href="pt-BR.md" lang="pt-BR">Português (Brasil)</a> ·
  <a href="vi.md" lang="vi">Tiếng Việt</a> ·
  <a href="ru.md" lang="ru">Русский</a> ·
  <a href="pl.md" lang="pl">Polski</a> ·
  <a href="cs.md" lang="cs">Čeština</a> ·
  <a href="ar.md" lang="ar">العربية</a>
</p>

<p align="center">
  <a href="https://heygm.dev/ko">웹사이트</a> ·
  <a href="https://heygm.dev/ko/start/what-it-is/">문서</a> ·
  <a href="https://heygm.dev/ko/learn/">레슨</a> ·
  <a href="#contribute">기여하기</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="../../website/src/look/app/studio-light.webp">
    <img src="../../website/src/look/app/studio-dark.webp" alt="HeyGM의 스튜디오. 회로 기판 한가운데에 빨간 게임기가 있고, 그 둘레에서 도우미들이 카트리지로 일하고 있어요" width="820">
  </picture>
</p>

HeyGM은 무료 오픈 소스 데스크톱 앱이에요. 게임을 만드는 일 하나만을 위해 지은 에이전트 하네스이자 소프트웨어 공장이죠. 아이디어와 이미 쓰는 AI 구독을 가져오면, AI 에이전트 팀이 첫 스케치부터 출시 날까지 함께 게임을 디자인하고, 만들고, 테스트해요.

**Windows, Mac, Linux용 다운로드가 곧 열려요.** 저장소에 별을 주면 가장 먼저 소식을 들을 수 있어요.

## 만든 이유

수백 가지 도구를 써 봤어요. 유료 하네스, 무료 하네스, 스킬, 플러그인, 스택, 뭐든지요. 저마다 철학이 있고, 저마다 맞는 상황이 달라요. 딱 하나 찾지 못한 게 있다면, 게임 개발만을 위해 만든 도구였어요.

좋은 스킬과 도구, 에이전트는 많지만, 함께 돌아가게 하려면 정말 공을 들여야 해요. 하나로 이어진 느낌을 주는 것도, 그냥 쉽게 해 주는 것도 없었어요. 게임 개발이 처음이거나 기술 자체가 낯설다면 막막할 수밖에 없죠.

그래서 HeyGM을 만들었어요. 바탕은 정말 즐겨 쓰던 [Infinitary](https://github.com/infinitary-labs/infinitary-apps)예요. 내 구독을 가져오면 하네스가 나머지를 다 알아서 해 주는 제품이죠. 게임 만들기에도 똑같은 게 있었으면 했어요.

생각할 건 게임 하나면 충분해야 해요. 어떻게 흘러가고, 어떻게 디자인되고, 플레이하면 어떤 느낌인지요. 나머지는 HeyGM에 맡기세요.

## 작동 방식

이야기 상대는 GM, 게임 마스터예요.
GM이 일을 계획하고, 일마다 알맞은 “장인”에게 맡겨요. 아트 장인, 코딩 장인, 사운드 장인처럼요. 장인마다 카트리지 하나이고, 보드에서 자기가 일하는 자리에 꽂혀요. 아무 카트리지나 누르면 무얼 하고 있는지 볼 수 있어요. 컴퓨터와 AI 요금제가 감당하는 만큼, GM이 일에 필요한 만큼 불러와요.

끝난 일은 그림과 테스트 결과와 함께 돌아와요. 플레이해 보고 결정하면 돼요.

여덟 단계를 거치면 아이디어가 출시로 이어져요.

1. **아이디어.** 게임을 설명하고 함께 다듬으세요.
2. **프로토타입.** 게임을 특별하게 만드는 부분을 만들고, 재미있는지 알아보세요.
3. **계획.** 무엇을 넣고, 무엇을 빼고, 출시 날 플레이어가 무엇을 받을지 정하세요.
4. **제작.** 한 번에 한 부분씩 만들고, 하나하나 플레이하세요.
5. **데모.** 플레이어 앞에 내놓고, 돌아가서 다음 부분을 만드세요.
6. **다듬기.** 고치고, 균형을 맞추고, 테스트하세요.
7. **출시.** 상점 가이드를 따라가고, 버튼은 직접 누르세요.
8. **New Game+.** 플레이어의 말을 듣고 업데이트마다 더 좋아지게 만드세요.

## 무엇을 얻나요

### 머릿속에 있던 바로 그 게임

아이디어를 한 줄로 적어 보세요.
HeyGM이 짧은 질문 몇 가지를 하고 답을 그려 줘서, 마음에 드는 걸 짚기만 하면 돼요. 잘 모르겠나요? 제안을 받거나 직접 써서 답하세요.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="../../website/src/look/app/picked-light.webp">
    <img src="../../website/src/look/app/picked-dark.webp" alt="HeyGM이 주인공이 어떻게 뛸지 묻고, 그림 세 장 중에서 고르게 해요" width="820">
  </picture>
</p>

### 내 게임을 기억해요

그냥 AI에게 새 보스를 부탁하면 아트 스타일까지 바뀔 수 있어요. 기능 몇 개를 더하고 나면 남의 게임이 돼 있어요.
HeyGM은 비전, 아트 스타일, 이야기, 인물, 물건, 시스템의 기록을 지키고, 장인들은 그걸 보고 일해요. 마음이 바뀌면 그 부분을 맡은 장인이 바로 알아요. 결정마다 이유가 남아서, 지난주에 버린 아이디어를 다시 들고 오는 일이 없어요.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="../../website/src/look/app/decisions-light.webp">
    <img src="../../website/src/look/app/decisions-dark.webp" alt="예시 게임에 대한 결정 목록. 결정마다 누가 정했는지와 이유가 있어요" width="820">
  </picture>
</p>

### 버그를 먼저 찾아내요

HeyGM이 컨트롤러를 잡고 새 버전마다 플레이하고, 망가진 빌드는 만든 장인에게 곧장 돌려보내요. 그다음 스튜디오 밖에 있는 AI인 심사위원이 비전과 비교하고, 더는 맞지 않는 줄을 짚어 줘요. 제대로 테스트하지 못한 게 있으면 알려 줘요. 재미있는지는 직접 판단하세요.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="../../website/src/look/app/runs-light.webp">
    <img src="../../website/src/look/app/runs-dark.webp" alt="HeyGM이 예시 게임의 화면을 보여 주며 게임이 돌아간다고 말하고, 지금 플레이할 버튼이 있어요" width="820">
  </picture>
</p>

### 내 게임 시스템을 위한 맞춤 에디터

HeyGM은 게임의 데이터에 맞춰 에디터를 만들어요. 드롭 확률, 드롭 테이블, 능력, 패시브 트리, 스킬과 어빌리티까지요. 값을 바꾸고, 테스트를 돌리고, 비교하세요. 저장하면 그 시스템을 맡은 장인들이 패치 노트를 받아요.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="../../website/src/look/app/editor-light.webp">
    <img src="../../website/src/look/app/editor-dark.webp" alt="예시 게임의 점프 에디터. 이전과 이후를 비교하는 테스트가 있어요" width="820">
  </picture>
</p>

### 플레이어의 말을, 짧은 목록 하나로

Discord, Steam 평가, Sentry처럼 플레이어가 이야기하고 충돌이 모이는 곳을 연결하세요.
HeyGM이 들어온 걸 정리하고, 같은 문제에 대한 여러 제보를 메모 하나로 합치고, 하루에 한 번 가장 중요한 걸 가져와요. 고치거나, 다음 라운드로 미루거나, 그대로 두세요.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="../../website/src/look/app/players-light.webp">
    <img src="../../website/src/look/app/players-dark.webp" alt="“플레이어들이 한 말”이라는 상자. 맨 위에 플레이어 세 명이 겪은 충돌이 있고, 고치거나 다음 라운드로 미루거나 그대로 둘 버튼이 있어요" width="820">
  </picture>
</p>

### 깜짝 청구서는 없어요

첫 버전이 대략 얼마나 쓸지, 얼마에서 HeyGM이 멈추고 확인할지 시작하기 전에 볼 수 있어요. 한도를 넘는 유료 추가 작업은 언제나 먼저 물어봐요.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="../../website/src/look/app/cost-light.webp">
    <img src="../../website/src/look/app/cost-dark.webp" alt="시작하기 전에 HeyGM이 첫 버전에 대략 얼마가 드는지, 얼마에서 멈추고 물어볼지 알려 줘요" width="820">
  </picture>
</p>

## 게임 디자인에 능통해요

HeyGM은 핵심 루프와 지루한 노가다를 구분할 줄 알아요. 밸런스, 넷코드, 세이브, 무작위 레벨, 적 AI, 아트 디렉션, 사운드에 대한 자체 가이드가 있어서 “좀 지루해요”라는 말만으로도 일을 시작할 수 있어요. 느낌을 말하면, 고를 수 있는 해결책 몇 가지를 들고 돌아와요.

직접 레벨업하고 싶나요?
[짧은 레슨 아홉 개](https://heygm.dev/ko/learn/)에서 디자인 기둥, 여덟 가지 재미, 밸런스, 아트 디렉션 등을 각각 2분쯤에 다뤄요. 이미 나만의 스타일이 있나요?
HeyGM이 그대로 따라가요.

## 장비를 가져오세요

이미 돈을 내고 있는 AI를 연결하세요.
Claude, Codex (ChatGPT), Grok, Copilot, Kimi Code, OpenCode Go, OpenRouter, Amazon Bedrock을 쓸 수 있어요. 직접 운영하는 서버가 있나요? 그것도 돼요.

작업은 내 컴퓨터에서 직접 고른 AI 제공자에게 곧장 가고, 프로젝트가 GitHub, GitLab, Bitbucket에 있다면 그곳으로도 가요. 저에게 오는 건 하나도 없어요.

- **일에 맞는 모델.** 가장 좋은 모델은 보스전을 위해 힘을 아껴 둬요.
- **즐겨 쓰는 도구.**
  Unity, Unreal Engine, Godot, Blender, PixelLab, Tripo, ElevenLabs, Meshy.
- **컴퓨터가 많으면 손도 많아요.** 다른 컴퓨터를 연결해 일을 나누세요.
- **두 번째 의견.** 변경은 독립적인 리뷰를 받을 수 있고, 따로 말해 두지 않으면 HeyGM은 병합하기 전에 물어봐요.
- **계속 만들어요.** 켜 두면 승인한 부분이 차례로 이어지다가, 필요할 때 멈춰요. 라운드가 끝날 때마다 GM이 더 잘할 수 있는 일 하나를 골라요.
- **기억해요.** 어떻게 하는 걸 좋아하는지 한 번만 말하면 돼요.
- **일일 퀘스트 완료.** 잡일은 일정에 넣고 전리품은 나중에 확인하세요.

<a id="contribute"></a>

## 기여하기

아이디어와 버그 제보를 환영해요. 변경은 누구나 제안할 수 있지만, **제 승인 없이는 아무것도 병합되지 않아요**.

1. **먼저 이슈를 여세요.** 무엇이 잘못됐는지, 무엇을 더하고 싶은지 알려 주세요.
2. **승인을 기다리세요.** 제가 이슈를 승인됨으로 표시하면 풀 리퀘스트를 보내 주세요.
3. **증명하세요.** 수정에는 변경 전에는 실패하고 변경 후에는 통과하는 테스트가 필요해요. 스킬이나 가이드의 변경은 적당한 토큰 비용으로 전보다 나은 결과를 내야 해요.
4. **원하면 AI를 쓰세요.** 보내는 코드를 한 줄 한 줄 이해하고 테스트하기만 하면 돼요. 어떤 AI를 썼는지 알려 주는 건 선택이에요.

전체 규칙은 [CONTRIBUTING.md](../../CONTRIBUTING.md)(영어)에 있어요.

## 크레딧

출발점이 된 프로젝트가 없었다면 HeyGM도 없었을 거예요.
Infinitary Labs, Inc.의 [Infinitary](https://github.com/infinitary-labs/infinitary-apps)를 바탕으로 하며, MIT 라이선스에 따라 사용해요.
HeyGM은 별개의 프로젝트예요.
Infinitary Labs는 HeyGM을 만들거나 지원하거나 보증하지 않아요. 바뀐 점은 [FORK.md](../../FORK.md)에 있어요.

GM이 따르는 가이드의 일부는 Nemanja Dragun의 [gamedev-craft](https://github.com/ndragun92/gamedev-craft)를 MIT 라이선스에 따라 고쳐 쓴 것이에요.

## 라이선스

[MIT](../../LICENSE). 별도의 라이선스와 크레딧이 있는 부분은 [NOTICE](../../NOTICE)에 있어요.
