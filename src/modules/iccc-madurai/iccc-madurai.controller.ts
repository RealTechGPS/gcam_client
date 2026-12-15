import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { IcccMaduraiService } from './iccc-madurai.service';
import { IcccMaduraiAuthGuard } from './iccc-madurai-auth.guard';

class LogsDto {
  imei!: string;
  from!: string;
  to!: string;
  event?: string;
}

@Controller('iccc-madurai')
@UseGuards(IcccMaduraiAuthGuard)
export class IcccMaduraiController {
  constructor(private readonly icccMaduraiService: IcccMaduraiService) {}

  @Get('devices')
  getDevices() {
    return this.icccMaduraiService.getDevices();
  }

  @Post('report/person_logs')
  getPersonLogs(@Body() body: LogsDto) {
    return this.icccMaduraiService.getMotionLogs(body.imei, body.from, body.to);
  }

  @Post('report/vehicle_logs')
  getVehicleLogs(@Body() body: LogsDto) {
    return this.icccMaduraiService.getVehicleDetectionLogs(
      body.imei,
      body.from,
      body.to,
    );
  }

  // Device response event logs (filter by event if provided, e.g. "warning_audio_played")
  @Post('report/device_response_logs')
  getDeviceResponseLogs(@Body() body: LogsDto) {
    return this.icccMaduraiService.getDeviceResponseLogs(
      body.imei,
      body.from,
      body.to,
      body.event,
    );
  }

  // // Cloudflare refresh
  // @Post('cloudflare/restart')
  // restartDevice(@Body() body: { imei: string }) {
  //   return this.icccMaduraiService.restartDevice(body.imei);
  // }

  // // Alias for backward compatibility
  // @Post('report/warning_logs')
  // getWarningLogs(@Body() body: LogsDto) {
  //   return this.icccMaduraiService.getDeviceResponseLogs(
  //     body.imei,
  //     body.from,
  //     body.to,
  //     body.event || 'warning_audio_played',
  //   );
  // }
}
