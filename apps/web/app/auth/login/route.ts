import { authRedirect, beginSignIn, logSignInFailure, signInDestination, signInPath, webAuthSettings } from "../../../lib/gestoria-auth";

export async function GET(request: Request) {
  const settings = webAuthSettings();
  if (!settings) return new Response(null, { status: 404 });
  const destination = signInDestination(new URL(request.url).searchParams.get("destino"));
  try {
    return new Response(null, {
      status: 303,
      headers: { Location: (await beginSignIn(settings, destination)).href, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
    });
  } catch (error) {
    logSignInFailure("start", error);
    return authRedirect(settings, `${signInPath(destination)}?auth=error`);
  }
}
