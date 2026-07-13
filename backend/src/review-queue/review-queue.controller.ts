import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ReviewQueueService } from './review-queue.service';

@Controller('review-queue')
export class ReviewQueueController {
  constructor(private readonly reviewQueue: ReviewQueueService) {}

  @Get()
  list() {
    return this.reviewQueue.list();
  }

  @Post(':id/accept')
  accept(@Param('id') id: string) {
    return this.reviewQueue.accept(id);
  }

  @Post(':id/reject')
  reject(@Param('id') id: string) {
    return this.reviewQueue.reject(id);
  }

  @Post(':id/modify')
  modify(@Param('id') id: string, @Body('value') value: string) {
    return this.reviewQueue.modify(id, value);
  }
}
