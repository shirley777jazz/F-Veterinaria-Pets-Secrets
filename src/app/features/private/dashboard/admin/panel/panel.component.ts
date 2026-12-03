import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../../../core/services/auth.service';
import { Usuario } from '../../../../../core/models/usuario';
import { EstadisticasService } from '../../../../../core/services/estadisticas.service';
import { DashboardAnaliticoResponse, EstadisticasResponse } from '../../../../../core/models/estadisticas.interface';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);

type TabDashboard = 'ejecutivo' | 'clinico' | 'tienda' | 'adopciones';

interface ReporteData {
  usuarios: number;
  mascotasAdopcion: number;
  adopciones: number;
  productos: number;
  pedidos: number;
  citas: number;
}

@Component({
  selector: 'app-panel',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './panel.component.html',
  styleUrl: './panel.component.css'
})
export class PanelComponent implements OnInit, OnDestroy {
  currentUser: Usuario | null = null;
  Math = Math; // Para usar Math en el template
  
  stats: EstadisticasResponse | null = null;
  cargandoEstadisticas = false;

  // Variables para dashboards analíticos
  analitico: DashboardAnaliticoResponse | null = null;
  cargandoAnalitico = false;
  errorAnalitico: string | null = null;
  tabActivo: TabDashboard = 'ejecutivo';
  periodoEvolucion: 'mensual' | 'semanal' = 'mensual';
  private charts: Record<string, Chart> = {};

  private readonly palette = {
    azul: '#1A4E8D',
    azulClaro: '#2B78E4',
    azulOscuro: '#042c52',
    celeste: '#8fddff',
    verde: '#4CAF50',
    grisOscuro: '#767676',
    plomo: '#e5e5e5'
  };

  // Variables para reportes
  mostrarPanelReportes: boolean = false;
  fechaInicio: string = '';
  fechaFin: string = '';
  reporteGenerado: boolean = false;
  cargandoReporte: boolean = false;
  
  reporteData: ReporteData = {
    usuarios: 0,
    mascotasAdopcion: 0,
    adopciones: 0,
    productos: 0,
    pedidos: 0,
    citas: 0
  };

  constructor(
    private authService: AuthService,
    private estadisticasService: EstadisticasService,
    private cdr: ChangeDetectorRef
  ) {
    // Establecer fechas por defecto (último mes)
    const hoy = new Date();
    const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    this.fechaFin = hoy.toISOString().split('T')[0];
    this.fechaInicio = inicioMes.toISOString().split('T')[0];
  }

  ngOnInit(): void {
    this.authService.currentUser$.subscribe(user => {
      this.currentUser = user;
    });
    this.cargarEstadisticas();
    this.cargarDashboardAnalitico();
  }

  ngOnDestroy(): void {
    this.destruirTodosLosGraficos();
  }

  cargarEstadisticas(): void {
    this.cargandoEstadisticas = true;
    console.log('Intentando cargar estadísticas...');
    this.estadisticasService.obtenerEstadisticasDashboard().subscribe({
      next: (estadisticas) => {
        console.log('Estadísticas recibidas:', estadisticas);
        this.stats = estadisticas;
        this.cargandoEstadisticas = false;
      },
      error: (error) => {
        console.error('Error al cargar estadísticas:', error);
        // Mantener valores por defecto en caso de error
        this.stats = {
          usuariosRegistrados: 0,
          mascotasAdopcion: 0,
          pedidosPendientes: 0,
          citasHoy: 0,
          productosStock: 0,
          valorInventario: 0,
          totalAdopciones: 0,
          citasSemana: 0,
          citasMes: 0,
          pedidosCompletados: 0,
          productosVendidos: 0,
          ingresosTotales: 0
        };
        this.cargandoEstadisticas = false;
      }
    });
  }

  generarReporte(): void {
    if (!this.fechaInicio || !this.fechaFin) {
      alert('Por favor selecciona ambas fechas');
      return;
    }

    if (new Date(this.fechaInicio) > new Date(this.fechaFin)) {
      alert('La fecha de inicio no puede ser mayor a la fecha de fin');
      return;
    }

    this.cargandoReporte = true;
    
    // Usar datos reales del backend
    this.estadisticasService.obtenerReporte().subscribe({
      next: (estadisticas) => {
        this.reporteData = {
          usuarios: estadisticas.usuariosRegistrados,
          mascotasAdopcion: estadisticas.mascotasAdopcion,
          adopciones: estadisticas.totalAdopciones,
          productos: estadisticas.productosStock,
          pedidos: estadisticas.pedidosCompletados,
          citas: estadisticas.citasMes
        };
        
        this.reporteGenerado = true;
        this.cargandoReporte = false;
      },
      error: (error) => {
        console.error('Error al generar reporte:', error);
        alert('Error al generar el reporte. Intenta nuevamente.');
        this.cargandoReporte = false;
      }
    });
  }

  limpiarReporte(): void {
    this.reporteGenerado = false;
    this.reporteData = {
      usuarios: 0,
      mascotasAdopcion: 0,
      adopciones: 0,
      productos: 0,
      pedidos: 0,
      citas: 0
    };
  }

  exportarPDF(): void {
    if (!this.reporteGenerado) {
      alert('Primero debes generar un reporte');
      return;
    }

    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.width;
      const pageHeight = doc.internal.pageSize.height;
      const margin = 20;
      
      // ==== ENCABEZADO PROFESIONAL ====
      // Fondo del encabezado
      doc.setFillColor(26, 78, 141); // Azul oscuro profesional
      doc.rect(0, 0, pageWidth, 60, 'F');
      
      // Título principal
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(22);
      doc.setFont('helvetica', 'bold');
      doc.text('VETERINARIA PETSECRETZ', pageWidth / 2, 25, { align: 'center' });
      
      doc.setFontSize(14);
      doc.setFont('helvetica', 'normal');
      doc.text('Sistema de Gestion Veterinaria', pageWidth / 2, 42, { align: 'center' });
      
      // ==== INFORMACIÓN DEL REPORTE ====
      doc.setTextColor(34, 49, 63);
      doc.setFontSize(18);
      doc.setFont('helvetica', 'bold');
      doc.text('REPORTE ADMINISTRATIVO', pageWidth / 2, 75, { align: 'center' });
      
      // Línea separadora
      doc.setDrawColor(34, 49, 63);
      doc.setLineWidth(1);
      doc.line(margin, 82, pageWidth - margin, 82);
      
      // Información del período
      doc.setFontSize(12);
      doc.setFont('helvetica', 'normal');
      const periodoText = `Periodo: ${this.formatearFecha(this.fechaInicio)} - ${this.formatearFecha(this.fechaFin)}`;
      doc.text(periodoText, pageWidth / 2, 95, { align: 'center' });
      
      // ==== MÉTRICAS PRINCIPALES ====
      let yPosition = 110;
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(34, 49, 63);
      doc.text('METRICAS DEL PERIODO', margin, yPosition);
      
      // Crear tabla simple de métricas
      yPosition += 20;
      const metricas = [
        { label: 'Usuarios Registrados', valor: this.reporteData.usuarios },
        { label: 'Mascotas en Adopcion', valor: this.reporteData.mascotasAdopcion },
        { label: 'Adopciones Realizadas', valor: this.reporteData.adopciones },
        { label: 'Productos Gestionados', valor: this.reporteData.productos },
        { label: 'Pedidos Procesados', valor: this.reporteData.pedidos },
        { label: 'Citas Medicas', valor: this.reporteData.citas }
      ];
      
      // Encabezados de tabla
      doc.setFillColor(240, 240, 240);
      doc.rect(margin, yPosition, pageWidth - (margin * 2), 15, 'F');
      doc.setTextColor(34, 49, 63);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('CONCEPTO', margin + 5, yPosition + 10);
      doc.text('CANTIDAD', pageWidth - margin - 30, yPosition + 10);
      
      yPosition += 15;
      
      // Filas de datos
      metricas.forEach((metrica, index) => {
        const isEven = index % 2 === 0;
        if (isEven) {
          doc.setFillColor(250, 250, 250);
          doc.rect(margin, yPosition, pageWidth - (margin * 2), 12, 'F');
        }
        
        doc.setTextColor(60, 60, 60);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text(metrica.label, margin + 5, yPosition + 8);
        doc.setFont('helvetica', 'bold');
        doc.text(metrica.valor.toString(), pageWidth - margin - 30, yPosition + 8);
        
        yPosition += 12;
      });
      
      // ==== FOOTER PROFESIONAL ====
      // Asegurar que el footer esté al final con suficiente espacio
      let footerY = Math.max(yPosition + 40, pageHeight - 45);
      
      // Línea separadora
      doc.setDrawColor(150, 150, 150);
      doc.setLineWidth(0.5);
      doc.line(margin, footerY - 15, pageWidth - margin, footerY - 15);
      
      // Información del footer - lado izquierdo
      doc.setTextColor(100, 100, 100);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.text(`Generado: ${new Date().toLocaleString('es-ES')}`, margin, footerY);
      doc.text(`Por: ${this.currentUser?.nombreCompleto || 'Administrador'}`, margin, footerY + 10);
      doc.text('Sistema de Gestion Veterinaria PetSecretz', margin, footerY + 20);
      
      // Información de contacto - lado derecho
      doc.text('info@petsecretz.com', pageWidth - margin, footerY, { align: 'right' });
      doc.text('+51 999 888 777', pageWidth - margin, footerY + 10, { align: 'right' });
      doc.text('www.petsecretz.com', pageWidth - margin, footerY + 20, { align: 'right' });
      
      // Guardar
      const nombreArchivo = `Reporte_Completo_${this.fechaInicio}_${this.fechaFin}.pdf`;
      doc.save(nombreArchivo);
      
      alert('¡PDF profesional exportado exitosamente! 🎉');
      
    } catch (error) {
      console.error('Error al exportar PDF:', error);
      alert('Error al exportar el PDF. Revisa la consola para más detalles.');
    }
  }

  formatearFecha(fecha: string): string {
    // Crear fecha local para evitar problemas de zona horaria
    const partes = fecha.split('-');
    const fechaLocal = new Date(parseInt(partes[0]), parseInt(partes[1]) - 1, parseInt(partes[2]));
    
    return fechaLocal.toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  }

  calcularDiasEntreFechas(): number {
    // Crear fechas locales para evitar problemas de zona horaria
    const partesInicio = this.fechaInicio.split('-');
    const partesFin = this.fechaFin.split('-');
    
    const inicio = new Date(parseInt(partesInicio[0]), parseInt(partesInicio[1]) - 1, parseInt(partesInicio[2]));
    const fin = new Date(parseInt(partesFin[0]), parseInt(partesFin[1]) - 1, parseInt(partesFin[2]));
    
    const diferencia = fin.getTime() - inicio.getTime();
    return Math.ceil(diferencia / (1000 * 3600 * 24)) + 1; // +1 para incluir ambos días
  }

  getNivelActividad(total: number): string {
    if (total >= 500) return 'MUY ALTO';
    if (total >= 300) return 'ALTO';
    if (total >= 150) return 'MEDIO';
    if (total >= 50) return 'BAJO';
    return 'MUY BAJO';
  }

  cargarDashboardAnalitico(): void {
    this.cargandoAnalitico = true;
    this.errorAnalitico = null;
    this.estadisticasService.obtenerDashboardAnalitico(this.periodoEvolucion).subscribe({
      next: (data) => {
        this.analitico = data;
        this.cargandoAnalitico = false;
        this.cdr.detectChanges();
        requestAnimationFrame(() => this.renderizarGraficosTabActivo());
      },
      error: (err) => {
        console.error('Error al cargar dashboard analítico:', err);
        this.errorAnalitico = 'No se pudieron cargar los gráficos analíticos.';
        this.cargandoAnalitico = false;
      }
    });
  }

  togglePanelReportes(): void {
    this.mostrarPanelReportes = !this.mostrarPanelReportes;
  }

  recargarTodo(): void {
    this.cargarEstadisticas();
    this.cargarDashboardAnalitico();
  }

  totalIngresosPeriodo(): number {
    if (!this.analitico) return 0;
    return this.analitico.ejecutivo.ingresosEvolucion
      .reduce((acc, item) => acc + item.ingresosTienda + item.ingresosServicios, 0);
  }

  totalCitasSedes(): number {
    if (!this.analitico) return 0;
    return this.analitico.ejecutivo.citasPorSede
      .reduce((acc, s) => acc + s.pendientes + s.confirmadas + s.completadas + s.canceladas, 0);
  }

  totalCitasCumplimiento(): number {
    if (!this.analitico) return 0;
    const c = this.analitico.clinico.cumplimientoCitas;
    return c.pendientes + c.confirmadas + c.completadas + c.canceladas;
  }

  tasaCumplimientoCitas(): number {
    const total = this.totalCitasCumplimiento();
    if (!total || !this.analitico) return 0;
    return Math.round((this.analitico.clinico.cumplimientoCitas.completadas / total) * 100);
  }

  cambiarTab(tab: TabDashboard): void {
    this.tabActivo = tab;
    this.cdr.detectChanges();
    requestAnimationFrame(() => this.renderizarGraficosTabActivo());
  }

  cambiarPeriodo(periodo: 'mensual' | 'semanal'): void {
    if (this.periodoEvolucion === periodo) return;
    this.periodoEvolucion = periodo;
    this.cargarDashboardAnalitico();
  }

  private destruirTodosLosGraficos(): void {
    Object.values(this.charts).forEach(chart => chart.destroy());
    this.charts = {};
  }

  private crearGrafico(canvasId: string, config: any): void {
    const canvas = document.getElementById(canvasId) as HTMLCanvasElement | null;
    if (!canvas) return;
    if (this.charts[canvasId]) {
      this.charts[canvasId].destroy();
    }
    this.charts[canvasId] = new Chart(canvas, config);
  }

  private renderizarGraficosTabActivo(): void {
    if (!this.analitico) return;
    this.destruirTodosLosGraficos();

    switch (this.tabActivo) {
      case 'ejecutivo':
        this.renderEjecutivo();
        break;
      case 'clinico':
        this.renderClinico();
        break;
      case 'tienda':
        this.renderTienda();
        break;
      case 'adopciones':
        this.renderAdopciones();
        break;
    }
  }

  private renderEjecutivo(): void {
    const ej = this.analitico!.ejecutivo;

    this.crearGrafico('chartEjecutivoIngresos', {
      type: 'line',
      data: {
        labels: ej.ingresosEvolucion.map(i => i.periodo),
        datasets: [
          {
            label: 'Tienda (Pedidos)',
            data: ej.ingresosEvolucion.map(i => i.ingresosTienda),
            borderColor: this.palette.azul,
            backgroundColor: 'rgba(26, 78, 141, 0.15)',
            tension: 0.35,
            fill: true
          },
          {
            label: 'Servicios Veterinarios (Citas)',
            data: ej.ingresosEvolucion.map(i => i.ingresosServicios),
            borderColor: this.palette.verde,
            backgroundColor: 'rgba(76, 175, 80, 0.15)',
            tension: 0.35,
            fill: true
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom' },
          tooltip: {
            callbacks: {
              label: (ctx: any) => `${ctx.dataset.label}: S/${Number(ctx.parsed.y || 0).toFixed(2)}`
            }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              callback: (value: any) => `S/${value}`
            }
          }
        }
      }
    });

    this.crearGrafico('chartEjecutivoSedes', {
      type: 'bar',
      data: {
        labels: ej.citasPorSede.map(s => s.sede),
        datasets: [
          { label: 'Completadas', data: ej.citasPorSede.map(s => s.completadas), backgroundColor: this.palette.verde },
          { label: 'Confirmadas', data: ej.citasPorSede.map(s => s.confirmadas), backgroundColor: this.palette.azulClaro },
          { label: 'Pendientes', data: ej.citasPorSede.map(s => s.pendientes), backgroundColor: this.palette.celeste },
          { label: 'Canceladas', data: ej.citasPorSede.map(s => s.canceladas), backgroundColor: this.palette.grisOscuro }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: { x: { stacked: true }, y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } } },
        plugins: { legend: { position: 'bottom' } }
      }
    });
  }

  private renderClinico(): void {
    const cl = this.analitico!.clinico;

    this.crearGrafico('chartClinicoServicios', {
      type: 'bar',
      data: {
        labels: cl.topServicios.map(s => s.label),
        datasets: [{
          label: 'Citas',
          data: cl.topServicios.map(s => s.valor),
          backgroundColor: this.palette.azul
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { x: { beginAtZero: true, ticks: { precision: 0 } } }
      }
    });

    this.crearGrafico('chartClinicoVeterinarios', {
      type: 'bar',
      data: {
        labels: cl.cargaVeterinarios.map(v => v.veterinario),
        datasets: [
          { label: 'Asignadas', data: cl.cargaVeterinarios.map(v => v.asignadas), backgroundColor: this.palette.azulClaro },
          { label: 'Completadas', data: cl.cargaVeterinarios.map(v => v.completadas), backgroundColor: this.palette.verde }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
        plugins: { legend: { position: 'bottom' } }
      }
    });

    this.crearGrafico('chartClinicoCumplimiento', {
      type: 'doughnut',
      data: {
        labels: ['Completadas', 'Confirmadas', 'Pendientes', 'Canceladas'],
        datasets: [{
          label: 'Citas',
          data: [
            cl.cumplimientoCitas.completadas,
            cl.cumplimientoCitas.confirmadas,
            cl.cumplimientoCitas.pendientes,
            cl.cumplimientoCitas.canceladas
          ],
          backgroundColor: [this.palette.verde, this.palette.azulClaro, this.palette.celeste, this.palette.grisOscuro]
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom' },
          tooltip: {
            callbacks: {
              label: (ctx: any) => `${ctx.label}: ${ctx.parsed} citas`
            }
          }
        }
      }
    });

    this.crearGrafico('chartClinicoEspecies', {
      type: 'pie',
      data: {
        labels: cl.pacientesPorEspecie.map(e => e.label),
        datasets: [{
          label: 'Pacientes',
          data: cl.pacientesPorEspecie.map(e => e.valor),
          backgroundColor: [this.palette.azul, this.palette.azulClaro, this.palette.celeste, this.palette.verde, this.palette.grisOscuro]
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom' },
          tooltip: {
            callbacks: {
              label: (ctx: any) => `${ctx.label}: ${ctx.parsed} atenciones`
            }
          }
        }
      }
    });
  }

  private renderTienda(): void {
    const ti = this.analitico!.tiendaInventario;

    this.crearGrafico('chartTiendaTopProductos', {
      type: 'bar',
      data: {
        labels: ti.topProductos.map(p => p.label),
        datasets: [{
          label: 'Unidades',
          data: ti.topProductos.map(p => p.valor),
          backgroundColor: this.palette.azulClaro
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { x: { beginAtZero: true, ticks: { precision: 0 } } }
      }
    });

    this.crearGrafico('chartTiendaCategorias', {
      type: 'bar',
      data: {
        labels: ti.ventasPorCategoria.map(c => c.label),
        datasets: [{
          label: 'Ingresos (S/)',
          data: ti.ventasPorCategoria.map(c => c.valor),
          backgroundColor: [this.palette.azul, this.palette.azulClaro, this.palette.verde, this.palette.celeste]
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx: any) => `S/${Number(ctx.parsed.y || 0).toFixed(2)}`
            }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              callback: (value: any) => `S/${value}`
            }
          }
        }
      }
    });

    this.crearGrafico('chartTiendaMetodoPago', {
      type: 'doughnut',
      data: {
        labels: ti.preferenciaPago.map(m => m.label),
        datasets: [{
          label: 'Pedidos',
          data: ti.preferenciaPago.map(m => m.valor),
          backgroundColor: [this.palette.azul, this.palette.verde, this.palette.celeste, this.palette.grisOscuro]
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom' },
          tooltip: {
            callbacks: {
              label: (ctx: any) => `${ctx.label}: ${ctx.parsed} pedidos`
            }
          }
        }
      }
    });
  }

  private renderAdopciones(): void {
    const ad = this.analitico!.adopcionesBienestar;

    this.crearGrafico('chartAdopcionesEmbudo', {
      type: 'bar',
      data: {
        labels: ['Ingresadas', 'Solicitudes Recibidas', 'Aprobadas', 'Completadas'],
        datasets: [{
          label: 'Cantidad',
          data: [
            ad.embudo.ingresadas,
            ad.embudo.solicitudesRecibidas,
            ad.embudo.aprobadas,
            ad.embudo.completadas
          ],
          backgroundColor: [this.palette.azulOscuro, this.palette.azul, this.palette.azulClaro, this.palette.verde]
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { x: { beginAtZero: true, ticks: { precision: 0 } } }
      }
    });

    this.crearGrafico('chartAdopcionesVivienda', {
      type: 'bar',
      data: {
        labels: ad.perfilVivienda.map(v => v.label),
        datasets: [{
          label: 'Solicitudes',
          data: ad.perfilVivienda.map(v => v.valor),
          backgroundColor: this.palette.azul
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
      }
    });

    this.crearGrafico('chartAdopcionesExperiencia', {
      type: 'bar',
      data: {
        labels: ad.perfilExperiencia.map(e => e.label),
        datasets: [{
          label: 'Solicitudes',
          data: ad.perfilExperiencia.map(e => e.valor),
          backgroundColor: this.palette.verde
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
      }
    });
  }
}
