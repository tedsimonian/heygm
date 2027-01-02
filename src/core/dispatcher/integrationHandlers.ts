import type { CoreInvokeChannel, InvokeRequest, InvokeResponse } from "@shared/ipc";
import type { CoreServices } from "../coreServices";
import { SIGN_IN_RETURN_WORDS, type SignInReturns } from "../signInReturns";

type IntegrationHandlers = {
  [C in Extract<CoreInvokeChannel, `gm:integrations:${string}`>]: (
    ...args: InvokeRequest<C>
  ) => Promise<InvokeResponse<C>> | InvokeResponse<C>;
};

/** The core dispatcher validates requests and authority before these calls. */
export function integrationHandlers(
  services: Pick<CoreServices, "integrations" | "integrationInbox" | "integrationDiscord">,
  signInReturns: SignInReturns | undefined,
  say: (text: string) => void,
): IntegrationHandlers {
  return {
    // Integrations (docs/integrations.md): Settings and app_change alike.
    "gm:integrations:list": () => services.integrations.view(),
    "gm:integrations:add": (server, how) =>
      services.integrations.add(
        "mcp",
        server,
        how?.signIn === true,
        how?.attempt,
        how?.app,
        undefined,
        how?.key,
      ),
    "gm:integrations:discord": async (request) => {
      if (request.ask === "add")
        return services.integrations.add("discord", { token: request.token });
      if (request.ask === "token")
        await services.integrationDiscord.replaceToken(request.id, request.token);
      else await services.integrationDiscord.chooseYou(request.id, request.member);
      return { view: services.integrations.changed() };
    },
    "gm:integrations:sign-in-again": (id) => services.integrations.signInAgain(id),
    "gm:integrations:sign-in-page": (only) => services.integrations.openSignInPage(only?.attempt),
    "gm:integrations:sign-in": async (kind, consent, target) => {
      const signedIn = await services.integrations.signIn(kind, consent, target);
      // Adding the inbox turns its rule on with it (docs/integrations.md, "The inbox").
      if (kind === "inbox") services.integrationInbox.added(say);
      return signedIn;
    },
    // What a browser on the computer the person is at brought back to a
    // sign-in waiting here (docs/view.md, "A sign-in that returns to the
    // GM's computer").
    "gm:integrations:sign-in-return": ({ id, address }) => {
      if (!signInReturns) throw new Error(SIGN_IN_RETURN_WORDS.gone);
      return signInReturns.deliver(id, address);
    },
    "gm:integrations:sign-in-cancel": (only) => {
      services.integrations.cancelSignIn(only?.attempt);
      return services.integrations.view();
    },
    "gm:integrations:inbox-link": () => {
      services.integrationInbox.link();
      return services.integrations.changed();
    },
    "gm:integrations:configure": (id, patch) =>
      "runs" in patch
        ? services.integrations.editRuns(id, patch.runs, patch.expected)
        : services.integrations.configure(id, patch),
    "gm:integrations:rule": (id, action, allowed, expected) =>
      services.integrations.setRule(id, action, allowed, expected),
    "gm:integrations:group-rule": (id, effect, allowed, expected) =>
      services.integrations.setGroupRule(id, effect, allowed, expected),
    "gm:integrations:places": () => services.integrations.places(),
    "gm:integrations:forget-place": (id, action, scope) =>
      services.integrations.forgetPlace(id, action, scope),
    "gm:integrations:remove": (id) => services.integrations.remove(id),
    "gm:integrations:check": (id) => services.integrations.check(id),
    "gm:integrations:secret": (id, slot, value) => services.integrations.setSecret(id, slot, value),
    "gm:integrations:client": (kind, file, target) =>
      services.integrations.keepClient(kind, file, target),
    "gm:integrations:other-account": (kind, { add }) =>
      services.integrations.answerOtherAccount(kind, add),
  };
}
