import {
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { CurrentTenant } from '../common/current-tenant.decorator';
import {
  CurrentUser,
  type JwtUserPayload,
} from '../common/current-user.decorator';
import { ClinicalHistoryService } from './clinical-history.service';

/**
 * 🩺 La historia del hospital, para el médico de la cita. Fuera de `/mirror` a
 * propósito: el proxy deja salir a internet `/api/mirror*`, que es del agente.
 * La clínica y el médico salen del TOKEN.
 */
@Controller('clinical-history')
@UseGuards(RolesGuard)
export class ClinicalHistoryController {
  constructor(private readonly historias: ClinicalHistoryService) {}

  @Get('appointments/:id')
  @Roles('DOCTOR')
  listar(
    @CurrentTenant() organizationId: string | null | undefined,
    @CurrentUser() user: JwtUserPayload,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    if (!organizationId) throw new ForbiddenException('Sin clínica.');
    return this.historias.listarPorCita(organizationId, user.userId, id);
  }

  @Get('appointments/:id/background')
  @Roles('DOCTOR')
  antecedentes(
    @CurrentTenant() organizationId: string | null | undefined,
    @CurrentUser() user: JwtUserPayload,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    if (!organizationId) throw new ForbiddenException('Sin clínica.');
    return this.historias.antecedentesDeLaCita(organizationId, user.userId, id);
  }

  @Get('appointments/:id/records/:recordId')
  @Roles('DOCTOR')
  abrir(
    @CurrentTenant() organizationId: string | null | undefined,
    @CurrentUser() user: JwtUserPayload,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('recordId', new ParseUUIDPipe()) recordId: string,
  ) {
    if (!organizationId) throw new ForbiddenException('Sin clínica.');
    return this.historias.abrir(organizationId, user.userId, id, recordId);
  }
}
