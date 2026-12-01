import {
  authRedirect, clearAuthCookie, completeSignIn, transactionName, webAuthSettings,
} from "../../../lib/gestoria-auth";

export async function GET(request: Request) {
  const settings = webAuthSettings();
  if (!settings) return new Response(null, { status: 404 });
  try {
    await completeSignIn(settings, request);
    return authRedirect(settings, "/gestoria");
  } catch {
    return authRedirect(settings, "/gestoria?auth=error");
  } finally {
    await clearAuthCookie(settings, transactionName);
  }
}
