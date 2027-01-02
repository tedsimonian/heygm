<p align="center">
  <img src="../../website/src/look/art/gm.png" alt="ドット絵の笑顔が映り、上に黄色いカートリッジが挿さった赤い携帯ゲーム機" width="260">
</p>

<h1 align="center">HeyGM</h1>

<h3 align="center">机の上に、ゲームスタジオを。</h3>

<p align="center">
  <a href="https://buymeacoffee.com/tedsimonian"><img alt="コーヒーをおごる" height="40" src="https://img.shields.io/badge/Buy%20me%20a%20coffee-FFDD00?style=for-the-badge&logo=buymeacoffee&logoColor=black"></a>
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
  <b>日本語</b> ·
  <a href="ko.md" lang="ko">한국어</a> ·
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
  <a href="https://heygm.dev/ja">ウェブサイト</a> ·
  <a href="https://heygm.dev/ja/start/what-it-is/">ドキュメント</a> ·
  <a href="https://heygm.dev/ja/learn/">レッスン</a> ·
  <a href="#contribute">参加する</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="../../website/src/look/app/studio-light.webp">
    <img src="../../website/src/look/app/studio-dark.webp" alt="HeyGM のスタジオ。基板の真ん中に赤いゲーム機があり、そのまわりでヘルパーがカートリッジとして働いています" width="820">
  </picture>
</p>

HeyGM は無料でオープンソースのデスクトップアプリです。ゲーム作りのためだけに生まれた、エージェントのハーネスであり、ソフトウェア工場です。アイデアと、今お使いの AI のサブスクを持ってきてください。AI エージェントのチームが、最初のスケッチから発売日まで、一緒にゲームを設計し、作り、テストします。

**Windows、Mac、Linux 向けのダウンロードは近日公開。** リポジトリにスターを付けると、いち早く知ることができます。

## 作った理由

これまで何百ものツールを試してきました。有料のハーネス、無料のハーネス、スキル、プラグイン、スタック、思いつくものは何でも。それぞれに考え方があり、それぞれ向いている場面が違います。ただひとつ見つからなかったのが、ゲーム開発のためだけに作られたものでした。

良いスキルもツールもエージェントもたくさんありますが、それらをうまく連携させるには本当に手間がかかります。全体がひとつにまとまっていると感じるものも、とにかく簡単にしてくれるものもありませんでした。ゲーム開発が初めての人や、そもそも技術に慣れていない人には、圧倒されてしまう世界です。

だから HeyGM を作りました。もとになっているのは [Infinitary](https://github.com/infinitary-labs/infinitary-apps) です。自分のサブスクを持ち込めば、あとはハーネスが全部やってくれる。とても気に入っていた製品で、同じものがゲーム作りにも欲しかったのです。

考えるべきことは、自分のゲームのことだけでいいはずです。どう流れ、どうデザインされ、遊ぶとどう感じるか。残りは HeyGM に任せてください。

## 仕組み

話す相手は GM（ゲームマスターの略）です。GM は仕事の段取りを決め、ぴったりの担当に回します。アートくん、コードくん、サウンドくん。それぞれが 1 本のカートリッジで、基板の持ち場に挿さって働き、押せば今何をしているかが見えます。コンピューターと AI のプランが許すかぎり、GM は仕事に必要なだけ呼び集めます。

できあがった仕事は、画像とテスト結果を添えて戻ってきます。あとは遊んで、決めるだけです。

アイデアから公開まで、8 つのステップで進みます。

1. **アイデア。** ゲームのことを話して、一緒に形にします。
2. **プロトタイプ。** 唯一のものにする部分を作り、面白いかどうかを確かめます。
3. **計画。** 入れるもの、入れないもの、発売日にプレイヤーへ届けるものを決めます。
4. **制作。** 1 つずつ作り、そのたびに遊びます。
5. **デモ。** プレイヤーに遊んでもらい、戻って次のパートを作ります。
6. **磨き上げ。** 直し、バランスを取り、テストします。
7. **公開。** ストアのガイドに沿って進め、ボタンは自分で押します。
8. **New Game+。** プレイヤーの声を聞き、アップデートのたびに良くしていきます。

## できること

### 思い描いたとおりのゲーム

アイデアを一行で伝えてください。HeyGM が短い質問をいくつかして、答えを絵にするので、しっくりくるものを指すだけです。迷ったら提案してもらうことも、自分の言葉で答えることもできます。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="../../website/src/look/app/picked-light.webp">
    <img src="../../website/src/look/app/picked-dark.webp" alt="主人公のジャンプについて HeyGM が質問し、3 枚の絵から選べます" width="820">
  </picture>
</p>

### あなたのゲームを覚えています

普通の AI に新しいボスを頼むと、アートスタイルまで変わってしまうことがあります。いくつか機能を足すころには、誰か別の人のゲーム。HeyGM は、ビジョン、アートスタイル、物語、キャラクター、アイテム、システムの記録を残し、担当はそれをもとに作ります。考えを変えれば、その部分の担当にすぐ伝わります。どの判断にも理由が残るので、先週ボツにしたアイデアを誰かが持ち帰ってくることはありません。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="../../website/src/look/app/decisions-light.webp">
    <img src="../../website/src/look/app/decisions-dark.webp" alt="サンプルゲームについての判断の一覧。それぞれに、誰が決めたかと理由があります" width="820">
  </picture>
</p>

### あなたより先にバグを見つけます

HeyGM がコントローラーを握って、新しいバージョンを毎回遊びます。壊れたビルドは、作った担当へそのまま差し戻し。次に、スタジオの外にいる AI のジャッジがあなたのビジョンと見比べ、合わなくなった行を示します。きちんとテストできなかったことがあれば、お知らせします。面白いかどうかを決めるのは、あなたです。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="../../website/src/look/app/runs-light.webp">
    <img src="../../website/src/look/app/runs-dark.webp" alt="HeyGM がサンプルゲームの画面を見せて、ゲームが動いたことを伝えています。今すぐ遊ぶボタンがあります" width="820">
  </picture>
</p>

### ゲームのシステム専用のエディター

HeyGM は、ゲームのデータに合わせてエディターを作ります。ドロップ率、ドロップテーブル、能力、パッシブツリー、スキルとアビリティ。値を変え、テストし、比べてみてください。保存すると、そのシステムの担当たちにパッチノートが届きます。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="../../website/src/look/app/editor-light.webp">
    <img src="../../website/src/look/app/editor-dark.webp" alt="サンプルゲームのジャンプ用エディター。前と後を比べるテストが付いています" width="820">
  </picture>
</p>

### プレイヤーの声を、短いリスト 1 つに

Discord、Steam のレビュー、Sentry など、プレイヤーが話す場所やクラッシュが届く場所をつなぎましょう。HeyGM が届いたものを整理し、同じ問題の報告をまとめて 1 つのメモにし、1 日に 1 回、特に大事なものを届けます。直す、次のラウンドに回す、そのままにする。選ぶのはあなたです。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="../../website/src/look/app/players-light.webp">
    <img src="../../website/src/look/app/players-dark.webp" alt="「プレイヤーの声」という枠。いちばん上に 3 人に起きたクラッシュがあり、直す、次のラウンドに回す、そのままにするボタンが付いています" width="820">
  </picture>
</p>

### 請求に驚かない

最初のバージョンでおよそどれだけ使うか、いくらになったら HeyGM が止まって確認するかを、始める前に見られます。上限を超える有料の追加は、必ず先に確認します。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="../../website/src/look/app/cost-light.webp">
    <img src="../../website/src/look/app/cost-dark.webp" alt="始める前に、最初のバージョンのおよその費用と、いくらで止まって確認するかを HeyGM が伝えています" width="820">
  </picture>
</p>

## ゲームデザインが話せる

HeyGM は、コアループとただの作業の違いがわかります。バランス、ネットコード、セーブ、ランダムなステージ、敵の AI、アートディレクション、サウンドについて独自のガイドを備えているので、「なんか退屈」のひと言でも動けます。あなたが直感を伝えると、直し方をいくつか持ち帰ってくるので、そこから選べます。

自分もレベルアップしたいですか？ [9 つの短いレッスン](https://heygm.dev/ja/learn/) で、デザインの柱、8 種類の面白さ、バランス、アートディレクションなどを、それぞれ 2 分ほどで学べます。すでに自分のスタイルがあるなら、HeyGM はそれに合わせます。

## 装備は持ち込みで

すでに契約している AI をつなぎましょう。Claude、Codex (ChatGPT)、Grok、Copilot、Kimi Code、OpenCode Go、OpenRouter、Amazon Bedrock に対応しています。自分のサーバーを動かしている人も、それを使えます。

あなたの作業は、コンピューターから自分で選んだ AI プロバイダーへ直接送られます。プロジェクトを GitHub、GitLab、Bitbucket に置いているなら、そこへも送られます。私のところには何も届きません。

- **仕事に合ったモデルを。** いちばん強いモデルは、ボス戦のために力を温存します。
- **お気に入りのツール。** Unity、Unreal Engine、Godot、Blender、PixelLab、Tripo、ElevenLabs、Meshy。
- **コンピューターが増えれば、手も増える。** ほかのマシンをペアリングして、仕事を分けましょう。
- **セカンドオピニオン。** 変更は独立したレビューを受けられます。別の指示がなければ、HeyGM はマージする前に確認します。
- **作り続ける。** オンにすると、承認したパートが次々と進み、あなたが必要になったら止まります。ラウンドが終わるたびに、GM がもっと良くできることを 1 つ選びます。
- **覚えている。** 好みのやり方は、一度伝えれば大丈夫です。
- **デイリーは消化済み。** いつもの雑用は予定に入れて、戦利品は後で確認しましょう。

<a id="contribute"></a>

## 参加する

アイデアもバグ報告も歓迎します。変更の提案は誰でもできますが、**私の承認なしにマージされるものはありません**。

1. **まず issue を開いてください。** 何がおかしいか、何を足したいかを教えてください。
2. **承認を待ってください。** 私が issue を承認済みにしたら、プルリクエストを送ってください。
3. **証明してください。** 修正には、変更前に失敗し、変更後に成功するテストが必要です。スキルやガイドの変更は、妥当なトークン費用で、前より良い結果を出す必要があります。
4. **AI を使ってもかまいません。** 送るコードを 1 行ずつ理解し、テストしていれば十分です。どの AI を使ったかを伝えるかどうかは自由です。

すべてのルールは [CONTRIBUTING.md](../../CONTRIBUTING.md)（英語）にあります。

## クレジット

HeyGM は、出発点になったプロジェクトがなければ存在しませんでした。Infinitary Labs,
Inc. の [Infinitary](https://github.com/infinitary-labs/infinitary-apps) をベースにし、MIT ライセンスのもとで使用しています。HeyGM は別のプロジェクトです。Infinitary Labs は HeyGM の制作、サポート、推奨を行っていません。変更点は [FORK.md](../../FORK.md) にあります。

GM が従うガイドの一部は、Nemanja Dragun の [gamedev-craft](https://github.com/ndragun92/gamedev-craft) を MIT ライセンスのもとで改変したものです。

## ライセンス

[MIT](../../LICENSE)。独自のライセンスとクレジットを持つ部分は [NOTICE](../../NOTICE) にあります。
