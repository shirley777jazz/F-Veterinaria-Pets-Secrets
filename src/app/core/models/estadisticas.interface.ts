export interface EstadisticasResponse {
  usuariosRegistrados: number;
  mascotasAdopcion: number;
  pedidosPendientes: number;
  citasHoy: number;
  productosStock: number;
  valorInventario: number;
  totalAdopciones: number;
  citasSemana: number;
  citasMes: number;
  pedidosCompletados: number;
  productosVendidos: number;
  ingresosTotales: number;
}

export interface LabelValor {
  label: string;
  valor: number;
}

export interface IngresoPeriodo {
  periodo: string;
  ingresosTienda: number;
  ingresosServicios: number;
}

export interface CitasSede {
  sede: string;
  pendientes: number;
  confirmadas: number;
  completadas: number;
  canceladas: number;
}

export interface CargaVeterinario {
  veterinario: string;
  asignadas: number;
  completadas: number;
}

export interface CumplimientoCitas {
  pendientes: number;
  confirmadas: number;
  completadas: number;
  canceladas: number;
}

export interface EmbudoAdopciones {
  ingresadas: number;
  solicitudesRecibidas: number;
  aprobadas: number;
  completadas: number;
}

export interface DashboardAnaliticoResponse {
  ejecutivo: {
    ingresosEvolucion: IngresoPeriodo[];
    citasPorSede: CitasSede[];
  };
  clinico: {
    topServicios: LabelValor[];
    cargaVeterinarios: CargaVeterinario[];
    cumplimientoCitas: CumplimientoCitas;
    pacientesPorEspecie: LabelValor[];
  };
  tiendaInventario: {
    valorInventarioActivo: number;
    stockCritico: number;
    stockAgotado: number;
    topProductos: LabelValor[];
    ventasPorCategoria: LabelValor[];
    preferenciaPago: LabelValor[];
  };
  adopcionesBienestar: {
    embudo: EmbudoAdopciones;
    tiempoPromedioAdopcionDias: number;
    perfilVivienda: LabelValor[];
    perfilExperiencia: LabelValor[];
  };
}