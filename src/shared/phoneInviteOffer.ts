import { LINK_SAY } from "./devices";

/** The device-invite card for a phone. Its words change once a store lists the app (`PHONE_APPS_LISTED`, `sitePages.ts`). */
export function phoneOffer(name: string | null) {
  return {
    cardId: "app-device-invite",
    title: name ? `Connect your ${name}` : "Connect your phone",
    paragraphs: [
      LINK_SAY.phone[0],
      "HeyGM is in no phone store yet, so this works only with a phone app you built yourself. Open Devices here for the code to scan in it. That link works once, for ten minutes. Only your click can make it, so I never see it.",
    ],
    label: "Show the code",
    decline: "Not now",
    arrival: { phone: true as const },
  };
}
