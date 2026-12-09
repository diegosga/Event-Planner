import dayjs, { Dayjs } from 'dayjs';

interface HorarioEvento {
    dataEvento: string;
    horarioInicio: string;
    horarioTermino: string;
}

function aplicarHorario(data: Dayjs, horario: string): Dayjs {
    const [hora, minuto] = horario.split(':').map(Number);
    return data.hour(hora || 0).minute(minuto || 0).second(0).millisecond(0);
}

function diaDoEvento(dataEvento: string): Dayjs | null {
    const [dia, mes, ano] = dataEvento.includes('/')
        ? dataEvento.split('/').map(Number)
        : dataEvento.split('-').map(Number).reverse();
    const data = dayjs(new Date(ano, mes - 1, dia));
    return data.isValid() ? data : null;
}

export function calcularDataInicio({ dataEvento, horarioInicio }: Pick<HorarioEvento, 'dataEvento' | 'horarioInicio'>): Dayjs | null {
    if (!dataEvento || !horarioInicio) return null;
    const data = diaDoEvento(dataEvento);
    return data ? aplicarHorario(data, horarioInicio) : null;
}

export function calcularDataTermino({ dataEvento, horarioInicio, horarioTermino }: HorarioEvento): Dayjs | null {
    if (!dataEvento || !horarioTermino) return null;
    const data = diaDoEvento(dataEvento);
    if (!data) return null;

    const dataTermino = aplicarHorario(data, horarioTermino);
    const viraANoite = Boolean(horarioInicio) && horarioTermino <= horarioInicio;
    return viraANoite ? dataTermino.add(1, 'day') : dataTermino;
}

export function formatarDataTermino(evento: HorarioEvento): string | null {
    return calcularDataTermino(evento)?.format('DD/MM/YYYY HH:mm') ?? null;
}
