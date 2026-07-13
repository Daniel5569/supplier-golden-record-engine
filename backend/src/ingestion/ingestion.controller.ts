import { Body, Controller, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { IngestionService } from './ingestion.service';
import { RawSupplierRow } from './raw-supplier-row';
import { SCRAPED_FIXTURE } from './scraped-fixture.data';

@Controller('ingestion')
export class IngestionController {
  constructor(private readonly ingestion: IngestionService) {}

  /** Source 1: ERP export, uploaded as CSV. */
  @Post('csv')
  @UseInterceptors(FileInterceptor('file'))
  async ingestCsv(@UploadedFile() file: Express.Multer.File) {
    const rows = this.ingestion.parseCsv(file.buffer);
    return this.ingestion.ingestRows(rows, 'erp_csv');
  }

  /** Source 2: third-party data provider, pushed as JSON. */
  @Post('provider')
  async ingestProvider(@Body() body: RawSupplierRow | RawSupplierRow[]) {
    const rows = Array.isArray(body) ? body : [body];
    return this.ingestion.ingestRows(rows, 'data_provider');
  }

  /** Source 3: manually scraped batch. Body is optional; falls back to a bundled fixture. */
  @Post('scraped')
  async ingestScraped(@Body() body: { rows?: RawSupplierRow[] }) {
    const rows = body?.rows?.length ? body.rows : SCRAPED_FIXTURE;
    return this.ingestion.ingestRows(rows, 'scraped');
  }
}
