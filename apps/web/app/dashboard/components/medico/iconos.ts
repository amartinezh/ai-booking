import {
    Activity,
    Baby,
    Bandage,
    Bean,
    BedDouble,
    Biohazard,
    Bone,
    Brain,
    Calculator,
    CalendarHeart,
    Candy,
    Cigarette,
    ClipboardCheck,
    Dna,
    Droplet,
    Droplets,
    Dumbbell,
    Ear,
    Eye,
    Fingerprint,
    FlaskConical,
    Gauge,
    GraduationCap,
    Hand,
    Heart,
    HeartPulse,
    History,
    Hospital,
    IdCard,
    Lightbulb,
    ListChecks,
    MessageCircle,
    MessageSquareQuote,
    Microscope,
    NotebookPen,
    Percent,
    PersonStanding,
    Pill,
    Route,
    Ruler,
    Salad,
    Scale,
    ScanFace,
    Scissors,
    Send,
    ShieldAlert,
    Smile,
    Stethoscope,
    Syringe,
    TestTube,
    TestTubes,
    Thermometer,
    UserRound,
    UsersRound,
    Utensils,
    Weight,
    Wind,
    type LucideIcon,
} from 'lucide-react';
import { normalizarBusqueda, type ExamenCronico } from '@agenia/shared';

/**
 * Qué icono lleva cada cosa en las pantallas del médico. Los nombres vienen del
 * sistema del hospital, así que se reconocen por palabra; lo que no se reconoce
 * lleva el icono general y nunca se queda sin su nombre escrito.
 */
type Regla = readonly [RegExp, LucideIcon];
const buscar = (reglas: readonly Regla[], texto: string): LucideIcon | undefined => {
    const t = normalizarBusqueda(texto);
    return reglas.find(([r]) => r.test(t))?.[1];
};

const SERVICIOS: readonly Regla[] = [
    [/hipertens|cronic|diabet|\bhta\b|riesgo cardio/, HeartPulse],
    [/gestant|prenatal|materno|obstetr/, Baby],
    [/crecimiento|desarrollo|pediatr|infan|primera inf/, Baby],
    [/odontolog|oral/, Smile],
    [/vacun/, Syringe],
    [/laborator|examen/, FlaskConical],
    [/psicolog|psiquiatr|mental/, Brain],
    [/nutric/, Salad],
    [/planific/, CalendarHeart],
    [/procedim|cirug/, Scissors],
];
export const iconoDeServicio = (nombre: string) => buscar(SERVICIOS, nombre) ?? Stethoscope;

/** Por dónde se agendó la cita. */
export const ICONO_ORIGEN: Partial<Record<string, readonly [LucideIcon, string]>> = {
    MIRROR: [Hospital, 'Agendada en el hospital'],
    WHATSAPP: [MessageCircle, 'Agendada por WhatsApp'],
    TELEGRAM: [Send, 'Agendada por Telegram'],
    MANUAL: [UserRound, 'Agendada por el personal'],
};

/** Las secciones y los campos de las dos consultas del hospital. El orden importa: gana la primera. */
const CONSULTA: readonly Regla[] = [
    [/datos (generales|de la consulta)/, IdCard],
    [/motivo de consulta|^mc$/, MessageSquareQuote],
    [/enfermedad actual|^ea$/, NotebookPen],
    [/adherencia|farmacolog|medicament|posologia/, Pill],
    [/ginecoobst/, Baby],
    [/planifica|cual metodo/, CalendarHeart],
    [/citologia/, Microscope],
    [/familiar|^af$|red de apoyo/, UsersRound],
    [/no modificable/, Dna],
    [/riesgo modificable|toxico/, Cigarette],
    [/antecedente/, History],
    [/revision por sistemas/, ListChecks],
    [/signos vitales/, HeartPulse],
    [/cabeza/, ScanFace],
    [/sentidos|fondo de ojo/, Eye],
    [/^orl$/, Ear],
    [/cardior/, HeartPulse],
    [/gastro|abdomen/, Utensils],
    [/genito/, Droplets],
    [/osteo|extremidades|marcha/, Bone],
    [/neurolog|pares craneales|coordinacion/, Brain],
    [/endocrino/, Dna],
    [/piel/, Fingerprint],
    [/motor|fuerza|tono/, Dumbbell],
    [/sensibilidad|termoalg|vibrat/, Hand],
    [/ekg/, Activity],
    [/paraclinicos que entrega/, TestTubes],
    [/paraclinicos solicitados/, FlaskConical],
    [/analisis/, Lightbulb],
    [/diagnostico/, ClipboardCheck],
    [/conducta/, Route],
    [/evento adverso|alergic/, ShieldAlert],
    [/educacion/, GraduationCap],
    [/patologico/, Biohazard],
    [/quirurgico/, Scissors],
    [/transfu/, Droplet],
    [/traumat/, Bandage],
    [/hospitalario/, BedDouble],
    [/estado general|cuello/, PersonStanding],
    [/fisic/, Stethoscope],
];
export const iconoDeSeccion = (nombre: string) => buscar(CONSULTA, nombre) ?? ClipboardCheck;
export const iconoDeCampo = (nombre: string) => buscar(CONSULTA, nombre);

/** Lo que se mide: su icono y su unidad, para leerlo de un vistazo. */
const MEDIDAS: readonly (readonly [RegExp, LucideIcon, string])[] = [
    [/^ta\b/, Gauge, 'mmHg'],
    [/^fc\b/, Heart, 'por min'],
    [/^fr\b/, Wind, 'por min'],
    [/^temperatura/, Thermometer, '°C'],
    [/^saturacion/, Droplet, '%'],
    [/^peso/, Weight, 'kg'],
    [/^talla/, Ruler, 'm'],
    [/^imc/, Scale, 'kg/m²'],
    [/^(cintura|cadera|circunferencia)/, Ruler, 'cm'],
    [/^ic\/c/, Percent, ''],
    [/^tfg/, Bean, 'ml/min'],
];
/** La unidad que el hospital escribe dentro del nombre: sale al lado de la cifra. */
const UNIDAD_EN_EL_NOMBRE = /\.?\s*\((min|klg|m|cm)\)\s*$/i;
export function medidaDe(nombre: string): { icono: LucideIcon; unidad: string; nombre: string } | null {
    const t = normalizarBusqueda(nombre);
    const m = MEDIDAS.find(([r]) => r.test(t));
    return m ? { icono: m[1], unidad: m[2], nombre: nombre.replace(UNIDAD_EN_EL_NOMBRE, '') } : null;
}

export const ICONO_AUTOMATICO = Calculator;

export const ICONO_EXAMEN: Record<ExamenCronico, LucideIcon> = {
    CREATININA: Bean,
    GLICEMIA: Candy,
    HBA1C: Percent,
    COLESTEROL_TOTAL: Droplets,
    HDL: Droplet,
    LDL: Droplet,
    TRIGLICERIDOS: Droplets,
    MICROALBUMINURIA: TestTube,
};
