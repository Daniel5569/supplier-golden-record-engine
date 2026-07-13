import { Controller, Get, Param } from '@nestjs/common';
import { SuppliersService } from './suppliers.service';

@Controller('suppliers')
export class SuppliersController {
  constructor(private readonly suppliers: SuppliersService) {}

  @Get('metrics')
  metrics() {
    return this.suppliers.metrics();
  }

  @Get()
  list() {
    return this.suppliers.list();
  }

  @Get(':id')
  detail(@Param('id') id: string) {
    return this.suppliers.detail(id);
  }
}
