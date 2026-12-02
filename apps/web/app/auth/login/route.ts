import { authRedirect, beginSignIn, logSignInFailure, webAuthSettings } from "../../../lib/gestoria-auth";

export async function GET() {
  const settings = webAuthSettings();
  if (!settings) return new Response(null, { status: 404 });
  try {
    return new Response(null, {
      status: 303,
      headers: { Location: (await beginSignIn(settings)).href, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
    });
  } catch (error) {
    logSignInFailure("start", error);
    return authRedirect(settings, "/gestoria?auth=error");
  }
}
