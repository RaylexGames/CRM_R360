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
    if (!this.keys || !issuer || !audience) {
      throw new ServiceUnavailableException("El acceso a expedientes aún no está configurado.");
    }

    const request = context.switchToHttp().getRequest<AuthRequest>();
    const token = /^Bearer ([\w.-]+)$/i.exec(request.headers.authorization ?? "")?.[1];
    if (!token || token.length > 8_192) throw new UnauthorizedException("Se requiere un token de acceso válido.");

    try {
      const { payload, protectedHeader } = await jwtVerify(token, this.keys, {
        issuer,
        audience,
        algorithms: ["RS256"],
        requiredClaims: ["exp", "sub"],
      });
      // JWT de acceso RFC 9068 o token de acceso Cognito con audiencia vinculada a la API.
      if (!(protectedHeader.typ?.toLowerCase() === "at+jwt" || payload.token_use === "access") || !payload.sub) {
        throw new Error("Token de acceso inválido");
      }
      request.identity = { issuer, subject: payload.sub };
      return true;
    } catch {
      throw new UnauthorizedException("Se requiere un token de acceso válido.");
    }
  }
}
