import type { SettingsInnerId, SettingsPageId } from "@shared/settingsLayout";
import type { ComponentType } from "react";
import { useShellStore } from "../../app/store";
import { isView } from "../../devices/viewWords";
import {
  CardSizeRow,
  DarkLightRow,
  KeepMaximizedRow,
  LanguageRow,
  MusicPage,
  MusicRow,
  OwnLookNote,
  SideBySideRow,
  SizeRow,
  StudioGroupingRow,
  StudioLabelsRow,
  StudioOpenRow,
  ThemesPage,
  useSavedLook,
} from "../AppearanceTab";
import { CardLinksSection } from "../CardLinksSection";
import { ClaudePolicySection } from "../ClaudePolicySection";
import { CostLimitRow } from "../CostLimitRow";
import { DevicesTab } from "../DevicesTab";
import { FontRows } from "../FontRows";
import { GameJudgeRow } from "../GameJudgeRow";
import { GamePicturesRow } from "../GamePicturesRow";
import {
  DictationRow,
  NotificationsRow,
  PrivateDetailsRow,
  PurgeRow,
  StartAtLoginRow,
  StopRow,
  VersionPage,
  YourPanelsRow,
} from "../GeneralTab";
import { HooksRow } from "../HooksRow";
import { IntegrationsTab } from "../IntegrationsTab";
import { KeepBuildingRow } from "../KeepBuildingRow";
import { KeepListRows } from "../KeepListRows";
import { KeptFilesRow } from "../KeptFilesRow";
import { KeyboardTab } from "../KeyboardTab";
import { LocalSeatSection } from "../LocalSeatSection";
import { OrganizationSection } from "../OrganizationSection";
import { PaidJobLimitRows } from "../PaidJobLimitRows";
import { PanelsTab } from "../PanelsTab";
import { PlaytestSection } from "../PlaytestSection";
import { PrivateSitesSection } from "../PrivateSitesSection";
import { ResetRow } from "../ResetRow";
import { SentPage, SharingSection } from "../SharingSection";
import { StoryWriterRow } from "../StoryWriterRow";
import { StudioActionsRow } from "../StudioActionsRow";
import { PersonalResourcesRow, SubscriptionsTab } from "../SubscriptionsTab";
import { SummaryPointRow } from "../SummaryPointRow";
import { UsageConnectionRow } from "../UsageConnectionRow";
import { AddedRows, From, MoreOptions, OpenRow, PageRows } from "./pageParts";

/** What each page of Settings holds, in the order it is read (docs/settings.md). */

function Basics() {
  useSavedLook();
  return (
    <PageRows sections={["general", "appearance"]}>
      <From section="general">
        <StopRow />
      </From>
      <From section="appearance">
        <LanguageRow />
        <DarkLightRow />
        <SizeRow />
      </From>
      <From section="general">
        <NotificationsRow />
        <StudioActionsRow />
        <StartAtLoginRow />
      </From>
    </PageRows>
  );
}

function Look() {
  useSavedLook();
  return (
    <PageRows sections={["appearance"]}>
      <From section="appearance">
        <OwnLookNote />
        <OpenRow inner="themes" />
        <CardSizeRow />
        <MusicRow />
      </From>
      <OpenRow inner="keep-open" />
      <MoreOptions>
        <From section="appearance">
          <OpenRow inner="music" />
          <FontRows />
          <StudioLabelsRow />
          <StudioGroupingRow />
          <KeepMaximizedRow />
          <SideBySideRow />
          <StudioOpenRow />
        </From>
      </MoreOptions>
    </PageRows>
  );
}

function KeyboardAndVoice() {
  return (
    <KeyboardTab
      view="page"
      dictation={
        <From section="general">
          <DictationRow />
        </From>
      }
    />
  );
}

function AiAndSpending() {
  return (
    <PageRows sections={["subscriptions"]}>
      <OpenRow inner="accounts" />
      <From section="subscriptions">
        <SubscriptionsTab part="gm" />
        <CostLimitRow />
      </From>
      <OpenRow inner="used" />
      <MoreOptions>
        <OpenRow inner="models" />
        <OpenRow inner="paid" />
        <OpenRow inner="voice" />
        <OpenRow inner="search" />
        <From section="subscriptions">
          <StoryWriterRow />
          <SummaryPointRow />
        </From>
        <OpenRow inner="report" />
      </MoreOptions>
    </PageRows>
  );
}

function GmAndHelpers() {
  const remote = useShellStore((s) => isView(s.thisMac));
  return (
    <PageRows sections={["general"]}>
      <OpenRow inner="guides" />
      <OpenRow inner="jobs" />
      <From section="general">
        <GameJudgeRow />
        <KeepBuildingRow />
        <GamePicturesRow />
        <KeptFilesRow remote={remote} />
      </From>
      <MoreOptions>
        <From section="subscriptions">
          <PersonalResourcesRow />
        </From>
        <From section="general">
          <HooksRow />
        </From>
        <OpenRow inner="observe" />
        <From section="general">
          <OrganizationSection />
          <ClaudePolicySection />
        </From>
      </MoreOptions>
    </PageRows>
  );
}

function GamesAndTools() {
  return (
    <PageRows sections={["integrations"]}>
      <OpenRow inner="games" />
      <OpenRow inner="engines" />
      <OpenRow inner="art" />
      <OpenRow inner="links" />
      <MoreOptions>
        <From section="integrations">
          <IntegrationsTab part="inbox" />
        </From>
        <OpenRow inner="sites" />
        <AddedRows />
      </MoreOptions>
    </PageRows>
  );
}

function PrivacyAndData() {
  const thisMac = useShellStore((s) => s.thisMac);
  return (
    <PageRows sections={["general"]}>
      <From section="general">
        <PrivateDetailsRow />
        <SharingSection />
      </From>
      <OpenRow inner="shared" />
      <OpenRow inner="keys-kept" />
      <MoreOptions>
        <OpenRow inner="sent" />
        <From section="integrations">
          <IntegrationsTab part="data" />
        </From>
        <From section="general">
          <PurgeRow />
          {/* On a computer that controls another's GM, the row resets both (docs/reset.md). */}
          {!isView(thisMac) ? <ResetRow /> : thisMac.homeResets && <ResetRow home={thisMac.name} />}
        </From>
      </MoreOptions>
    </PageRows>
  );
}

export const PAGE_BODIES: Readonly<Record<SettingsPageId, ComponentType>> = {
  basics: Basics,
  look: Look,
  "keyboard-voice": KeyboardAndVoice,
  ai: AiAndSpending,
  helpers: GmAndHelpers,
  tools: GamesAndTools,
  devices: DevicesTab,
  privacy: PrivacyAndData,
};

function KeepOpen() {
  const thisMac = useShellStore((s) => s.thisMac);
  return (
    <PageRows sections={["panels"]}>
      <From section="panels">
        <KeepListRows />
      </From>
      <From section="general">
        {(!isView(thisMac) || thisMac.homeSettings) && <YourPanelsRow />}
      </From>
      <MoreOptions>
        <PanelsTab />
      </MoreOptions>
    </PageRows>
  );
}

function Accounts() {
  return (
    <>
      <SubscriptionsTab part="accounts" />
      <From section="general">
        <LocalSeatSection />
      </From>
    </>
  );
}

function Paid() {
  return (
    <PageRows sections={[]}>
      <PaidJobLimitRows />
      <SubscriptionsTab part="paid" />
    </PageRows>
  );
}

/** An inner page made of its own parts; one left out shows its section's registered component. */
export const INNER_BODIES: Readonly<Partial<Record<SettingsInnerId, ComponentType>>> = {
  version: VersionPage,
  themes: ThemesPage,
  music: MusicPage,
  "keep-open": KeepOpen,
  keys: () => <KeyboardTab view="keys" dictation={<DictationRow />} />,
  accounts: Accounts,
  models: () => <SubscriptionsTab part="models" />,
  paid: Paid,
  voice: () => <SubscriptionsTab part="voice" />,
  search: () => <SubscriptionsTab part="search" />,
  report: UsageConnectionRow,
  engines: PlaytestSection,
  art: () => <IntegrationsTab part="art" />,
  links: () => <IntegrationsTab part="links" />,
  sites: PrivateSitesSection,
  shared: CardLinksSection,
  sent: SentPage,
};
