import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { CurrentTenant } from '../common/current-tenant.decorator';
import {
  CurrentUser,
  type JwtUserPayload,
} from '../common/current-user.decorator';
import { ClinicalAttentionService } from './clinical-attention.service';
import { ClinicalAssistantService } from './clinical-assistant.service';

type Clinica = string | null | undefined;

function exigir(organizationId: Clinica): string {
  if (!organizationId) throw new ForbiddenException('Sin clínica.');
  return organizationId;
}

/**
 * 🩺 La atención que escribe el médico, en modo ensayo
 * (docs/PLAN_ATENCION_MEDICA.md, Fase 2). Fuera de `/mirror` a propósito: el
 * proxy deja salir a internet `/api/mirror*`. La clínica y el médico salen del
 * TOKEN.
 */
@Controller('clinical-attention')
@UseGuards(RolesGuard)
@Roles('DOCTOR')
export class ClinicalAttentionController {
  constructor(
    private readonly atenciones: ClinicalAttentionService,
    private readonly asistente: ClinicalAssistantService,
  ) {}

  @Get('catalogs/:kind')
  buscar(
    @CurrentTenant() org: Clinica,
    @CurrentUser() user: JwtUserPayload,
    @Param('kind') kind: string,
    @Query('q') q: string,
  ) {
    return this.atenciones.buscarEnCatalogo(exigir(org), user.userId, kind, q);
  }

  @Get('appointments/:id')
  ver(
    @CurrentTenant() org: Clinica,
    @CurrentUser() user: JwtUserPayload,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.atenciones.ver(exigir(org), user.userId, id);
  }

  @Put('appointments/:id')
  guardar(
    @CurrentTenant() org: Clinica,
    @CurrentUser() user: JwtUserPayload,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body()
    body: { plantilla?: unknown; revision?: unknown; contenido?: unknown },
  ) {
    return this.atenciones.guardar(exigir(org), user.userId, id, body);
  }

  @Post('appointments/:id/finish')
  @HttpCode(200)
  terminar(
    @CurrentTenant() org: Clinica,
    @CurrentUser() user: JwtUserPayload,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: { revision?: unknown },
  ) {
    return this.atenciones.terminar(
      exigir(org),
      user.userId,
      id,
      body?.revision,
    );
  }

  @Post('appointments/:id/reopen')
  @HttpCode(200)
  reabrir(
    @CurrentTenant() org: Clinica,
    @CurrentUser() user: JwtUserPayload,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: { revision?: unknown },
  ) {
    return this.atenciones.reabrir(
      exigir(org),
      user.userId,
      id,
      body?.revision,
    );
  }

  @Delete('appointments/:id')
  @HttpCode(204)
  descartar(
    @CurrentTenant() org: Clinica,
    @CurrentUser() user: JwtUserPayload,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.atenciones.descartar(exigir(org), user.userId, id);
  }

  @Post('appointments/:id/assistant/transcribe')
  @HttpCode(200)
  transcribir(
    @CurrentTenant() org: Clinica,
    @CurrentUser() user: JwtUserPayload,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: { audioBase64?: unknown; mimeType?: unknown },
  ) {
    return this.asistente.transcribir(exigir(org), user.userId, id, body);
  }

  @Post('appointments/:id/assistant/fill')
  @HttpCode(200)
  llenar(
    @CurrentTenant() org: Clinica,
    @CurrentUser() user: JwtUserPayload,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: { texto?: unknown },
  ) {
    return this.asistente.llenar(exigir(org), user.userId, id, body);
  }

  @Post('appointments/:id/assistant/analyze')
  @HttpCode(200)
  analizar(
    @CurrentTenant() org: Clinica,
    @CurrentUser() user: JwtUserPayload,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: { mensajes?: unknown },
  ) {
    return this.asistente.analizar(exigir(org), user.userId, id, body);
  }
}
