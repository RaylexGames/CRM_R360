import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module.js";
import { loadEnvironment } from "./environment.js";

async function bootstrap() {
  const environment = loadEnvironment();
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix("api/v1");
  app.enableShutdownHooks();

  if (environment.SWAGGER_ENABLED === "true") {
    const spec = new DocumentBuilder()
      .setTitle("CRM Legal R360")
      .setDescription("API REST de CRM Legal R360")
      .setVersion("1.0")
      .addBearerAuth()
      .build();
    SwaggerModule.setup("docs", app, () => SwaggerModule.createDocument(app, spec));
  }

  await app.listen(environment.API_PORT, environment.API_HOST);
}

void bootstrap().catch(() => {
  console.error("No se pudo iniciar la API. Revisa la configuración y el puerto.");
  process.exitCode = 1;
});
