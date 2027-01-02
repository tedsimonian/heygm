<div dir="rtl">

<p align="center">
  <img src="../../website/src/look/art/gm.png" alt="جهاز ألعاب محمول أحمر بوجه مبتسم من البكسلات وخرطوشة صفراء في أعلاه" width="260">
</p>

<h1 align="center">HeyGM</h1>

<h3 align="center">استوديو ألعاب على مكتبك.</h3>

<p align="center">
  <a href="https://buymeacoffee.com/tedsimonian"><img alt="ادعمني بفنجان قهوة" height="40" src="https://img.shields.io/badge/Buy%20me%20a%20coffee-FFDD00?style=for-the-badge&logo=buymeacoffee&logoColor=black"></a>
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
  <a href="ko.md" lang="ko">한국어</a> ·
  <a href="es.md" lang="es">Español</a> ·
  <a href="fr.md" lang="fr">Français</a> ·
  <a href="de.md" lang="de">Deutsch</a> ·
  <a href="pt-BR.md" lang="pt-BR">Português (Brasil)</a> ·
  <a href="vi.md" lang="vi">Tiếng Việt</a> ·
  <a href="ru.md" lang="ru">Русский</a> ·
  <a href="pl.md" lang="pl">Polski</a> ·
  <a href="cs.md" lang="cs">Čeština</a> ·
  <b>العربية</b>
</p>

<p align="center">
  <a href="https://heygm.dev/ar">الموقع</a> ·
  <a href="https://heygm.dev/ar/start/what-it-is/">التوثيق</a> ·
  <a href="https://heygm.dev/ar/learn/">الدروس</a> ·
  <a href="#contribute">المساهمة</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="../../website/src/look/app/studio-light.webp">
    <img src="../../website/src/look/app/studio-dark.webp" alt="الاستوديو في HeyGM: جهاز ألعاب أحمر في وسط لوحة دارات، وحوله مساعدون يعملون على هيئة خراطيش" width="820">
  </picture>
</p>

HeyGM تطبيق مجاني مفتوح المصدر لسطح المكتب:
إطار عمل للوكلاء ومصنع برمجيات بُنيا لأمر واحد، صنع الألعاب. أحضر فكرتك واشتراك الذكاء الاصطناعي الذي لديك، وسيعمل معك فريق كامل من وكلاء الذكاء الاصطناعي على تصميم لعبتك وبنائها واختبارها، من أول رسم أولي إلى يوم الإطلاق.

**التنزيل قريبًا لأنظمة Windows وMac وLinux.** ضع نجمة للمستودع لتعرف قبل غيرك.

## لماذا صنعت هذا

جرّبت مئات الأدوات:
أطر عمل تجارية، وأطر عمل مجانية، ومهارات، وإضافات، وحزم تقنيات، وكل ما قد يخطر ببالك. لكل منها فلسفته، وكل منها يناسب مواقف مختلفة. الشيء الوحيد الذي لم أجده قط هو أداة مصنوعة خصيصًا لتطوير الألعاب.

هناك الكثير من المهارات والأدوات والوكلاء الجيدين، لكن جعلها تعمل معًا يتطلب جهدًا حقيقيًا. لم أشعر أن شيئًا منها كلٌّ متكامل، ولم يجعل أي منها الأمر سهلًا ببساطة. وإذا كنت جديدًا على تطوير الألعاب، أو على التقنية عمومًا، فالأمر مُربك.

لذلك صنعت HeyGM. وهو مبني على [Infinitary](https://github.com/infinitary-labs/infinitary-apps)، وهو منتج أعجبني كثيرًا: تُحضر اشتراكاتك، ويتولى إطار العمل كل شيء عنك. أردت الشيء نفسه لصنع الألعاب.

الشيء الوحيد الذي ينبغي أن تفكر فيه هو لعبتك: كيف تنساب، وكيف صُمّمت، وكيف يكون الإحساس بلعبها. واترك الباقي لـ HeyGM.

## كيف يعمل

أنت تتحدث إلى GM، وهو اختصار لعبارة game master، أي مدير اللعبة. يخطّط للعمل ويسلّم كل مهمة إلى «الرجل» المناسب:
رجل الرسم، ورجل البرمجة، ورجل الصوت. كل واحد منهم خرطوشة موصولة باللوحة حيث يعمل، ويمكنك الضغط على أي منها لترى ما يفعله. يستدعي GM العدد الذي تحتاجه المهمة، بقدر ما يتحمّله حاسوبك وخطة الذكاء الاصطناعي لديك.

يعود إليك العمل المنجز مع صور ونتائج اختبار، جاهزًا لتلعبه وتقرّر بشأنه.

ثماني خطوات تأخذك من الفكرة إلى الإصدار:

1. **الفكرة.** صِف لعبتك وشكّلاها معًا.
2. **النموذج الأولي.** ابنِ الجزء الذي يجعلها فريدة، واكتشف هل هو ممتع.
3. **الخطة.** قرّر ما يدخل، وما يبقى خارجًا، وما يحصل عليه اللاعبون يوم الإطلاق.
4. **البناء.** اصنع جزءًا واحدًا في كل مرة، والعب كل جزء.
5. **النسخة التجريبية.** ضعها بين أيدي اللاعبين، ثم عُد وابنِ الجزء التالي.
6. **الصقل.** أصلِح ووازِن واختبِر.
7. **الإصدار.** اتبع دليل متجرك، واضغط الزر بنفسك.
8. **New Game+‎.** استمع إلى لاعبيك واجعل كل تحديث أفضل.

## ما الذي تحصل عليه

### اللعبة التي في خيالك

صِف فكرتك في سطر واحد. يطرح HeyGM بضعة أسئلة قصيرة ويرسم الإجابات، فتشير إلى التي تبدو صحيحة. لست متأكدًا؟ دعه يقترح واحدة، أو أجب بكلماتك.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="../../website/src/look/app/picked-light.webp">
    <img src="../../website/src/look/app/picked-dark.webp" alt="يسأل HeyGM كيف ينبغي أن يقفز البطل، مع ثلاثة رسوم للاختيار" width="820">
  </picture>
</p>

### إنه يتذكر لعبتك

اطلب من الذكاء الاصطناعي العادي زعيمًا جديدًا، وقد يتغير معه الأسلوب الفني. وبعد بضع ميزات تصير لعبة شخص آخر. يحتفظ HeyGM بسجل لرؤيتك وأسلوبك الفني وقصتك وشخصياتك وأغراضك وأنظمتك، ومنه يعمل الرجال. غيّر رأيك، فيعرف فورًا من يعمل على ذلك الجزء. كل قرار يحتفظ بسببه، فلا يعيد أحد الفكرة التي تركتها الأسبوع الماضي.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="../../website/src/look/app/decisions-light.webp">
    <img src="../../website/src/look/app/decisions-dark.webp" alt="قائمة بقرارات عن اللعبة المثال، ومع كل قرار من اتخذه ولماذا" width="820">
  </picture>
</p>

### يجد الأخطاء قبلك

يمسك HeyGM بيد التحكم ويلعب كل إصدار جديد، وتعود النسخ المعطوبة مباشرة إلى الرجل الذي صنعها. ثم يقارنها الحَكَم، وهو ذكاء اصطناعي من خارج الاستوديو، برؤيتك، ويشير إلى كل سطر لم يعد مناسبًا. وإن تعذّر اختبار شيء كما ينبغي، فستعرف. أما هل هي ممتعة، فالقرار لك.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="../../website/src/look/app/runs-light.webp">
    <img src="../../website/src/look/app/runs-dark.webp" alt="يعرض HeyGM صورة من اللعبة المثال ويقول إنها تعمل، مع زر للعبها الآن" width="820">
  </picture>
</p>

### محرّرات مخصّصة لأنظمة لعبتك

يبني HeyGM محرّرات حول بيانات لعبتك نفسها:
نسب الإسقاط، وجداول الغنائم، والقوى، وأشجار القدرات السلبية، والمهارات والقدرات. غيّر قيمة، وشغّل اختبارًا، وقارن. وعندما تحفظ، يتلقى الرجال الذين يعملون على ذلك النظام ملاحظات التحديث.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="../../website/src/look/app/editor-light.webp">
    <img src="../../website/src/look/app/editor-dark.webp" alt="محرّر لقفزات اللعبة المثال، مع اختبار يقارن بين ما قبل وما بعد" width="820">
  </picture>
</p>

### لاعبوك، في قائمة قصيرة واحدة

صِل Discord ومراجعات Steam وSentry وغيرها من الأماكن التي يتحدث فيها اللاعبون وتصل إليها الأعطال. يرتّب HeyGM ما يصل، ويحوّل البلاغات الكثيرة عن المشكلة نفسها إلى ملاحظة واحدة، ويأتيك مرة في اليوم بأهم ما فيها. أصلِحها، أو احتفظ بها للجولة التالية، أو اتركها.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="../../website/src/look/app/players-light.webp">
    <img src="../../website/src/look/app/players-dark.webp" alt="مربع باسم «ما قاله اللاعبون»، في أعلاه عطل حدث لثلاثة لاعبين، مع أزرار لإصلاحه أو الاحتفاظ به للجولة التالية أو تركه كما هو" width="820">
  </picture>
</p>

### لا فواتير مفاجئة

اعرف قبل البدء كم سيستهلك الإصدار الأول تقريبًا، والمبلغ الذي يتوقف عنده HeyGM ليسألك. والإضافات المدفوعة التي تتجاوز حدّك تسألك أولًا دائمًا.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="../../website/src/look/app/cost-light.webp">
    <img src="../../website/src/look/app/cost-dark.webp" alt="قبل أن يبدأ، يقول HeyGM كم يكلّف الإصدار الأول تقريبًا وعند أي مبلغ يتوقف ليسأل" width="820">
  </picture>
</p>

## يتقن لغة تصميم الألعاب

يميّز HeyGM حلقة اللعب الأساسية من التكرار الممل. ويأتي بأدلته الخاصة عن التوازن، وبرمجة الشبكات، وحفظ التقدّم، والمراحل العشوائية، وذكاء الأعداء، والتوجيه الفني، والصوت، فعبارة مثل «مملة نوعًا ما» تكفيه ليبدأ. أنت تأتي بالإحساس، وهو يعود ببضعة حلول لتختار منها.

تريد أن ترفع مستواك أنت أيضًا؟ [تسعة دروس قصيرة](https://heygm.dev/ar/learn/) تتناول ركائز التصميم، وأنواع المتعة الثمانية، والتوازن، والتوجيه الفني، وغير ذلك، كل منها في نحو دقيقتين. لديك أسلوبك الخاص؟ سيتبعه HeyGM.

## أحضر عتادك

صِل الذكاء الاصطناعي الذي تدفع ثمنه أصلًا: Claude أو Codex (ChatGPT) أو Grok أو Copilot أو Kimi Code أو OpenCode Go أو OpenRouter أو Amazon Bedrock. لديك خادمك الخاص؟ يعمل ذلك أيضًا.

يذهب عملك مباشرة من حاسوبك إلى مزوّد الذكاء الاصطناعي الذي اخترته، وإلى GitHub أو GitLab أو Bitbucket إن كان مشروعك هناك. ولا يصل إليّ شيء من ذلك.

- **النموذج المناسب للمهمة.** يوفّر أفضل نماذجك طاقته لمعارك الزعماء.
- **أدواتك المفضلة.**
  Unity وUnreal Engine وGodot وBlender وPixelLab وTripo وElevenLabs وMeshy.
- **حواسيب أكثر، أيدٍ أكثر.** اقرن أجهزتك الأخرى ووزّع العمل.
- **رأي ثانٍ.** يمكن أن تخضع التغييرات لمراجعة مستقلة، ويسألك HeyGM قبل دمجها ما لم تقل غير ذلك.
- **يواصل البناء.** شغّل هذا الخيار، وستتتابع الأجزاء المعتمدة واحدًا تلو الآخر حتى يحتاج شيء إليك. وبعد كل جولة، يختار GM شيئًا واحدًا ليتحسّن.
- **يتذكّر.** أخبره مرة واحدة كيف تحب أن تُنجز الأمور.
- **المهام اليومية، تمّت.** ضع الأعمال الروتينية في جدول وتفقّد الغنائم لاحقًا.

<a id="contribute"></a>

## المساهمة

الأفكار وبلاغات الأخطاء مرحّب بها. يمكن لأي شخص أن يقترح تغييرًا، لكن **لا يُدمج شيء من دون موافقتي**.

1. **افتح issue أولًا.** أخبرني بما هو خاطئ أو بما تود إضافته.
2. **انتظر الموافقة.** أرسل pull request بعد أن أضع على الـ issue علامة القبول.
3. **أثبِت ذلك.** يحتاج الإصلاح إلى اختبار يفشل قبل التغيير وينجح بعده. والتغيير في مهارة أو دليل يجب أن يعطي نتائج أفضل من ذي قبل، بتكلفة معقولة من الرموز.
4. **استخدم الذكاء الاصطناعي إن شئت.** يكفي أن تفهم كل سطر ترسله وأن تختبره. وإخباري بالذكاء الاصطناعي الذي استخدمته أمر اختياري.

تجد القواعد كاملة في [CONTRIBUTING.md](../../CONTRIBUTING.md) (بالإنجليزية).

## شكر وتقدير

ما كان HeyGM ليوجد لولا المشروع الذي انطلق منه. فهو مبني على [Infinitary](https://github.com/infinitary-labs/infinitary-apps) من Infinitary Labs,
Inc.، ومستخدم بموجب رخصة MIT. وHeyGM مشروع منفصل. لا تصنعه Infinitary Labs ولا تدعمه ولا تزكّيه. ويسرد [FORK.md](../../FORK.md) ما تغيّر.

أجزاء من الدليل الذي يتبعه GM مقتبسة من [gamedev-craft](https://github.com/ndragun92/gamedev-craft) من عمل Nemanja Dragun، ومستخدمة بموجب رخصة MIT.

## الرخصة

[MIT](../../LICENSE). ويسرد [NOTICE](../../NOTICE) الأجزاء التي لها رخصها وشكرها الخاص.

</div>
