import { writeFile } from 'node:fs/promises';
import { NestFactory } from '@nestjs/core';
import { stringify } from 'yaml';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

async function exportOpenApi(): Promise<void> {
  const app = await NestFactory.create(AppModule, { logger: false });
  const document = configureApp(app);

  await writeFile('openapi/openapi.yaml', stringify(document));
  await app.close();
}

void exportOpenApi().catch((error: unknown) => {
  console.error('Failed to export OpenAPI document', error);
  process.exitCode = 1;
});
