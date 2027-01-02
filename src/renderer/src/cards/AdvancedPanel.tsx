import { type Card, cardModelWords, cardTakesReplies } from "@shared/cards";
import * as m from "@shared/i18n/messages.generated";
import { lineWords } from "@shared/jobQuest";
import type { FrameTheme } from "@shared/plugins/frameDocument";
import { RISK_DIMENSIONS, RISK_LABELS, type RiskAssessment, riskStep } from "@shared/risk";
import { taskFilesOf } from "@shared/taskFiles";
import type { TaskDetail } from "@shared/tasks";
import { type ComponentProps, type CSSProperties, useEffect, useMemo, useState } from "react";
import { chooseAdvancedTab, setAdvancedOpen, useAdvancedTab } from "../app/advancedOpen";
import { factStripOf, movedStripOf } from "../app/stage/entryView";
import { useShellStore } from "../app/store";
import { helperOf, helperTitle } from "../character/cartridge/helperOf";
import { Button } from "../design";
import { TabStrip } from "../design/core/TabStrip";
import { Age, useMinute } from "../design/core/TaskFacts";
import { appReadExecutor } from "../plugins/reads/appExecutor";
import { cutsCard } from "./bodyFold";
import { CardFactsFrame, HtmlCardBody } from "./PrototypeBody";
import { RecordAsked } from "./RecordAsked";
import { RecordDetails } from "./RecordDetails";
import { TaskFilesView } from "./TaskFilesView";
import "./advancedPanel.css";

function RiskRows({ risk }: { risk: RiskAssessment }) {
  return (
    <ul className="risks" data-advanced-risks="">
      {RISK_DIMENSIONS.map((dimension) => {
        const { level, why } = risk.declared[dimension];
        const words = RISK_LABELS[dimension];
        return (
          <li key={dimension} data-risk-dot={dimension} data-risk-level={level}>
            <b>{words.label}</b>
            <span className="gm-risk-steps" aria-hidden="true">
              {[1, 2, 3].map((step) => (
                <i key={step} data-on={step <= riskStep(level) ? "" : undefined} />
              ))}
            </span>
            <span className="means">{words.levels[level]}</span>
            {why && <span className="why">{why}</span>}
          </li>
        );
      })}
    </ul>
  );
}

/** Your game stays on its line while the helper saves on a copy beside it. */
function CopyPicture({ detail }: { detail: TaskDetail }) {
  const helper = helperTitle(detail);
  return (
    <>
      <svg className="copy" viewBox="0 0 320 84" role="img" aria-label={m.cardAdvancedCopySafe()}>
        <path className="game" d="M8 20H312" />
        <path className="work" d="M84 20V62H232" />
        <path className="later" d="M232 62H280V24" />
        <g className="game">
          <path d="M16 12H32V28H16zM76 12H92V28H76z" />
        </g>
        <g className="work">
          <path d="M136 54H152V70H136zM216 54H232V70H216z" />
        </g>
      </svg>
      <ul className="key">
        <li className="game">{m.cardAdvancedCopyGame()}</li>
        <li className="work">{m.cardAdvancedCopyOf({ helper })}</li>
      </ul>
      <p>{m.cardAdvancedCopySafe()}</p>
      {detail.repo?.branch && (
        <p className="quiet">
          {m.cardAdvancedCopyName()} <code>{detail.repo.branch}</code>
        </p>
      )}
    </>
  );
}

function Did({ detail }: { detail: TaskDetail }) {
  const now = useMinute();
  const helper = helperOf(detail);
  return (
    <>
      <ol className="did">
        {[...detail.activityLog]
          .sort((a, b) => b.at - a.at)
          .map((row) => (
            <li key={row.id}>
              <span>{lineWords(row)}</span>
              <Age at={row.at} now={now} focusable />
            </li>
          ))}
      </ol>
      {detail.startedAt !== null && (
        <Button
          variant="secondary"
          onClick={() => useShellStore.getState().openHelperView(detail.id)}
        >
          {helper ? m.cardAdvancedThinkingOf({ helper }) : m.cardAdvancedThinking()}
        </Button>
      )}
    </>
  );
}

const noLine = () => {};

/**
 * Advanced information (docs/advanced-information.md): the one side panel
 * beside a card or a job's page. The AI's name, its thinking, the files, the
 * copy of the game, the cost and the risk ratings stand here and nowhere on
 * the card, so a person who wants only to make a game never reads them.
 */
export function AdvancedPanel({
  taskId,
  card,
  theme,
  onPicture,
  style,
}: {
  theme: FrameTheme;
  taskId: string | undefined;
  card: Card | undefined;
  onPicture: ComponentProps<typeof HtmlCardBody>["onPicture"];
  style: CSSProperties;
}) {
  const [detail, setDetail] = useState<TaskDetail | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setDetail(null);
    setFailed(false);
    if (!taskId) return;
    return appReadExecutor().subscribe(
      "tasks.detail",
      { id: taskId },
      {
        onValue: (value) => {
          setDetail(value as TaskDetail);
          setFailed(false);
        },
        onError: () => setFailed(true),
      },
    );
  }, [taskId]);
  const story = useMemo(() => (card ? (factStripOf(card)?.body ?? card.body) : ""), [card]);
  const hasMore = useMemo(() => card !== undefined && cutsCard(card, story), [card, story]);
  const strip = useMemo(() => (card ? movedStripOf(card) : undefined), [card]);
  const files = detail ? taskFilesOf(detail.cards).count : 0;
  const tabs = [
    ...(hasMore ? [{ id: "more", label: m.cardAdvancedMore() }] : []),
    ...(detail ? [{ id: "did", label: m.cardAdvancedDid() }] : []),
    // A job with no goal still has its game, its tags and its pull requests here.
    ...(detail ? [{ id: "asked", label: m.cardAdvancedAsked() }] : []),
    ...(card?.risk ? [{ id: "risk", label: m.cardAdvancedRisk() }] : []),
    ...(detail?.repo ? [{ id: "copy", label: m.cardAdvancedCopy() }] : []),
    ...(files > 0 ? [{ id: "files", label: m.taskTabFiles() }] : []),
    ...(detail || card?.model || strip ? [{ id: "ai", label: m.cardAdvancedAi() }] : []),
  ];
  const asked = useAdvancedTab();
  const chosen = tabs.find((tab) => tab.id === asked)?.id ?? tabs[0]?.id;
  const openCard = (cardId: string) => {
    const listed = detail?.cards.find((one) => one.id === cardId);
    if (listed?.state === "open") useShellStore.getState().focusCard(cardId);
    else if (listed) void window.heygm.cards.showPast(cardId).catch(() => {});
  };
  const openLink = (url: string) => void window.heygm.app.openExternal(url).catch(() => {});
  return (
    <aside
      className="gm-advanced"
      data-advanced-panel=""
      aria-label={m.cardAdvanced()}
      style={style}
    >
      <header>
        <h2>{m.cardAdvanced()}</h2>
        <Button
          variant="ghost"
          data-advanced-close=""
          onClick={() => setAdvancedOpen(card ? "card" : "job", false)}
        >
          {m.cardAdvancedClose()}
        </Button>
      </header>
      {chosen ? (
        <>
          <TabStrip
            label={m.cardAdvanced()}
            tabs={tabs}
            chosen={chosen}
            onChoose={chooseAdvancedTab}
            tabId={(id) => `advanced-tab-${id}`}
            panelId={() => "advanced-body"}
            data="advanced-tab"
          />
          <div
            className="body"
            id="advanced-body"
            role="tabpanel"
            aria-labelledby={`advanced-tab-${chosen}`}
            data-advanced-shown={chosen}
          >
            {chosen === "more" && card && (
              <HtmlCardBody
                key={card.id}
                cardId={cardTakesReplies(card) ? card.id : undefined}
                linkCardId={card.id}
                body={story}
                folds
                part="rest"
                theme={theme}
                title={m.cardAdvancedMore()}
                declaredActionIds={[]}
                onAction={async () => {}}
                {...(onPicture ? { onPicture } : {})}
              />
            )}
            {chosen === "did" && detail && <Did detail={detail} />}
            {chosen === "asked" && detail && (
              <RecordAsked detail={detail} onOpenChange={openLink} />
            )}
            {chosen === "risk" && card?.risk && <RiskRows risk={card.risk} />}
            {chosen === "copy" && detail && <CopyPicture detail={detail} />}
            {chosen === "files" && detail && (
              <TaskFilesView detail={detail} onOpenCard={openCard} onPicture={onPicture} />
            )}
            {chosen === "ai" && card && strip && (
              <div data-card-facts="">
                <CardFactsFrame
                  facts={strip}
                  theme={theme}
                  title={card.title}
                  onLine={noLine}
                  onRefusedLink={noLine}
                  onOpenedLink={noLine}
                />
              </div>
            )}
            {chosen === "ai" &&
              (detail ? (
                <RecordDetails
                  detail={detail}
                  onOpenChange={openLink}
                  besideStrip={card !== undefined && strip !== undefined}
                />
              ) : (
                <p data-advanced-model="">{card && cardModelWords(card)}</p>
              ))}
          </div>
        </>
      ) : (
        <p className="body" role="status">
          {failed ? m.cardAdvancedUnread() : m.cardAdvancedReading()}
        </p>
      )}
    </aside>
  );
}
