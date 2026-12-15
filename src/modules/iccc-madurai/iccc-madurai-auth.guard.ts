import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';

@Injectable()
export class IcccMaduraiAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const expected = process.env.ICCC_MADURAI_TOKEN;

    const token =
      request.headers['authorization']?.replace('Bearer ', '') ??
      request.headers['x-iccc-token'];

    if (!expected || !token || token !== expected) {
      throw new UnauthorizedException('Invalid or missing ICCC Madurai token');
    }

    return true;
  }
}
