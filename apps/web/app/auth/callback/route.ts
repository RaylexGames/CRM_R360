import {
  authRedirect, clearAuthCookie, completeSignIn, transactionName, webAuthSettings,
} from "../../../lib/gestoria-auth";

export async function GET(request: Request) {
  const settings = webAuthSettings();
  if (!settings) return new Response(null, { status: 404 });
  try {
    return authRedirect(settings, await completeSignIn(settings, request));
  } catch {
    return authRedirect(settings, "/?auth=error");
  } finally {
    await clearAuthCookie(settings, transactionName);
  }
}
