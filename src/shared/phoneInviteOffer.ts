import { LINK_SAY } from "./devices";
import { PHONE_APPS_LISTED } from "./sitePages";

/** The device-invite card for a phone: the code to get the app, then the code to scan in it. */
export function phoneOffer(name: string | null) {
  return {
    cardId: "app-device-invite",
    title: name ? `Connect your ${name}` : "Connect your phone",
    paragraphs: [
      LINK_SAY.phone[0],
      PHONE_APPS_LISTED
        ? "Open Devices here. If no phone has joined yet, it first shows a code to get HeyGM from the App Store, then the code to scan inside HeyGM on your phone. That link works once, for ten minutes. Only your click can make it, so I never see it."
        : "HeyGM is in no phone store yet, so this works only with a phone app you built yourself. Open Devices here for the code to scan in it. That link works once, for ten minutes. Only your click can make it, so I never see it.",
    ],
    label: "Show the code",
    decline: "Not now",
    arrival: { phone: true as const },
  };
}
