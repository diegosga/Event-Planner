import { Module } from '@nestjs/common';
import { CaslService } from './casl.service';
import { CaslAbilityService } from './casl-ability/casl-ability.service';

@Module({
  providers: [CaslService, CaslAbilityService]
})
export class CaslModule {}
