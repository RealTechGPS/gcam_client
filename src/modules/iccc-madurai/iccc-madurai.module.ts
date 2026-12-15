import { Module } from '@nestjs/common';
import { IcccMaduraiController } from './iccc-madurai.controller';
import { IcccMaduraiService } from './iccc-madurai.service';

@Module({
  controllers: [IcccMaduraiController],
  providers: [IcccMaduraiService],
})
export class IcccMaduraiModule {}
