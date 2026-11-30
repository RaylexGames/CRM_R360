import { Injectable, Module, OnApplicationShutdown } from "@nestjs/common";
import { createDatabaseClient } from "@r360/database";
import { loadEnvironment } from "./environment.js";

@Injectable()
export class DatabaseService implements OnApplicationShutdown {
  readonly client = createDatabaseClient(loadEnvironment().DATABASE_URL);

  async onApplicationShutdown() {
    await this.client.$disconnect();
  }
}

@Module({ providers: [DatabaseService], exports: [DatabaseService] })
export class DatabaseModule {}
