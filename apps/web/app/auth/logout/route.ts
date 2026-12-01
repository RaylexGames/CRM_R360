import { authRedirect, clearAuthCookie, sessionName, webAuthSettings } from "../../../lib/gestoria-auth";

export async function POST(request: Request) {
  const settings = webAuthSettings();
  if (!settings) return new Response(null, { status: 404 });
  if (request.headers.get("origin") !== settings.origin) return new Response(null, { status: 403 });
  await clearAuthCookie(settings, sessionName);
  return authRedirect(settings, "/gestoria");
}
