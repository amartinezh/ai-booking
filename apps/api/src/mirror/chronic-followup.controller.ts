import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { CurrentTenant } from '../common/current-tenant.decorator';
import {
  CurrentUser,
  type JwtUserPayload,
} from '../common/current-user.decorator';
import { ChronicFollowupService } from './chronic-followup.service';

type Clinica = string | null | undefined;

function exigir(organizationId: Clinica): string {
  if (!organizationId) throw new ForbiddenException('Sin clínica.');
  return organizationId;
}

/**
 * 🫀 Seguimiento de crónicos (docs/PLAN_CRONICOS.md), solo para el administrador
 * de la clínica. Fuera de `/mirror` a propósito: el proxy deja salir a internet
 * `/api/mirror*`, que es del agente. La clínica y el usuario salen del TOKEN.
 */
@Controller('chronic-followup')
@UseGuards(RolesGuard)
export class ChronicFollowupController {
  constructor(private readonly cronicos: ChronicFollowupService) {}

  @Get('lists')
  @Roles('ORG_ADMIN')
  listados(@CurrentTenant() org: Clinica) {
    return this.cronicos.listados(exigir(org));
  }

  @Post('lists')
  @Roles('ORG_ADMIN')
  cargar(
    @CurrentTenant() org: Clinica,
    @CurrentUser() user: JwtUserPayload,
    @Body() body: { nombre?: unknown; pacientes?: unknown },
  ) {
    return this.cronicos.cargar(exigir(org), user.userId, body);
  }

  @Get('lists/:id')
  @Roles('ORG_ADMIN')
  seguimiento(
    @CurrentTenant() org: Clinica,
    @CurrentUser() user: JwtUserPayload,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.cronicos.seguimiento(exigir(org), user.userId, id);
  }

  @Patch('lists/:id')
  @Roles('ORG_ADMIN')
  cambiarExamenes(
    @CurrentTenant() org: Clinica,
    @CurrentUser() user: JwtUserPayload,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: { examenes?: unknown },
  ) {
    return this.cronicos.cambiarExamenes(
      exigir(org),
      user.userId,
      id,
      body?.examenes,
    );
  }

  @Post('lists/:id/exported')
  @Roles('ORG_ADMIN')
  descargado(
    @CurrentTenant() org: Clinica,
    @CurrentUser() user: JwtUserPayload,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: { personas?: unknown },
  ) {
    return this.cronicos.anotarDescarga(
      exigir(org),
      user.userId,
      id,
      body?.personas,
    );
  }

  @Delete('lists/:id')
  @Roles('ORG_ADMIN')
  borrar(
    @CurrentTenant() org: Clinica,
    @CurrentUser() user: JwtUserPayload,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.cronicos.borrar(exigir(org), user.userId, id);
  }
}
