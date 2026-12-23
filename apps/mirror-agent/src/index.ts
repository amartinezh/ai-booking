/**
 * Punto de entrada del agente — SOLO CABLEADO.
 *
 * Este archivo está fuera de la medición de cobertura (`collectCoverageFrom`
 * en package.json), y eso es una regla, no una excepción: lee la config, elige
 * el driver, arma el motor y lanza cuatro bucles infinitos. Un `for(;;)` no se
 * puede cubrir de forma honesta, y forzarlo produciría pruebas que solo suben
 * un número.
 *
 * La regla que lo hace aceptable: CUALQUIER COSA CON LÓGICA SALE DE AQUÍ. Cada
 * vez que aparece una decisión, se extrae a `core/` y se prueba allí. Ya pasó
 * tres veces:
 *
 *   · `runOutbound`/`runInbound` (core/sync-cycle.ts) — que un fallo en una
 *     dirección no impida que la otra corra.
 *   · `runOutboundConFreno` (core/sync-cycle.ts) — que con el circuito abierto
 *     no se toque el HIS, y que estar frenado no cuente como fallo.
 *   · `recorrerAgenda` (core/agenda-sweep.ts) — que cada día se suba como una
 *     foto completa y que un `OFF` corte el barrido en seco.
 *
 * Si vuelve a crecer con un `if` que merezca una prueba, ese `if` no va aquí.
 */
import * as path from 'path';
import { loadConfig } from './config';
import { HttpMirrorApiClient } from './core/mirror-api-client';
import { FileAgentStateStore } from './core/file-agent-state-store';
import { MirrorEngine } from './core/engine';
import {
  describirVersionDelAgente,
  versionDelAgente,
} from './core/version-agente';
import { FailureReporter } from './core/failure-reporter';
import { runOutboundConFreno, runInbound } from './core/sync-cycle';
import { recorrerAgenda } from './core/agenda-sweep';
import { CircuitBreaker } from './core/circuit-breaker';
import { CntSanVicenteAnsermaDriver } from './drivers/cnt-sanvicente-anserma';
import type { HisDriver } from './core/driver.interface';

/**
 * Punto de entrada del agente. Selecciona el driver por `driverKey` —
 * hoy solo existe uno; un segundo hospital agrega una entrada aquí sin
 * tocar nada más de este archivo ni de core/.
 */
function selectDriver(driverKey: string): HisDriver {
  switch (driverKey) {
    case 'cnt-sanvicente-anserma':
      return new CntSanVicenteAnsermaDriver();
    default:
      throw new Error(`driverKey desconocido: ${driverKey}`);
  }
}

async function main() {
  const config = loadConfig();
  const apiClient = new HttpMirrorApiClient(
    config.mirrorApiUrl,
    config.agentToken,
  );

  // El driverKey real viaja embebido en el propio agentToken del lado del
  // servidor (ver mirror-token.util.ts) — el agente igual necesita saberlo
  // localmente para elegir qué clase instanciar. Se configura junto al
  // token al instalar el agente (mismo valor que HospitalMirrorConfig.driverKey).
  const driverKey = process.env.MIRROR_DRIVER_KEY;
  if (!driverKey) {
    throw new Error('MIRROR_DRIVER_KEY no está configurado.');
  }

  const driver = selectDriver(driverKey);

  // El estado va a DISCO, no a memoria.
  //
  // El cursor de detección es una foto del HIS. Perderla en un reinicio no
  // provoca reprocesos: provoca CEGUERA. El agente toma una foto nueva que ya
  // incluye lo ocurrido mientras estaba caído y no lo reporta jamás — un
  // reinicio para parches y una cita agendada en ventanilla desaparecen del
  // lado de AgenIA, que sigue ofreciendo ese cupo por WhatsApp.
  //
  // Por defecto cae en `data/` bajo el WorkingDirectory del servicio, que es
  // exactamente el único directorio que la unidad systemd deja escribir
  // (ReadWritePaths=/opt/agenia-mirror-agent/data).
  const state = new FileAgentStateStore(
    process.env.MIRROR_STATE_FILE ??
      path.join(process.cwd(), 'data', 'state.json'),
    (m) => console.warn(m),
  );
  await state.cargar();

  // 🏷️ La huella del archivo que corre: el Espejo la muestra para confirmar que
  // una actualización quedó instalada.
  const version = versionDelAgente();
  const engine = new MirrorEngine(
    apiClient,
    driver,
    state,
    config.driverVersion,
    version,
  );

  console.log(
    `[mirror-agent] arrancando con driver "${driverKey}" (${describirVersionDelAgente(version)})...`,
  );
  await engine.handshake();
  console.log('[mirror-agent] handshake OK, entrando al loop de sync.');

  // Contadores por dirección: el heartbeat los suma para reportar la salud.
  let erroresSalida = 0;
  let erroresEntrada = 0;
  // Amortigua los fallos repetidos: el driver falla igual en cada vuelta
  // mientras la causa siga ahi, y sin esto el log se vuelve inservible.
  const reporter = new FailureReporter((line) => console.error(line));

  // Las dos direcciones corren en BUCLES INDEPENDIENTES, no en un ciclo
  // compartido.
  //
  // El pull usa long-poll: cada vuelta puede tardar 25 s esperando eventos.
  // Con un ciclo único, aunque las dos llamadas salieran en paralelo, la
  // vuelta terminaba cuando acababa la más lenta — así que la lectura DESDE
  // el HIS solo ocurría cada ~25 s y una cita agendada en el hospital seguía
  // ofreciéndose por WhatsApp mientras tanto. Se detectó probándolo contra el
  // mock: el agente no reportaba el cambio porque no llegaba a mirarlo.
  const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const mensajeDeError = (e: unknown) =>
    e instanceof Error ? e.message : String(e);

  // Modo seguro: si el HIS lleva rato rechazando todo, se deja de intentar en
  // vez de quemar los diez intentos que separan cada evento del dead-letter.
  // Un reinicio de veinte minutos del SQL Server no debería mandar media cola
  // a dead-letter por un problema que ya se resolvió solo.
  const breaker = new CircuitBreaker();

  const bucleSalida = async () => {
    for (;;) {
      const r = await runOutboundConFreno(engine, reporter, breaker);
      if (r.frenado) {
        await dormir(config.pollIntervalMs);
        continue;
      }
      if (r.applied > 0) {
        console.log(
          `[mirror-agent] AgenIA->HIS: ${r.applied} evento(s) aplicados.`,
        );
      }
      if (r.skipped > 0) {
        // No es un error: son entidades que este driver no espeja (SLOT, por
        // ejemplo). Se dice igual, para que "no llegó al HIS" nunca sea una
        // sorpresa sin rastro en el log.
        console.log(
          `[mirror-agent] AgenIA->HIS: ${r.skipped} evento(s) omitidos (tipo no espejado por este driver).`,
        );
      }
      erroresSalida = r.hadErrors ? erroresSalida + 1 : 0;
      await dormir(config.pollIntervalMs);
    }
  };

  const bucleEntrada = async () => {
    for (;;) {
      const r = await runInbound(engine, reporter);
      if (r.pushed > 0) {
        const noAplicados =
          r.noAplicados > 0 ? `, ${r.noAplicados} SIN aplicar` : '';
        console.log(
          `[mirror-agent] HIS->AgenIA: ${r.pushed} cambio(s) subidos${noAplicados}.`,
        );
      }
      erroresEntrada = r.hadErrors ? erroresEntrada + 1 : 0;
      await dormir(config.inboundIntervalMs);
    }
  };

  const bucleAgenda = async () => {
    await dormir(config.availabilityDelayMs);
    let ultimaCompleta = 0;
    for (;;) {
      try {
        const completa =
          Date.now() - ultimaCompleta >= config.availabilityCompletaMs;
        const dias = completa
          ? config.availabilityDias
          : config.availabilityDiasCercanos;
        const r = await recorrerAgenda(engine, { dias });
        if (completa) ultimaCompleta = Date.now();

        if (r.modo === 'OFF') {
          // No es un fallo: el hospital todavía no cedió su agenda. Se dice
          // una vez por vuelta y el amortiguador evita que inunde el log.
          reporter.report(
            'agenda',
            'availabilityMode=OFF: la agenda de AgenIA sigue siendo la suya, no la del hospital.',
          );
        } else if (r.diasConError > 0) {
          // Que el barrido siga no significa que esté bien: se dice cuántos
          // días quedaron sin sincronizar y por qué.
          reporter.report(
            'agenda',
            `${r.diasConError} de ${dias} día(s) no se pudieron sincronizar. ` +
              `Primer motivo: ${r.primerError ?? 'sin detalle'}`,
          );
        } else {
          // Pasada limpia: un fallo igual más adelante se vuelve a escribir.
          reporter.reset('agenda');
          if (r.creados || r.borrados || r.conflictos) {
            const sombra =
              r.modo === 'SHADOW' ? ' (modo sombra, sin escribir)' : '';
            console.log(
              `[mirror-agent] agenda${sombra}: +${r.creados} cupo(s), -${r.borrados}, ` +
                `${r.conflictos} conflicto(s), ${r.dias} día(s) repasados.`,
            );
          }
        }
      } catch (error) {
        reporter.report('agenda', mensajeDeError(error));
      }
      await dormir(config.availabilityIntervalMs);
    }
  };

  // El catálogo del hospital, para que alguien pueda homologarlo. Sin esas
  // equivalencias no se genera un solo cupo ni sale ni entra una sola cita.
  //
  // Una vez al arrancar y luego una vez al día: un médico nuevo del hospital no
  // aparece cada minuto, pero el conjunto SÍ se mueve (30 médicos con turnos
  // futuros en una corrida, 25 al día siguiente), así que no basta con hacerlo
  // el primer día y olvidarse.
  const bucleCatalogo = async () => {
    await dormir(config.catalogDelayMs);
    for (;;) {
      try {
        const r = await engine.syncCatalog();
        for (const c of r) {
          const pendientes = c.total - c.homologated;
          console.log(
            `[mirror-agent] catálogo ${c.kind}: ${c.total} del hospital, ` +
              `${c.homologated} homologado(s)` +
              (pendientes > 0 ? `, ${pendientes} SIN homologar` : '') +
              (c.created > 0 ? ` (${c.created} nuevo/s)` : '') +
              '.',
          );
        }
      } catch (error) {
        reporter.report('catálogo', mensajeDeError(error));
      }
      await dormir(config.catalogIntervalMs);
    }
  };

  // 🌾 Sábados solo para la zona rural: la lista de pacientes rurales. Con la
  // regla apagada (lo de fábrica) cada vuelta es una pregunta a AgenIA y no toca
  // el HIS; encendida, la lista sale como mucho una vez al día.
  const bucleZonaRural = async () => {
    await dormir(config.ruralZoneDelayMs);
    for (;;) {
      try {
        const r = await engine.syncRuralZone();
        if (!r.skipped && r.enviados !== undefined) {
          console.log(
            `[mirror-agent] zona rural: ${r.enviados} documento(s) enviados` +
              (r.total !== undefined ? `, ${r.total} en la lista` : '') +
              (r.conservada ? ' (vino vacía: se conservó la anterior)' : '') +
              '.',
          );
        }
        reporter.reset('zona rural');
      } catch (error) {
        reporter.report('zona rural', mensajeDeError(error));
      }
      await dormir(config.ruralZoneIntervalMs);
    }
  };

  // Avisos masivos, Fase 2 (fuente espejo) — EXCLUSIVO del driver
  // cnt-sanvicente-anserma. Ver PLAN_AVISOS_MASIVOS.md §5.
  //
  // Sin espera inicial (a diferencia de catálogo/agenda/reconciliación): una
  // petición de aviso la acaba de crear un humano desde la pantalla y está
  // esperando la respuesta — no tiene sentido hacerlo esperar un "delay" de
  // arranque pensado para barridos de fondo.
  //
  // `engine.syncNoticeRequests()` ya decide todo lo que hay que decidir: si
  // este driver ni siquiera implementa avisos (`skipped: true`, cualquier
  // driver que no sea cnt-sanvicente-anserma), y si algo falló con UNA
  // petición sin tumbar las demás de la misma vuelta.
  const bucleAvisos = async () => {
    for (;;) {
      try {
        const r = await engine.syncNoticeRequests();
        if (!r.skipped && r.processed > 0) {
          console.log(
            `[mirror-agent] avisos masivos: ${r.processed} petición(es) resuelta(s)` +
              (r.errores > 0 ? `, ${r.errores} con error` : '') +
              '.',
          );
        }
        if (r.errores > 0) {
          reporter.report(
            'avisos masivos',
            `${r.errores} petición(es) no se pudieron resolver. Primer motivo: ${r.primerError ?? 'sin detalle'}`,
          );
        }
      } catch (error) {
        reporter.report('avisos masivos', mensajeDeError(error));
      }
      await dormir(config.noticeIntervalMs);
    }
  };

  // Consulta en vivo al HIS (rastreo de paciente, Fase 2; plan §7).
  //
  // Sin espera inicial y con un intervalo corto: quien pidió la consulta está
  // mirando la pantalla, que se rinde a los 30 s. Con el interruptor de la
  // clínica apagado (el estado por defecto) la API responde vacío y cada vuelta
  // cuesta una lectura mínima. `engine.syncLookupRequests()` ya decide todo lo
  // que hay que decidir: si este driver ni siquiera la implementa, y qué hacer
  // cuando una petición falla (avisarle a la pantalla, sin tumbar las demás).
  const bucleConsultas = async () => {
    for (;;) {
      try {
        const r = await engine.syncLookupRequests();
        if (!r.skipped && (r.processed > 0 || r.errores > 0)) {
          console.log(
            `[mirror-agent] consulta en vivo: ${r.processed} petición(es) resuelta(s)` +
              (r.errores > 0 ? `, ${r.errores} con error` : '') +
              '.',
          );
        }
        if (r.errores > 0) {
          reporter.report(
            'consulta en vivo',
            `${r.errores} petición(es) no se pudieron resolver. Primer motivo: ${r.primerError ?? 'sin detalle'}`,
          );
        }
      } catch (error) {
        reporter.report('consulta en vivo', mensajeDeError(error));
      }
      await dormir(config.lookupIntervalMs);
    }
  };

  // Resumen de la atención (docs/PLAN_RESUMEN_ATENCION.md). Nace apagado: con
  // «Leer del hospital» apagado cada vuelta es una pregunta a AgenIA y no toca el
  // HIS. `engine.syncAttentionSummaries()` ya decide todo lo que hay que decidir.
  const bucleResumenes = async () => {
    for (;;) {
      try {
        const r = await engine.syncAttentionSummaries();
        engine.anotarResultadoDelResumen(null);
        if (
          !r.skipped &&
          !r.apagado &&
          (r.leidos > 0 || r.rechazados > 0 || r.releidos > 0)
        ) {
          console.log(
            `[mirror-agent] resumen de la atención: ${r.leidos} leído(s), ` +
              `${r.nuevos} nuevo(s), ${r.actualizados} actualizado(s)` +
              (r.releidos > 0
                ? `, ${r.releidos} releído(s) (${r.releidosConCambios} con cambios)`
                : '') +
              (r.rechazados > 0 ? `, ${r.rechazados} rechazado(s)` : '') +
              '.',
          );
        }
        if (r.rechazados > 0) {
          reporter.report(
            'resumen de la atención',
            `${r.rechazados} resumen(es) rechazado(s). Primer motivo: ${r.primerRechazo ?? 'sin detalle'}`,
          );
        } else {
          reporter.reset('resumen de la atención');
        }
      } catch (error) {
        // También va en el latido: la alerta «la lectura se detuvo» dice por qué.
        engine.anotarResultadoDelResumen(mensajeDeError(error));
        reporter.report('resumen de la atención', mensajeDeError(error));
      }
      await dormir(config.attentionSummaryIntervalMs);
    }
  };

  // Historia clínica para el médico (docs/PLAN_ATENCION_MEDICA.md, Fase 1).
  // Nace apagada: cada vuelta es una pregunta a AgenIA y no toca el HIS.
  const bucleHistorias = async () => {
    for (;;) {
      try {
        const r = await engine.syncClinicalHistory();
        if (r.pacientes > 0) {
          console.log(
            `[mirror-agent] historia clínica: ${r.pacientes} paciente(s), ` +
              `${r.nuevas} nueva(s), ${r.actualizadas} actualizada(s).`,
          );
        }
        if (r.fallidos > 0 || r.rechazadas > 0) {
          reporter.report(
            'historia clínica',
            `${r.fallidos} paciente(s) sin leer, ${r.rechazadas} historia(s) rechazada(s). Primer motivo: ${r.primerProblema ?? 'sin detalle'}`,
          );
        } else {
          reporter.reset('historia clínica');
        }
      } catch (error) {
        reporter.report('historia clínica', mensajeDeError(error));
      }
      await dormir(config.attentionSummaryIntervalMs);
    }
  };

  // Seguimiento de crónicos (docs/PLAN_CRONICOS.md). Mientras haya a quién
  // consultar, un grupo cada 30 segundos; al día, una pregunta cada 10 minutos.
  const bucleCronicos = async () => {
    let avisado = false;
    for (;;) {
      let consultados = 0;
      try {
        const r = await engine.syncChronicFollowup();
        consultados = r.consultados;
        if (consultados > 0)
          console.log(
            `[mirror-agent] crónicos: ${consultados} persona(s) consultada(s).`,
          );
        // Falta un permiso de TI: se dice una vez, no es una falla que se repita.
        if (!r.laboratorioLeido && !avisado) {
          avisado = true;
          console.warn(
            '[mirror-agent] crónicos: sin permiso sobre LABO_ADMINEXAMEN; no se sabe qué exámenes se hicieron (CRONICOS_LABORATORIO_PERMISOS_ESEHSVP.sql).',
          );
        }
        if (r.laboratorioLeido) avisado = false;
        reporter.reset('seguimiento de crónicos');
      } catch (error) {
        reporter.report('seguimiento de crónicos', mensajeDeError(error));
      }
      await dormir(consultados > 0 ? 30_000 : 10 * 60_000);
    }
  };

  // Catálogos para la atención médica (docs/PLAN_ATENCION_MEDICA.md, Fase 2).
  // Sin médicos en ensayo, cada vuelta es una pregunta a AgenIA y nada más.
  const bucleCatalogosClinicos = async () => {
    for (;;) {
      try {
        const r = await engine.syncClinicalCatalogs();
        if (r.leidos.length > 0)
          console.log(
            `[mirror-agent] catálogos clínicos: ${r.leidos.join(', ')}.`,
          );
        if (r.fallidos.length > 0) {
          reporter.report(
            'catálogos clínicos',
            `sin leer: ${r.fallidos.join(', ')}. Primer motivo: ${r.primerProblema ?? 'sin detalle'}`,
          );
        } else {
          reporter.reset('catálogos clínicos');
        }
      } catch (error) {
        reporter.report('catálogos clínicos', mensajeDeError(error));
      }
      await dormir(10 * 60_000);
    }
  };

  // Capa 5 del plan §6: la única defensa que detecta deriva silenciosa.
  //
  // Estaba a medias: el endpoint del servidor existía y NADIE lo llamaba. Es
  // decir, la defensa contra "todo pareció ir bien y aun así los dos sistemas
  // no coinciden" no corría nunca. Se comprobó en la VM: una cita que el
  // hospital agendó mientras el agente estaba caído quedó fuera de AgenIA para
  // siempre y ningún mecanismo la iba a encontrar.
  const bucleReconciliacion = async () => {
    await dormir(config.reconcileDelayMs);
    for (;;) {
      try {
        const from = new Date();
        const to = new Date(from.getTime() + config.reconcileDias * 86_400_000);
        const r = await engine.reconcile({ from, to });
        if (r.traidas) {
          const t = r.traidas;
          if (t.fallo) {
            reporter.report('citas por traer', t.fallo);
          } else {
            console.log(
              `[mirror-agent] citas por traer: ${t.pedidas} pedida(s), ` +
                `${t.enviadas} vigente(s) enviada(s), ${t.aplicadas} aplicada(s), ` +
                `${t.errores} con error.`,
            );
          }
        }
        if (r.inSync) {
          console.log(
            `[mirror-agent] reconciliación OK: ${r.inHis} cita(s), sin diferencias.`,
          );
        } else {
          // El detalle y la alerta los produce el servidor (queda en SyncAudit);
          // aquí se deja constancia en el journal de la VM, que es lo que mira
          // quien esté delante de la máquina.
          console.error(
            `[mirror-agent] 🚨 DERIVA: ${r.missingInHis.length} cita(s) que el ` +
              `hospital NO tiene y ${r.missingInAgenIA.length} que AgenIA desconoce.`,
          );
        }
      } catch (error) {
        reporter.report('reconciliación', mensajeDeError(error));
      }
      await dormir(config.reconcileIntervalMs);
    }
  };

  const bucleHeartbeat = async () => {
    for (;;) {
      await engine
        .sendHeartbeat(erroresSalida + erroresEntrada)
        .catch((err) => console.error('[mirror-agent] heartbeat falló:', err));
      await dormir(config.heartbeatIntervalMs);
    }
  };

  // Ninguno termina nunca; si alguno reventara, `Promise.all` propaga y el
  // proceso muere con un código distinto de cero para que systemd lo reinicie.
  // Carga inicial (plan §11, Fase 2): un barrido completo y salir. Se corre a
  // mano el día del arranque, con el servicio parado, para no esperar a que el
  // bucle recorra 400 días a su ritmo.
  if (process.argv.includes('--seed-inicial')) {
    console.log(
      `[mirror-agent] carga inicial: repasando ${config.availabilityDias} días de agenda...`,
    );
    const r = await recorrerAgenda(engine, { dias: config.availabilityDias });
    if (r.modo === 'OFF') {
      console.error(
        '[mirror-agent] availabilityMode=OFF — no se escribió nada. ' +
          'Ponlo en SHADOW (para comparar) o ON (para importar) antes de la carga inicial.',
      );
      process.exitCode = 1;
      return;
    }
    console.log(
      `[mirror-agent] carga inicial terminada (${r.modo}): +${r.creados} cupo(s), ` +
        `-${r.borrados}, ${r.conflictos} conflicto(s).`,
    );
    return;
  }

  await Promise.all([
    bucleSalida(),
    bucleEntrada(),
    bucleHeartbeat(),
    bucleReconciliacion(),
    bucleAgenda(),
    bucleCatalogo(),
    bucleZonaRural(),
    bucleAvisos(),
    bucleConsultas(),
    bucleResumenes(),
    bucleHistorias(),
    bucleCronicos(),
    bucleCatalogosClinicos(),
  ]);
}

main().catch((error) => {
  console.error('[mirror-agent] error fatal en el arranque:', error);
  process.exitCode = 1;
});
