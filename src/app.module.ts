import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { IcccModule } from './modules/iccc-tiruppur/iccc.module';
import { IcccMaduraiModule } from './modules/iccc-madurai/iccc-madurai.module';
import { PrismaModule } from './prisma/prisma.module';
import { MqttModule } from './configs/mqtt/mqtt.module';
// import { SftpModule } from './configs/sftp/sftp.module';




@Module({
  imports: [
    ConfigModule.forRoot({}), 
    IcccModule,
    IcccMaduraiModule,
    PrismaModule,
    MqttModule,
    // SftpModule
  ],
})
export class AppModule {}