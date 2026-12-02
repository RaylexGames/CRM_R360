import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { loadEnvironment } from "../environment.js";

export interface AuthenticatedIdentity {
  readonly issuer: string;
  readonly subject: string;
}

interface AuthRequest {
  headers: { authorization?: string };
  identity?: AuthenticatedIdentity;
}

@Injectable()
export class OidcAccessGuard implements CanActivate {
  private readonly config = loadEnvironment();
  private readonly keys = this.config.OIDC_JWKS_URL
    ? createRemoteJWKSet(new URL(this.config.OIDC_JWKS_URL), { timeoutDuration: 2_000 })
    : undefined;

  async canActivate(context: ExecutionContext) {
    const issuer = this.config.OIDC_ISSUER;
    const audience = this.config.OIDC_API_AUDIENCE;
    const cognitoScope = this.config.OIDC_COGNITO_SCOPE;
    if (!this.keys || !issuer || !audience) {
      throw new ServiceUnavailableException("El acceso a expedientes aún no está configurado.");
    }

    const request = context.switchToHttp().getRequest<AuthRequest>();
    const token = /^Bearer ([\w.-]+)$/i.exec(request.headers.authorization ?? "")?.[1];
    if (!token || token.length > 8_192) throw new UnauthorizedException("Se requiere un token de acceso válido.");

    try {
      const { payload, protectedHeader } = await jwtVerify(token, this.keys, {
        issuer,
        audience: cognitoScope ? undefined : audience,
        algorithms: ["RS256"],
        requiredClaims: ["exp", "sub"],
      });
      if (cognitoScope) {
        const intendedAudience = payload.aud === undefined || payload.aud === audience ||
          (Array.isArray(payload.aud) && payload.aud.includes(audience));
        if (payload.token_use !== "access" || payload.client_id !== this.config.OIDC_COGNITO_CLIENT_ID ||
            typeof payload.scope !== "string" || !payload.scope.split(" ").includes(cognitoScope) || !intendedAudience) {
          throw new Error("Token de acceso de Cognito inválido");
        }
      } else if (!(protectedHeader.typ?.toLowerCase() === "at+jwt" || payload.token_use === "access")) {
        throw new Error("Token de acceso inválido");
      }
      if (!payload.sub) throw new Error("El token no identifica al usuario");
      request.identity = { issuer, subject: payload.sub };
      return true;
    } catch {
      throw new UnauthorizedException("Se requiere un token de acceso válido.");
    }
  }
}
