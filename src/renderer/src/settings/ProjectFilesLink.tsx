import { currentLanguage } from "@shared/i18n/current";
import * as m from "@shared/i18n/messages.generated";
import { docsPage, isPublished } from "@shared/sitePages";

/** Where a person reads how a repository's `.heygm` folder works, in their language. */
export function projectFilesPage(section: "settings" | "automations", language: string): string {
  return docsPage("project-files", section, language);
}

/**
 * Learn more, after a line saying a value comes from a repository's own
 * files: opens the docs site's Project files page at its section. An anchor
 * rather than a button so it reads as part of the sentence, and Tab and
 * Enter reach it like any link. Not drawn while the docs site is not published.
 */
export function ProjectFilesLink({ section }: { section: "settings" | "automations" }) {
  const page = projectFilesPage(section, currentLanguage());
  if (!isPublished(page)) return null;
  return (
    <a
      href={page}
      data-project-files-link={section}
      onClick={(event) => {
        event.preventDefault();
        void window.heygm.app.openExternal(page).catch(() => {});
      }}
      style={{ color: "var(--accent)", textDecoration: "underline", textUnderlineOffset: 2 }}
    >
      {m.projectFilesLearnMore()}
    </a>
  );
}
