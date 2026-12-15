import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { MqttService } from 'src/configs/mqtt/mqtt.service';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import {
  IST,
  FTP_URL_LATEST,
  shapeMotionLog,
  shapeVideoLog,
  resolveBaseUrl,
} from 'src/common/helpers/log-shape.helper';

dayjs.extend(utc);
dayjs.extend(timezone);

const ORG_ID = 10;
const MAX_DAYS = 31;

// ── Date range validator — all comparisons in IST ─────────────────
const validateDateRange = (from: string, to: string) => {
  if (!from || !to) {
    throw new BadRequestException('Both from and to dates are required');
  }

  const fromD = dayjs(from).tz(IST);
  const toD = dayjs(to).tz(IST);

  if (!fromD.isValid() || !toD.isValid()) {
    throw new BadRequestException(
      'Invalid date format. Use ISO format with timezone.',
    );
  }

  if (toD.isBefore(fromD)) {
    throw new BadRequestException(
      '"to" date must be greater than or equal to "from" date',
    );
  }

  if (toD.diff(fromD, 'day', true) > MAX_DAYS) {
    throw new BadRequestException(`Date range cannot exceed ${MAX_DAYS} days`);
  }

  return {
    fromUTC: fromD.utc().toDate(),
    toUTC: toD.utc().toDate(),
  };
};

@Injectable()
export class IcccMaduraiService {
  constructor(
    private prisma: PrismaService,
    private mqttService: MqttService,
  ) {}

  // ── Guard: imei must belong to org 10 (Madurai) ──────────────────
  private async resolveDevice(imei: string): Promise<{ imei: string }> {
    const device = await this.prisma.device.findUnique({
      where: { imei, is_active: true },
      select: { imei: true, organization_id: true },
    });

    if (!device) throw new NotFoundException('Device not found');
    if (device.organization_id !== ORG_ID) {
      throw new ForbiddenException(
        'Device does not belong to this organization',
      );
    }

    return { imei: device.imei };
  }

  // GET - /iccc-madurai/devices
  async getDevices() {
    const org = await this.prisma.organization.findUnique({
      where: { id: ORG_ID },
      select: {
        Site: {
          select: {
            name: true,
            location: true,
            Device: {
              select: {
                imei: true,
                name: true,
                location: true,
                LatestLog: {
                  select: {
                    motion_log: true,
                    motion_log_time: true,
                    vehicle_detection_log: true,
                    vehicle_detection_log_time: true,
                    update_at: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    const data = {
      ...org,
      Site: org?.Site?.map((site) => ({
        ...site,
        Device: site.Device.map((device) => {
          const log = device.LatestLog;

          return {
            imei: device.imei,
            name: device.name,
            location: device.location,
            LatestLog: log
              ? {
                  motion_log: shapeMotionLog(log.motion_log, FTP_URL_LATEST),
                  motion_log_time: log.motion_log_time,

                  vehicle_detection_log: shapeVideoLog(
                    log.vehicle_detection_log,
                    FTP_URL_LATEST,
                  ),
                  vehicle_detection_log_time: log.vehicle_detection_log_time,
                  updated_at: log.update_at,
                }
              : null,
          };
        }),
      })),
    };

    return { status: 'success', data };
  }

  // POST - /iccc-madurai/report/vehicle_logs
  async getVehicleDetectionLogs(imei: string, from: string, to: string) {
    const { fromUTC, toUTC } = validateDateRange(from, to);
    const { imei: deviceImei } = await this.resolveDevice(imei);

    const logs = await this.prisma.vehicleDetectionLog.findMany({
      where: {
        imei: deviceImei,
        time: { gte: fromUTC, lte: toUTC },
      },
      select: { time: true, data: true },
      orderBy: { time: 'desc' },
    });

    const data = logs.map((log) => ({
      time: log.time,
      data: shapeVideoLog(log.data, resolveBaseUrl(log.time)),
    }));

    return { status: 'success', data };
  }

  // POST - /iccc-madurai/report/person_logs
  async getMotionLogs(imei: string, from: string, to: string) {
    const { fromUTC, toUTC } = validateDateRange(from, to);
    const { imei: deviceImei } = await this.resolveDevice(imei);

    const logs = await this.prisma.motionLog.findMany({
      where: {
        imei: deviceImei,
        time: { gte: fromUTC, lte: toUTC },
      },
      select: { time: true, data: true },
      orderBy: { time: 'desc' },
    });

    const data = logs.map((log) => ({
      time: log.time,
      data: shapeMotionLog(log.data, resolveBaseUrl(log.time)),
    }));

    return { status: 'success', data };
  }

  // POST - /iccc-madurai/report/device_response_logs
  async getDeviceResponseLogs(
    imei: string,
    from: string,
    to: string,
    event?: string,
  ) {
    const { fromUTC, toUTC } = validateDateRange(from, to);
    const { imei: deviceImei } = await this.resolveDevice(imei);

    const whereClause: any = {
      imei: deviceImei,
      time: { gte: fromUTC, lte: toUTC },
    };

    if (event && event !== 'all') {
      whereClause.event = event;
    }

    const logs = await this.prisma.deviceResponses.findMany({
      where: whereClause,
      select: {
        time: true,
        event: true,
        data: true,
        received_at: true,
      },
      orderBy: { time: 'desc' },
    });

    const data = logs.map((log) => ({
      time: log.time,
      event: log.event,
      data: log.data,
      received_at: log.received_at,
    }));

    return { status: 'success', data };
  }

  // POST - /iccc-madurai/cloudflare/restart
  // async restartDevice(imei: string) {
  //   if (!imei) {
  //     throw new BadRequestException('IMEI is required');
  //   }

  //   // Validate device belongs to Organization 10
  //   const { imei: deviceImei } = await this.resolveDevice(imei);

  //   const topic = `${deviceImei}/command`;

  //   const payload = {
  //     command: 'Cloudflare Tunnel Restart',
  //     token: process.env.GCAM_SECRET_TOKEN || 'GCAM_SECRET_123',
  //   };

  //   this.mqttService.publish(topic, payload);

  //   return {
  //     status: 'success',
  //     message: 'Cloudflare Tunnel restart command sent successfully',
  //     imei: deviceImei,
  //   };
  // }
}
